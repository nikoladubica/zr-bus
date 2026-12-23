import { MAX_HOP_MIN } from '../planner/ride';

const MAX_SPEED_M_PER_MIN = 1250;
const MAX_MISSING_STOPS = 2;

/**
 * Chains the per-stop times of one line into trips. The timetable has no trip ids, so a
 * trip takes the first unused time at each following stop. Up to `MAX_MISSING_STOPS` timed
 * stops in a row may lack a time (the bus passes them); after that, or when the next time
 * would need an impossible speed, the source data is broken and the trip ends there. Stops
 * with no times at all (new stops not yet in the timetable) are passed on every trip and do
 * not count towards that limit.
 *
 * `stops` is `[{ locationId, minutes, distance }]` in stop order; `metersBetween(i, j)` is
 * the driving distance between two of them.
 */
export const buildLineTrips = (lineId, stops, metersBetween) => {
    const used = stops.map(() => new Set());
    const trips = [];
    let dropped = 0;

    const nextUnused = (index, from) =>
        stops[index].minutes.find((minute) => minute >= from && minute <= from + MAX_HOP_MIN && !used[index].has(minute));

    stops.forEach((first, start) => {
        first.minutes.forEach((departure) => {
            if (used[start].has(departure)) return;
            const calls = [{ index: start, arr: departure }];
            used[start].add(departure);
            let missing = 0;
            for (let i = start + 1; i < stops.length; i += 1) {
                const last = calls[calls.length - 1];
                const minute = nextUnused(i, last.arr);
                if (minute === undefined) {
                    if (stops[i].minutes.length > 0) missing += 1;
                    if (missing > MAX_MISSING_STOPS) break;
                    continue;
                }
                if (metersBetween(last.index, i) > MAX_SPEED_M_PER_MIN * Math.max(1, minute - last.arr)) break;
                used[i].add(minute);
                calls.push({ index: i, arr: minute });
                missing = 0;
            }
            if (calls.length < 2) {
                dropped += 1;
                return;
            }
            trips.push({
                id: `${lineId}:${calls[0].index}:${calls[0].arr}`,
                lineId,
                partial: calls[0].index > 0 || calls[calls.length - 1].index < stops.length - 1,
                stops: calls.map(({ index, arr }) => ({
                    index,
                    arr,
                    locationId: stops[index].locationId,
                    distance: stops[index].distance,
                })),
            });
        });
    });

    return { trips, dropped };
};
