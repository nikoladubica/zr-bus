const DEG = Math.PI / 180;
const M_PER_DEG = 111195;
const COS_LAT = Math.cos(45.38 * DEG);

const SPUR_MAX_M = 40;
const SAME_POINT_M = 1;

export const toMeters = (lng, lat) => [lng * M_PER_DEG * COS_LAT, lat * M_PER_DEG];
export const toLngLat = (x, y) => [x / (M_PER_DEG * COS_LAT), y / M_PER_DEG];

const gap = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

// Routes dip a few metres into side roads to touch a stop and come straight back;
// driven literally, the bus would spin in place there.
const withoutSpurs = (points) => {
    const kept = [...points];
    for (let i = 1; i < kept.length - 1; i += 1) {
        let depth = 0;
        let length = 0;
        while (i - depth - 1 >= 0 && i + depth + 1 < kept.length && gap(kept[i - depth - 1], kept[i + depth + 1]) < SAME_POINT_M) {
            length += gap(kept[i - depth], kept[i - depth - 1]);
            depth += 1;
        }
        if (depth > 0 && length < SPUR_MAX_M) {
            kept.splice(i - depth + 1, depth * 2);
            i = Math.max(0, i - depth - 1);
        }
    }
    return kept;
};

const angleDiff = (from, to) => {
    const diff = (to - from) % (2 * Math.PI);
    if (diff > Math.PI) return diff - 2 * Math.PI;
    if (diff <= -Math.PI) return diff + 2 * Math.PI;
    return diff;
};

export const createPath = (lngLats) => {
    const raw = lngLats.map(([lng, lat]) => toMeters(Number(lng), Number(lat)));
    const points = withoutSpurs(raw.filter((point, i) => i === 0 || gap(raw[i - 1], point) > 0));

    const cum = [0];
    // Headings are unwrapped (they keep counting past 360°) so averaging them over a
    // window turns the bus smoothly, U-turns included. `turned` is their running integral.
    const headings = [];
    const turned = [0];
    for (let i = 1; i < points.length; i += 1) {
        const length = gap(points[i - 1], points[i]);
        const heading = Math.atan2(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
        const previous = headings[headings.length - 1];
        headings.push(previous === undefined ? heading : previous + angleDiff(previous, heading));
        cum.push(cum[i - 1] + length);
        turned.push(turned[i - 1] + headings[i - 1] * length);
    }
    const length = cum[cum.length - 1];

    const segmentAt = (s) => {
        let low = 0;
        let high = points.length - 2;
        while (low < high) {
            const mid = (low + high + 1) >> 1;
            if (cum[mid] <= s) low = mid;
            else high = mid - 1;
        }
        return low;
    };

    const turnedAt = (s) => {
        if (s <= 0) return s * headings[0];
        if (s >= length) return turned[turned.length - 1] + (s - length) * headings[headings.length - 1];
        const i = segmentAt(s);
        return turned[i] + (s - cum[i]) * headings[i];
    };

    const at = (distance, window) => {
        const s = Math.min(length, Math.max(0, distance));
        const i = segmentAt(s);
        const u = (s - cum[i]) / (cum[i + 1] - cum[i]);
        return {
            x: points[i][0] + u * (points[i + 1][0] - points[i][0]),
            y: points[i][1] + u * (points[i + 1][1] - points[i][1]),
            heading: (turnedAt(s + window) - turnedAt(s - window)) / (2 * window),
        };
    };

    const project = ([x, y], maxOffset) => {
        const found = [];
        for (let i = 0; i < points.length - 1; i += 1) {
            const [ax, ay] = points[i];
            const dx = points[i + 1][0] - ax;
            const dy = points[i + 1][1] - ay;
            const u = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
            const offset = Math.hypot(ax + u * dx - x, ay + u * dy - y);
            if (offset <= maxOffset) found.push({ distance: cum[i] + u * (cum[i + 1] - cum[i]), offset });
        }
        return found;
    };

    return { length, at, project };
};

const MAX_STOP_OFFSET_M = 90;

// Loops pass the same stop twice, so the nearest point alone can pick the wrong pass. This
// picks the closest set of points whose distance never decreases from stop to stop.
export const placeStops = (path, stopPoints) => {
    const distances = stopPoints.map(() => null);
    let front = [{ distance: 0, cost: 0, previous: null, index: -1 }];

    stopPoints.forEach((point, index) => {
        if (!path || !point) return;
        const next = [];
        path.project(point, MAX_STOP_OFFSET_M).forEach(({ distance, offset }) => {
            let best = null;
            front.forEach((state) => {
                if (state.distance <= distance && (!best || state.cost < best.cost)) best = state;
            });
            if (best) next.push({ distance, cost: best.cost + offset, previous: best, index });
        });
        if (next.length) front = next;
    });

    let state = front.reduce((best, candidate) => (candidate.cost < best.cost ? candidate : best));
    while (state && state.index >= 0) {
        distances[state.index] = state.distance;
        state = state.previous;
    }
    return distances;
};
