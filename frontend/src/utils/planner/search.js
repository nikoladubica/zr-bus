import { WALK_M_PER_MIN, straightMeters, walkMeters, walkMinutes } from '../walking';
import { placePoint } from './access';

export const WALK_ONLY_MAX_MIN = 35;

const isBetter = (a, b) =>
    !b ||
    a.arr < b.arr ||
    (a.arr === b.arr && (a.walk < b.walk || (a.walk === b.walk && a.leave > b.leave)));

export const createSearch = ({ rows, numbers, colors, stopPos, transfers, ride, stopsById, walker }) => {
    const evaluate = (pattern, t0) => {
        let t = t0 + pattern.from.min;
        let first = null;
        const legs = [];
        for (let s = 0; s < pattern.segs.length; s += 1) {
            const seg = pattern.segs[s];
            if (s > 0) t += Math.max(1, pattern.xf[s - 1].min);
            const run = ride.rideFrom(seg.lineId, seg.i, t);
            if (!run) return null;
            const seq = rows.get(seg.lineId);
            legs.push({
                lineId: seg.lineId,
                number: numbers.get(seg.lineId),
                color: colors.get(seg.lineId),
                fromIdx: seg.i,
                toIdx: seg.j,
                fromLocationId: seq[seg.i][0],
                toLocationId: seq[seg.j][0],
                dep: run.dep,
                arr: run.arr[seg.j],
                times: run.arr.slice(seg.i, seg.j + 1),
                stops: seq.slice(seg.i, seg.j + 1).map((row) => row[0]),
            });
            t = run.arr[seg.j];
            if (first == null) first = run.dep;
        }
        const leave = first - pattern.from.min;
        const arr = t + pattern.to.min;
        const transfersWalk = pattern.xf.map((x) => ({
            fromLocationId: x.fromLocationId,
            toLocationId: x.toLocationId,
            min: Math.max(1, x.min),
        }));
        return {
            key: legs.map((leg) => leg.number).join('>'),
            leave,
            arr,
            dur: arr - leave,
            walk: pattern.from.min + pattern.to.min + transfersWalk.reduce((sum, x) => sum + x.min, 0),
            transfers: pattern.segs.length - 1,
            access: {
                from: { locationId: pattern.from.locationId, min: pattern.from.min, m: pattern.from.m },
                to: { locationId: pattern.to.locationId, min: pattern.to.min, m: pattern.to.m },
            },
            legs,
            transfersWalk,
            pattern,
        };
    };

    const search = (origin, destination, t0) => {
        const best = new Map();
        const consider = (pattern) => {
            const option = evaluate(pattern, t0);
            if (!option) return;
            if (isBetter(option, best.get(option.key))) best.set(option.key, option);
        };

        rows.forEach((seq, lineId) => {
            const number = numbers.get(lineId);
            for (let i = 0; i < seq.length; i += 1) {
                const from = origin.get(seq[i][0]);
                if (!from) continue;
                for (let j = i + 1; j < seq.length; j += 1) {
                    const x = seq[j][0];
                    if (x === seq[i][0]) break;
                    const direct = destination.get(x);
                    if (direct) consider({ segs: [{ lineId, i, j }], xf: [], from, to: direct });
                    (transfers.get(x) ?? []).forEach(([y, walkMin]) => {
                        (stopPos.get(y) ?? []).forEach(([lineId2, m]) => {
                            if (numbers.get(lineId2) === number) return;
                            const seq2 = rows.get(lineId2);
                            for (let n = m + 1; n < seq2.length; n += 1) {
                                const z = seq2[n][0];
                                if (z === y) break;
                                const to = destination.get(z);
                                if (!to) continue;
                                consider({
                                    segs: [{ lineId, i, j }, { lineId: lineId2, i: m, j: n }],
                                    xf: [{ fromLocationId: x, toLocationId: y, min: walkMin }],
                                    from,
                                    to,
                                });
                            }
                        });
                    });
                }
            }
        });
        return [...best.values()];
    };

    const walkOnly = (from, to, t0, arrive) => {
        const a = placePoint(from, stopsById);
        const b = placePoint(to, stopsById);
        if (!a || !b) return null;
        const limit = WALK_ONLY_MAX_MIN * WALK_M_PER_MIN;
        if (straightMeters(a, b) > limit) return null;
        const m = walker?.distance(a, b, limit) ?? walkMeters(a, b);
        const min = walkMinutes(m);
        if (!Number.isFinite(m) || min > WALK_ONLY_MAX_MIN) return null;
        return {
            walkOnly: true,
            key: 'walk',
            leave: arrive ? t0 - min : t0,
            arr: arrive ? t0 : t0 + min,
            dur: min,
            walk: min,
            m,
            transfers: 0,
            access: null,
            legs: [],
            transfersWalk: [],
            pattern: null,
        };
    };

    return { evaluate, search, walkOnly };
};
