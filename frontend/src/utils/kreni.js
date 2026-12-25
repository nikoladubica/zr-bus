import { getDistance } from './helpers';
import { DETOUR, WALK_M_PER_MIN } from './walking';

export const MAX_ACCURACY_M = 50;
export const WEAK_SIGNAL_MS = 20000;
export const ARRIVED_M = 30;
export const MIN_PACE = 40;
export const MAX_PACE = 110;
export const STILL_PACE = 15;
export const OK_MARGIN_MIN = 2;
export const LATE_MARGIN_MIN = -1;
export const LATE_HOLD_MS = 30000;
export const DEPARTED_AFTER_MIN = 1;

const EMA_ALPHA = 0.3;
const WINDOW_MIN_MS = 20000;
const WINDOW_MAX_MS = 60000;
const MIN_GPS_SPEED = 0.3;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export const metersBetween = (a, b) => getDistance([a.lat, a.lng], [b.lat, b.lng]);

export const createPace = () => ({ fixes: [], pace: null, stillSince: null, standing: false });

export const addFix = (state, fix) => {
    const fixes = [...state.fixes, fix].filter((item) => fix.t - item.t <= WINDOW_MAX_MS);

    let instant = null;
    if (fix.speed != null && fix.speed > MIN_GPS_SPEED) {
        instant = fix.speed * 60;
    } else {
        const anchor = fixes.find((item) => fix.t - item.t >= WINDOW_MIN_MS);
        if (anchor) instant = (metersBetween(anchor, fix) / (fix.t - anchor.t)) * 60000;
    }
    if (instant == null) return { ...state, fixes };

    if (instant < STILL_PACE) {
        const stillSince = state.stillSince ?? fix.t;
        return { ...state, fixes, stillSince, standing: fix.t - stillSince >= WINDOW_MIN_MS };
    }

    const sample = clamp(instant, MIN_PACE, MAX_PACE);
    const pace = state.pace == null ? sample : EMA_ALPHA * sample + (1 - EMA_ALPHA) * state.pace;
    return { fixes, pace, stillSince: null, standing: false };
};

export const effectivePace = (state) => {
    if (state.pace == null) return WALK_M_PER_MIN;
    return state.standing ? Math.max(state.pace, WALK_M_PER_MIN) : state.pace;
};

export const assess = ({ position, stop, pace, depMin, nowMin }) => {
    if (!position) return null;
    const straight = metersBetween(position, stop);
    const remaining = straight * DETOUR;
    const etaMin = remaining / pace;
    const untilDep = depMin - nowMin;
    const margin = untilDep - etaMin;
    const required = untilDep > 0 ? remaining / untilDep : Infinity;
    // Measured pace drops at every crossing, so only a gap that normal walking cannot close counts as late.
    const late = untilDep - remaining / Math.max(pace, WALK_M_PER_MIN) < LATE_MARGIN_MIN;
    return { straight, remaining, etaMin, untilDep, margin, required, late, arrived: straight <= ARRIVED_M };
};

export const statusOf = (margin) => (margin >= OK_MARGIN_MIN ? 'ok' : 'hurry');

export const nextRunAfter = (timetable, { lineId, stopId, fromIdx }, depMin) => {
    const entries = timetable?.lines?.[lineId];
    if (!entries) return null;
    const rows = fromIdx != null && entries[fromIdx]?.[0] === stopId ? [entries[fromIdx]] : entries.filter(([id]) => id === stopId);
    const candidates = rows.flatMap(([, times]) => times).filter((time) => time > depMin);
    return candidates.length ? Math.min(...candidates) : null;
};

export const kreniFromOption = (option, stopsById, replan) => {
    const leg = option?.legs?.[0];
    const stop = leg ? stopsById.get(leg.fromLocationId)?.location : null;
    if (!leg || !stop) return null;
    const dest = stopsById.get(leg.toLocationId)?.location ?? null;
    return {
        stop: { id: leg.fromLocationId, lat: Number(stop.lat), lng: Number(stop.lng), lat_name: stop.lat_name, cyr_name: stop.cyr_name },
        lineId: leg.lineId,
        number: leg.number,
        color: leg.color,
        dep: leg.dep,
        fromIdx: leg.fromIdx,
        dest: dest ? { lat_name: dest.lat_name, cyr_name: dest.cyr_name } : null,
        replan,
    };
};

export const kreniFromDeparture = (departure, stopsById) => {
    const stop = stopsById.get(departure.locationId)?.location;
    if (!stop) return null;
    const dest = stopsById.get(departure.destId)?.location ?? null;
    return {
        stop: { id: departure.locationId, lat: Number(stop.lat), lng: Number(stop.lng), lat_name: stop.lat_name, cyr_name: stop.cyr_name },
        lineId: departure.lineId,
        number: departure.number,
        color: departure.color,
        dep: departure.mins,
        fromIdx: null,
        dest: dest ? { lat_name: dest.lat_name, cyr_name: dest.cyr_name } : null,
        replan: null,
    };
};

// Walks along `path` ([[lng, lat], …]) at a steady pace, in the shape of the Geolocation API.
export const createDemoWalk = (path, { paceMPerMin = WALK_M_PER_MIN, accuracy = 8 } = {}) => {
    const startedAt = Date.now();
    const points = path.map(([lng, lat]) => ({ lat, lng }));

    const pointAt = (walked) => {
        let left = walked;
        for (let i = 1; i < points.length; i += 1) {
            const [from, to] = [points[i - 1], points[i]];
            const length = metersBetween(from, to);
            if (left < length) {
                const share = left / length;
                return { lat: from.lat + (to.lat - from.lat) * share, lng: from.lng + (to.lng - from.lng) * share };
            }
            left -= length;
        }
        return points[points.length - 1];
    };

    return (emit) => {
        const step = () => {
            const { lat, lng } = pointAt((paceMPerMin * (Date.now() - startedAt)) / 60000);
            emit({ coords: { latitude: lat, longitude: lng, accuracy, speed: null }, timestamp: Date.now() });
        };
        const timer = setInterval(step, 1000);
        return () => clearInterval(timer);
    };
};

export const createFakeFeed = (stop, { startM = 420, paceMPerMin = 80, accuracy = 12, weakAfterMs = null } = {}) => {
    const startedAt = Date.now();
    const mPerDegLat = 111320;
    return (emit) => {
        const timer = setInterval(() => {
            const elapsed = Date.now() - startedAt;
            const left = Math.max(0, startM - (paceMPerMin * elapsed) / 60000);
            const weak = weakAfterMs != null && elapsed > weakAfterMs;
            emit({
                coords: {
                    latitude: stop.lat + left / mPerDegLat,
                    longitude: stop.lng,
                    accuracy: weak ? 120 : accuracy,
                    speed: null,
                },
                timestamp: Date.now(),
            });
        }, 1000);
        return () => clearInterval(timer);
    };
};
