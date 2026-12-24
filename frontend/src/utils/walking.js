import { getDistance } from './helpers';

export const WALK_M_PER_MIN = 75;
export const DETOUR = 1.25;
export const ACCESS_RADIUS_M = 900;
export const TRANSFER_RADIUS_M = 260;

export const straightMeters = (a, b) => getDistance([Number(a.lat), Number(a.lng)], [Number(b.lat), Number(b.lng)]);

// Estimate used when the walking graph is not loaded or a point is off the street network.
export const walkMeters = (a, b) => Math.round(straightMeters(a, b) * DETOUR);

export const walkMinutes = (meters) => Math.max(1, Math.round(meters / WALK_M_PER_MIN));

// Walking metres from origin to each target ({ id, lat, lng }) within limitM: along streets when the walking
// graph (utils/walkGraph) can answer, otherwise the estimate. Real walks are never shorter than the straight line.
export const walkDistances = (walker, origin, targets, limitM) => {
    const near = targets.filter((target) => straightMeters(origin, target) <= limitM);
    const real = walker && near.length ? walker.distances(origin, near, limitM) : null;
    const out = new Map();
    near.forEach((target) => {
        const m = real?.has(target.id) ? real.get(target.id) : walkMeters(origin, target);
        if (m <= limitM) out.set(target.id, m);
    });
    return out;
};

// Walking metres from a to b along streets when the walking graph can answer within limitM, otherwise the estimate.
export const streetMeters = (walker, a, b, limitM = 3000) => {
    const m = walker?.distance(a, b, limitM);
    return Number.isFinite(m) ? m : walkMeters(a, b);
};
