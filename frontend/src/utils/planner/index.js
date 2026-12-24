import { accessFor, buildTransferTable, placeKey } from './access';
import { belgradeMinuteOfDay } from './clock';
import { rankArrival, rankDeparture } from './rank';
import { createRide } from './ride';
import { createSearch } from './search';

export { belgradeDayType, belgradeMinuteOfDay } from './clock';
export { placeKey } from './access';

const ARRIVE_LOOKBACK_MIN = 120;
const ARRIVE_MAX_STEPS = 40;
const RIDE_MEMO_RESET_MIN = 60;
// A search catches first buses up to MAX_WAIT_MIN (ride.js) ahead, so this step leaves no gaps.
const EXPLAIN_STEP_MIN = 120;

/**
 * Place: { kind: 'me', lat, lng } | { kind: 'stop', locationId } | { kind: 'point', lat, lng, label }
 *
 * Option: {
 *   key, tag?: 'fast'|'direct'|'walk'|'latest', leave, arr, dur, walk, transfers,
 *   walkOnly?, m? (walk-only metres),
 *   access: { from: { locationId, min, m }, to: { locationId, min, m } } | null,
 *   legs: [{ lineId, number, color, fromIdx, toIdx, fromLocationId, toLocationId, dep, arr, stops: [locationId], times: [minutes per stop] }],
 *   transfersWalk: [{ fromLocationId, toLocationId, min }],
 *   pattern (opaque, used by later())
 * }
 *
 * All times are minutes since local midnight of the timetable's day. Plans run on that single day's
 * timetable and never wrap past midnight into the next day.
 *
 * createPlanner({ timetable, stops: [{ id, lat, lng }], lines: [{ id, number, color }], walker? })
 *   walker (utils/walkGraph) makes access, transfer and walk-only distances follow streets; without it they are estimated.
 *   plan(from, to, { at, mode: 'depart'|'arrive', now }) -> Option[]
 *   later(option, n = 2) -> Option[]
 *   explain(from, to, { at, mode, now }) -> why plan() found nothing:
 *     { reason: 'later', leave } a connection exists later today | { reason: 'ended' } only earlier today | { reason: 'none' }
 *   nearbyDepartures(place, { at, limit }) -> [{ locationId, lineId, number, color, mins, walkMin, m, leave }]
 */
export const createPlanner = ({ timetable, stops, lines, walker = null }) => {
    const stopsById = new Map();
    (stops ?? []).forEach((stop) => {
        const lat = Number(stop.lat);
        const lng = Number(stop.lng);
        if (Number.isFinite(lat) && Number.isFinite(lng)) stopsById.set(stop.id, { id: stop.id, lat, lng });
    });
    const stopList = [...stopsById.values()];

    const numbers = new Map();
    const colors = new Map();
    (lines ?? []).forEach((line) => {
        numbers.set(Number(line.id), String(line.number));
        colors.set(Number(line.id), line.color);
    });

    const rows = new Map();
    const stopPos = new Map();
    Object.entries(timetable?.lines ?? {}).forEach(([rawId, entries]) => {
        const lineId = Number(rawId);
        if (!numbers.has(lineId)) return;
        const seq = entries.filter(([locationId]) => stopsById.has(locationId));
        rows.set(lineId, seq);
        seq.forEach(([locationId], index) => {
            if (!stopPos.has(locationId)) stopPos.set(locationId, []);
            stopPos.get(locationId).push([lineId, index]);
        });
    });

    let lastTime = -1;
    rows.forEach((seq) => seq.forEach(([, times]) => {
        if (times.length) lastTime = Math.max(lastTime, times[times.length - 1]);
    }));
    const hasService = lastTime >= 0;
    const servedIds = new Set(stopPos.keys());
    const transfers = buildTransferTable(stopList.filter((stop) => servedIds.has(stop.id)), walker);
    const ride = createRide(rows, stopsById);
    const engine = createSearch({ rows, numbers, colors, stopPos, transfers, ride, stopsById, walker });
    let lastAt = null;

    const resetMemo = (at) => {
        if (lastAt == null || Math.abs(at - lastAt) > RIDE_MEMO_RESET_MIN) ride.clear();
        lastAt = at;
    };

    const plan = (from, to, options = {}) => {
        if (!hasService || !from || !to || placeKey(from) === placeKey(to)) return [];
        const mode = options.mode === 'arrive' ? 'arrive' : 'depart';
        const now = options.now ?? (mode === 'arrive' ? belgradeMinuteOfDay() : options.at ?? belgradeMinuteOfDay());
        const origin = accessFor(from, stopList, servedIds, stopsById, walker);
        const destination = accessFor(to, stopList, servedIds, stopsById, walker);

        if (mode === 'arrive') {
            const target = options.at;
            if (target == null) return [];
            const start = Math.max(now, target - ARRIVE_LOOKBACK_MIN);
            resetMemo(start);
            const results = [];
            engine.profile(origin, destination, start, target).forEach((seed) => {
                let current = null;
                let t = start;
                for (let step = 0; step < ARRIVE_MAX_STEPS; step += 1) {
                    const option = engine.evaluate(seed.pattern, t);
                    if (!option || option.arr > target) break;
                    current = option;
                    t = option.leave + 1;
                }
                if (current) results.push(current);
            });
            const walk = engine.walkOnly(from, to, target, true);
            return rankArrival(results, walk && walk.leave >= now ? walk : null);
        }

        const t0 = Math.max(now, options.at ?? now);
        resetMemo(t0);
        const found = engine.profile(origin, destination, t0);
        return rankDeparture(found, engine.walkOnly(from, to, t0, false));
    };

    const explain = (from, to, options = {}) => {
        if (!hasService || !from || !to || placeKey(from) === placeKey(to)) return null;
        const mode = options.mode === 'arrive' ? 'arrive' : 'depart';
        const now = options.now ?? belgradeMinuteOfDay();
        const start = mode === 'arrive'
            ? Math.max(now, (options.at ?? now) - ARRIVE_LOOKBACK_MIN)
            : Math.max(now, options.at ?? now);
        const origin = accessFor(from, stopList, servedIds, stopsById, walker);
        const destination = accessFor(to, stopList, servedIds, stopsById, walker);
        const firstLeave = (t) => {
            const found = engine.search(origin, destination, t);
            return found.length ? Math.min(...found.map((option) => option.leave)) : null;
        };

        let result = { reason: 'none' };
        for (let t = start; t <= lastTime; t += EXPLAIN_STEP_MIN) {
            const leave = firstLeave(t);
            if (leave != null) {
                result = { reason: 'later', leave };
                break;
            }
        }
        if (result.reason === 'none') {
            for (let t = 0; t < start; t += EXPLAIN_STEP_MIN) {
                if (firstLeave(t) != null) {
                    result = { reason: 'ended' };
                    break;
                }
            }
        }
        ride.clear();
        lastAt = null;
        return result;
    };

    const later = (option, n = 2) => {
        if (!option || option.walkOnly || !option.pattern) return [];
        const out = [];
        let t = option.leave + 1;
        for (let k = 0; k < n; k += 1) {
            const next = engine.evaluate(option.pattern, t);
            if (!next) break;
            out.push(next);
            t = next.leave + 1;
        }
        return out;
    };

    const nearbyDepartures = (place, { at = belgradeMinuteOfDay(), limit = 10 } = {}) => {
        const reachable = accessFor(place, stopList, servedIds, stopsById, walker);
        const list = [];
        reachable.forEach((spot, locationId) => {
            (stopPos.get(locationId) ?? []).forEach(([lineId, index]) => {
                const mins = rows.get(lineId)[index][1].find((time) => time >= at + spot.min);
                if (mins == null) return;
                list.push({
                    locationId,
                    lineId,
                    number: numbers.get(lineId),
                    color: colors.get(lineId),
                    mins,
                    walkMin: spot.min,
                    m: spot.m,
                    leave: mins - spot.min,
                });
            });
        });
        return list.sort((a, b) => a.mins - b.mins || a.walkMin - b.walkMin).slice(0, limit);
    };

    return { plan, later, explain, nearbyDepartures, hasService };
};
