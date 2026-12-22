import { createPath, placeStops, toLngLat, toMeters } from './path';
import { positionAt, scheduleTrip } from './position';
import { buildLineTrips } from './trips';
import { DAY_S } from './clock';

const DEFAULT_HEADING_WINDOW_M = 8;

/**
 * Buses on the road for any second of the day.
 *
 * `timetable.lines` is `{ lineId: [[locationId, [minutes]]] }`, `lines` maps a line id to
 * `{ number, color, coordinates }` and `stopsById` maps a location id to `{ lng, lat }`.
 */
export const createSimulation = ({ timetable, lines, stopsById }) => {
    const trips = [];
    const summary = [];

    Object.entries(timetable.lines).forEach(([rawLineId, entries]) => {
        const lineId = Number(rawLineId);
        const line = lines.get(lineId);
        if (!line) return;

        const points = entries.map(([locationId]) => {
            const stop = stopsById.get(locationId);
            return stop?.lng != null && stop?.lat != null ? toMeters(Number(stop.lng), Number(stop.lat)) : null;
        });
        const path = line.coordinates?.length > 1 ? createPath(line.coordinates) : null;
        const distances = placeStops(path, points);
        const stops = entries
            .map(([locationId, minutes], index) => ({
                locationId,
                minutes: points[index] ? minutes : [],
                distance: distances[index],
                point: points[index],
            }));

        const legCache = new Map();
        const legBetween = (from, to) => {
            const a = stops[from.index];
            const b = stops[to.index];
            if (a.distance != null && b.distance != null) return { path, start: a.distance, end: b.distance };
            const key = `${from.index}:${to.index}`;
            if (!legCache.has(key)) {
                const straight = createPath([toLngLat(...a.point), toLngLat(...b.point)]);
                legCache.set(key, { path: straight, start: 0, end: straight.length });
            }
            return legCache.get(key);
        };
        const metersBetween = (i, j) => {
            const leg = legBetween({ index: i }, { index: j });
            return leg.end - leg.start;
        };

        const built = buildLineTrips(lineId, stops, metersBetween);
        built.trips.forEach((trip) => {
            trips.push(scheduleTrip({ ...trip, number: line.number, color: line.color }, legBetween));
        });
        summary.push({
            lineId,
            number: line.number,
            trips: built.trips.length,
            partial: built.trips.filter((trip) => trip.partial).length,
            droppedTimes: built.dropped,
            stopsOffRoute: distances.filter((distance) => distance == null).length,
        });
    });

    trips.sort((a, b) => a.start - b.start);
    const tripsById = new Map(trips.map((trip) => [trip.id, trip]));

    const locate = (trip, t, headingWindow = DEFAULT_HEADING_WINDOW_M) => {
        const position = positionAt(trip, t, headingWindow);
        if (!position) return null;
        const [lng, lat] = toLngLat(position.x, position.y);
        return {
            tripId: trip.id,
            lineId: trip.lineId,
            number: trip.number,
            color: trip.color,
            lng,
            lat,
            x: position.x,
            y: position.y,
            bearing: (((position.heading * 180) / Math.PI) % 360 + 360) % 360,
            atStop: position.atStop,
            nextStop: trip.stops[position.nextIndex] ?? null,
        };
    };

    return {
        trips,
        summary,
        tripById: (id) => tripsById.get(id) ?? null,
        locate,
        busesAt: (t, headingWindow) => trips.map((trip) => locate(trip, t, headingWindow)).filter(Boolean),
        countAt: (t) => trips.reduce((count, trip) => count + (t >= trip.start && t < trip.end ? 1 : 0), 0),
        nextStartAfter: (t) => {
            const next = trips.find((trip) => trip.start > t) ?? trips[0];
            return next ? next.start % DAY_S : null;
        },
    };
};
