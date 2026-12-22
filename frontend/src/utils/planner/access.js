import { ACCESS_RADIUS_M, TRANSFER_RADIUS_M, walkMeters, walkMinutes } from '../walking';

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

export const buildTransferTable = (stops) => {
    const table = new Map();
    stops.forEach((a) => {
        const near = [];
        stops.forEach((b) => {
            if (a.id === b.id) {
                near.push([b.id, 0]);
                return;
            }
            const meters = walkMeters(a, b);
            if (meters <= TRANSFER_RADIUS_M) near.push([b.id, walkMinutes(meters)]);
        });
        table.set(a.id, near);
    });
    return table;
};

export const accessFor = (place, stops, servedIds, stopsById) => {
    const out = new Map();
    const point = placePoint(place, stopsById);
    if (!point) return out;
    if (place.kind === 'stop' && servedIds.has(place.locationId)) {
        out.set(place.locationId, { locationId: place.locationId, min: 0, m: 0 });
    }
    stops.forEach((stop) => {
        if (!servedIds.has(stop.id) || out.has(stop.id)) return;
        const m = walkMeters(point, stop);
        if (m <= ACCESS_RADIUS_M) out.set(stop.id, { locationId: stop.id, min: walkMinutes(m), m });
    });
    return out;
};
