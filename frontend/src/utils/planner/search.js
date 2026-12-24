import { WALK_M_PER_MIN, straightMeters, walkMeters, walkMinutes } from '../walking';
import { placePoint } from './access';

export const WALK_ONLY_MAX_MIN = 35;
// Buses per trip: at most two transfers.
export const MAX_RIDES = 3;
const PROFILE_WINDOW_MIN = 30;
const PROFILE_MAX_RUNS = 12;

const isEarlier = (t, walk, label) => !label || t < label.t || (t === label.t && walk < label.walk);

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

    const patternOf = (offer) => {
        const segs = [{ lineId: offer.lineId, i: offer.i, j: offer.j }];
        const xf = [];
        let ref = offer.ref;
        while (ref.arrival) {
            xf.unshift({ fromLocationId: ref.x, toLocationId: ref.y, min: ref.wMin });
            segs.unshift({ lineId: ref.arrival.lineId, i: ref.arrival.i, j: ref.arrival.j });
            ref = ref.arrival.ref;
        }
        return { segs, xf, from: ref.access, to: offer.to };
    };

    // RAPTOR: round k rides the k-th bus. `ready` holds, per stop, the earliest moment a traveller can board
    // there (with fewer than k buses); `arrived` the earliest arrival by bus over all rounds. Every bus that
    // reaches a stop near the destination is offered, not only the fastest, so the ranking sees alternatives.
    const search = (origin, destination, t0) => {
        const ready = new Map();
        origin.forEach((access, id) => {
            ready.set(id, { t: t0 + access.min, walk: access.min, key: '', number: null, access });
        });
        const arrived = new Map();
        const offers = new Map();
        let marked = new Set(origin.keys());

        const offer = (trip, lineId, key, j, to) => {
            const arr = trip.run.arr[j] + to.min;
            const walk = trip.ref.walk + to.min;
            const prev = offers.get(key);
            if (prev && (prev.arr < arr || (prev.arr === arr && prev.walk <= walk))) return;
            offers.set(key, { arr, walk, lineId, i: trip.i, j, ref: trip.ref, to });
        };

        for (let round = 1; round <= MAX_RIDES && marked.size; round += 1) {
            const startAt = new Map();
            marked.forEach((id) => {
                (stopPos.get(id) ?? []).forEach(([lineId, index]) => {
                    if (!startAt.has(lineId) || index < startAt.get(lineId)) startAt.set(lineId, index);
                });
            });

            const improved = new Map();
            startAt.forEach((start, lineId) => {
                const seq = rows.get(lineId);
                const number = numbers.get(lineId);
                let trip = null;
                for (let p = start; p < seq.length; p += 1) {
                    const id = seq[p][0];
                    // A loop line passing its boarding stop again: get off and board afresh instead.
                    if (trip && id === seq[trip.i][0]) trip = null;
                    if (trip) {
                        const t = trip.run.arr[p];
                        const { walk } = trip.ref;
                        const key = trip.ref.key ? `${trip.ref.key}>${number}` : number;
                        const to = destination.get(id);
                        if (to) offer(trip, lineId, key, p, to);
                        if (isEarlier(t, walk, arrived.get(id))) {
                            const label = { t, walk, key, number, lineId, i: trip.i, j: p, ref: trip.ref };
                            arrived.set(id, label);
                            improved.set(id, label);
                        }
                    }
                    const ref = ready.get(id);
                    if (!ref || ref.number === number || (trip && ref.t > trip.run.arr[p])) continue;
                    const run = ride.rideFrom(lineId, p, ref.t);
                    if (!run) continue;
                    const here = trip?.run.arr[p];
                    if (!trip || run.dep < here || (run.dep === here && ref.walk < trip.ref.walk)) trip = { run, i: p, ref };
                }
            });

            marked = new Set();
            if (round === MAX_RIDES) break;
            improved.forEach((label, x) => {
                (transfers.get(x) ?? []).forEach(([y, wMin]) => {
                    const step = Math.max(1, wMin);
                    const t = label.t + step;
                    const walk = label.walk + step;
                    if (!isEarlier(t, walk, ready.get(y))) return;
                    ready.set(y, { t, walk, key: label.key, number: label.number, arrival: label, x, y, wMin });
                    marked.add(y);
                });
            });
        }

        const best = new Map();
        offers.forEach((item) => {
            const option = evaluate(patternOf(item), t0);
            if (option && isBetter(option, best.get(option.key))) best.set(option.key, option);
        });
        return [...best.values()];
    };

    // Range query: one earliest-arrival search only sees the first catchable bus, so search again just after
    // each earliest departure. That finds trips that leave later yet arrive (almost) as early. Stops once the
    // best arrival passes `until` (default: PROFILE_WINDOW_MIN after the first search's best).
    const profile = (origin, destination, t0, until = null) => {
        const best = new Map();
        let t = t0;
        let limit = until;
        for (let run = 0; run < PROFILE_MAX_RUNS; run += 1) {
            const found = search(origin, destination, t);
            if (!found.length) break;
            const top = Math.min(...found.map((option) => option.arr));
            if (limit == null) limit = top + PROFILE_WINDOW_MIN;
            if (top > limit) break;
            found.forEach((option) => {
                if (isBetter(option, best.get(option.key))) best.set(option.key, option);
            });
            t = Math.min(...found.map((option) => option.leave)) + 1;
        }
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

    return { evaluate, search, profile, walkOnly };
};
