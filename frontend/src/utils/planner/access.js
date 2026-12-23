import { ACCESS_RADIUS_M, TRANSFER_RADIUS_M, walkDistances, walkMinutes } from '../walking';

export const placePoint = (place, stopsById) => {
    if (!place) return null;
    if (place.kind === 'stop') return stopsById.get(place.locationId) ?? null;
    if (Number.isFinite(Number(place.lat)) && Number.isFinite(Number(place.lng))) return place;
    return null;
};

export const placeKey = (place) => {
    if (!place) return null;
    if (place.kind === 'me') return 'me';
    if (place.kind === 'stop') return `stop:${place.locationId}`;
    return `point:${place.lat},${place.lng}`;
};

export const buildTransferTable = (stops, walker) => {
    const table = new Map();
    stops.forEach((a) => {
        const near = [[a.id, 0]];
        const others = stops.filter((b) => b.id !== a.id);
        walkDistances(walker, a, others, TRANSFER_RADIUS_M).forEach((meters, id) => near.push([id, walkMinutes(meters)]));
        table.set(a.id, near);
    });
    return table;
};

export const accessFor = (place, stops, servedIds, stopsById, walker) => {
    const out = new Map();
    const point = placePoint(place, stopsById);
    if (!point) return out;
    if (place.kind === 'stop' && servedIds.has(place.locationId)) {
        out.set(place.locationId, { locationId: place.locationId, min: 0, m: 0 });
    }
    const candidates = stops.filter((stop) => servedIds.has(stop.id) && !out.has(stop.id));
    walkDistances(walker, point, candidates, ACCESS_RADIUS_M).forEach((m, id) => {
        out.set(id, { locationId: id, min: walkMinutes(m), m });
    });
    return out;
};
