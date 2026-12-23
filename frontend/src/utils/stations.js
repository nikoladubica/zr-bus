import { getDistance, normalizeForSearch } from './helpers';

// Platforms of one station share a name and sit on either side of the road or around a
// junction; Centar's three are up to ~150 m apart.
export const STATION_RADIUS_M = 250;

const pointOf = (location) => [Number(location.lat), Number(location.lng)];

/**
 * Ids of every stop that belongs to the same station as `stopId` (same name, close by),
 * starting with `stopId` itself. Fixed places such as Centar point at one platform, but
 * each platform is served by different lines.
 */
export const stationIdsOf = (stops, stopsById, stopId) => {
    const base = stopsById.get(stopId);
    if (!base) return [stopId];
    const key = normalizeForSearch(base.location.lat_name);
    const origin = pointOf(base.location);
    const others = stops
        .filter((stop) => stop.id !== stopId && normalizeForSearch(stop.location.lat_name) === key)
        .filter((stop) => getDistance(origin, pointOf(stop.location)) <= STATION_RADIUS_M)
        .map((stop) => stop.id);
    return [stopId, ...others];
};
