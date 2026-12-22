import { getDistance } from './helpers';

export const WALK_M_PER_MIN = 75;
export const DETOUR = 1.25;
export const ACCESS_RADIUS_M = 900;
export const TRANSFER_RADIUS_M = 260;

export const walkMeters = (a, b) =>
    Math.round(getDistance([Number(a.lat), Number(a.lng)], [Number(b.lat), Number(b.lng)]) * DETOUR);

export const walkMinutes = (meters) => Math.max(1, Math.round(meters / WALK_M_PER_MIN));
