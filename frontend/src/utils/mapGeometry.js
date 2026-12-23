import { getDistance } from './helpers';

const SNAP_METERS = 90;
const DETOUR_LIMIT = 2.2;

export const CORE_BBOX = [20.34, 45.35, 20.44, 45.41];

const meters = (a, b) => getDistance([a[1], a[0]], [b[1], b[0]]);

const pathLength = (points) =>
    points.reduce((sum, point, index) => (index ? sum + meters(points[index - 1], point) : 0), 0);

const pickIndex = (points, target, from, fraction) => {
    const want = fraction * (points.length - 1);
    let best = -1;
    let bestScore = Infinity;
    for (let k = from; k < points.length; k += 1) {
        const distance = meters(points[k], target);
        if (distance <= SNAP_METERS) {
            const score = Math.abs(k - want) + distance * 0.05;
            if (score < bestScore) {
                bestScore = score;
                best = k;
            }
        }
    }
    return best;
};

const SEGMENT_WINDOW_M = 200;

// Closest point to `target` on the route within SEGMENT_WINDOW_M (along the route) of vertex k.
// Segment s runs from points[s] to points[s + 1].
const projectNear = (points, target, k) => {
    let from = k;
    for (let run = 0; from > 0 && run < SEGMENT_WINDOW_M; from -= 1) run += meters(points[from - 1], points[from]);
    let to = k;
    for (let run = 0; to < points.length - 1 && run < SEGMENT_WINDOW_M; to += 1) run += meters(points[to], points[to + 1]);
    const kx = Math.cos((target[1] * Math.PI) / 180);
    let best = null;
    for (let s = from; s < to; s += 1) {
        const [ax, ay] = points[s];
        const [bx, by] = points[s + 1];
        const vx = (bx - ax) * kx;
        const vy = by - ay;
        const l2 = vx * vx + vy * vy;
        const t = l2 > 0 ? Math.max(0, Math.min(1, ((target[0] - ax) * kx * vx + (target[1] - ay) * vy) / l2)) : 0;
        const point = [ax + (bx - ax) * t, ay + (by - ay) * t];
        const distance = meters(point, target);
        if (!best || distance < best.distance) best = { s, t, point, distance };
    }
    return best;
};

const dedupe = (path) => path.filter((point, index) => !index || point[0] !== path[index - 1][0] || point[1] !== path[index - 1][1]);

// The leg starts and ends on the road next to its stops, not at the stop points, so the line never
// runs from a stop back to the nearest route vertex (often an intersection) and on again.
export const slicePath = ({ route, sequence, i, j }) => {
    const stops = sequence?.slice(i, j + 1).filter((stop) => stop?.lat != null && stop?.lng != null).map((stop) => [Number(stop.lng), Number(stop.lat)]) ?? [];
    const points = route?.coordinates;
    if (!points?.length || stops.length < 2) return stops;

    const last = Math.max(sequence.length - 1, 1);
    const a = pickIndex(points, stops[0], 0, i / last);
    if (a < 0) return stops;
    const b = pickIndex(points, stops[stops.length - 1], a + 1, j / last);
    if (b < 0) return stops;

    let slice = [stops[0], ...points.slice(a, b + 1), stops[stops.length - 1]];
    if (points.length > 1) {
        const start = projectNear(points, stops[0], a);
        const end = projectNear(points, stops[stops.length - 1], b);
        if (start && end && (start.s < end.s || (start.s === end.s && start.t < end.t))) {
            slice = dedupe([start.point, ...points.slice(start.s + 1, end.s + 1), end.point]);
        }
    }
    return pathLength(slice) > pathLength(stops) * DETOUR_LIMIT ? stops : slice;
};

export const bboxOf = (points) => {
    if (!points?.length) return null;
    const lngs = points.map((p) => p[0]);
    const lats = points.map((p) => p[1]);
    return [Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)];
};

export const normalizeBbox = (bbox) => {
    if (!Array.isArray(bbox)) return null;
    const flat = Array.isArray(bbox[0]) ? [...bbox[0], ...bbox[1]] : bbox;
    return flat.length === 4 && flat.every((n) => Number.isFinite(Number(n))) ? flat.map(Number) : null;
};

export const walkLegPath = (leg) =>
    leg.path?.length > 1
        ? leg.path
        : [[Number(leg.from.lng), Number(leg.from.lat)], [Number(leg.to.lng), Number(leg.to.lat)]];

export const journeyPoints = (journey) => {
    if (!journey) return [];
    const points = [];
    if (journey.origin) points.push([Number(journey.origin.lng), Number(journey.origin.lat)]);
    if (journey.destination) points.push([Number(journey.destination.lng), Number(journey.destination.lat)]);
    journey.legs?.forEach((leg) => {
        if (leg.type === 'walk') {
            points.push(...walkLegPath(leg));
        } else {
            points.push(...slicePath(leg));
        }
    });
    return points;
};
