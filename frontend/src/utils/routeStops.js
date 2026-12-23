// Geometry helpers that tie a line's ordered stops to its saved route polyline.
// Coordinates follow GeoJSON order: [lng, lat]. Stops are { lat, lng }.

const M_PER_DEG_LAT = 110540;
const M_PER_DEG_LNG_AT_EQUATOR = 111320;

// A stop farther than this from the route is treated as "not on the route".
export const OFF_ROUTE_M = 25;

// Per-stop cost cap for the alignment, so one misplaced stop cannot drag its neighbours
// onto the wrong part of the route.
const ALIGN_COST_CAP_M = 200;

const toXY = ([lng, lat], cosLat) => [lng * M_PER_DEG_LNG_AT_EQUATOR * cosLat, lat * M_PER_DEG_LAT];

const projectOnSegment = (p, a, b) => {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len2 = dx * dx + dy * dy;
    let t = len2 === 0 ? 0 : ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    return { t, dist: Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy)) };
};

const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

const hasCoords = (s) => Number.isFinite(Number(s?.lat)) && Number.isFinite(Number(s?.lng));

// Place each stop on a route segment so that stops keep their order along the route
// and the total stop-to-route distance is smallest (dynamic programming). Greedy nearest
// matching breaks on out-and-back lines that pass the same stop twice.
// Returns one entry per stop: { seg, t, dist, point } or null for stops without coordinates
// or when `skip(index)` is true.
export const matchStopsToRoute = (coords, stops, skip = () => false) => {
    const result = stops.map(() => null);
    if (!Array.isArray(coords) || coords.length < 2) return result;
    const cosLat = Math.cos((coords[0][1] * Math.PI) / 180);
    const xy = coords.map((c) => toXY(c, cosLat));
    const segCount = xy.length - 1;

    const used = [];
    stops.forEach((stop, index) => {
        if (hasCoords(stop) && !skip(index)) used.push(index);
    });
    if (!used.length) return result;

    const proj = used.map((index) => {
        const p = toXY([Number(stops[index].lng), Number(stops[index].lat)], cosLat);
        const row = new Array(segCount);
        for (let i = 0; i < segCount; i++) row[i] = projectOnSegment(p, xy[i], xy[i + 1]);
        return row;
    });

    // best[k][i]: cheapest placement of stops 0..k with stop k on segment i.
    // from[k][i]: segment of stop k-1 in that placement.
    const best = [];
    const from = [];
    for (let k = 0; k < used.length; k++) {
        const row = new Float64Array(segCount);
        const back = new Int32Array(segCount);
        let prefixMin = Infinity;
        let prefixArg = 0;
        for (let i = 0; i < segCount; i++) {
            if (k > 0 && best[k - 1][i] < prefixMin) {
                prefixMin = best[k - 1][i];
                prefixArg = i;
            }
            row[i] = Math.min(proj[k][i].dist, ALIGN_COST_CAP_M) + (k > 0 ? prefixMin : 0);
            back[i] = prefixArg;
        }
        best.push(row);
        from.push(back);
    }

    let seg = 0;
    const last = best[used.length - 1];
    for (let i = 1; i < segCount; i++) if (last[i] < last[seg]) seg = i;
    for (let k = used.length - 1; k >= 0; k--) {
        const { t, dist } = proj[k][seg];
        result[used[k]] = { seg, t, dist, point: lerp(coords[seg], coords[seg + 1], t) };
        seg = from[k][seg];
    }
    return result;
};

// Plan a local re-route through stop `index` (whose coordinates may have changed):
// keep the route before the previous stop and after the next stop, and ask the router
// only for previous stop → this stop → next stop. Returns null if it cannot be planned.
export const planStopReroute = (coords, stops, index) => {
    const stop = stops[index];
    if (!hasCoords(stop) || !Array.isArray(coords) || coords.length < 2) return null;
    const matches = matchStopsToRoute(coords, stops, (i) => i === index);

    let prev = null;
    for (let i = index - 1; i >= 0; i--) if (matches[i]) { prev = matches[i]; break; }
    let next = null;
    for (let i = index + 1; i < stops.length; i++) if (matches[i]) { next = matches[i]; break; }

    // Between the neighbours, follow the old route's streets (guides) and the stop itself.
    const legs = routeGuideWaypoints(coords, stops, { from: prev, to: next, free: [index] });
    if (prev) legs[0].unshift(prev.point);
    if (next) legs[legs.length - 1].push(next.point);
    if (legs.reduce((n, leg) => n + leg.length, 0) < 2) return null;

    return {
        legs,
        prev,
        next,
        // How far the neighbouring stops are from the old route; large values mean the
        // old route did not really pass them and the splice points are unreliable.
        anchorOffset: Math.max(prev?.dist ?? 0, next?.dist ?? 0),
    };
};

// Splice a generated [lng, lat][] path into the old route according to a plan.
export const applyStopReroute = (coords, plan, generated) => {
    const head = plan.prev ? coords.slice(0, plan.prev.seg + 1) : [];
    const tail = plan.next ? coords.slice(plan.next.seg + 1) : [];
    return [...head, ...generated, ...tail];
};

// Waypoints for a full route through every stop, in order.
export const stopsToWaypoints = (stops) =>
    stops.filter(hasCoords).map((s) => [Number(s.lng), Number(s.lat)]);

// Spacing of guide points taken from an existing route, and how much room to leave
// around each stop so a guide never pulls the path back and forth next to it.
const GUIDE_SPACING_M = 120;
const GUIDE_STOP_CLEARANCE_M = 40;
// Guides go in the middle of an old-route segment at least this long, found within this
// distance of the ideal spot.
const GUIDE_MIN_SEGMENT_M = 20;
const GUIDE_WINDOW_M = 50;
// Two points this close, at equal distances before and after a turn, mean the path
// is coming back the way it went.
const RETRACE_TOLERANCE_M = 8;
const RETRACE_PROBE_M = 10;
const RETRACE_STEP_M = 5;
// Only out-and-back sections up to this long count as detours to touch a stop; longer
// ones are real (a line that returns along the same streets).
const MAX_DETOUR_M = 600;
// A detour is let go (its way back gets no guides) when a moved stop is this close to
// its turning point, so the router can carry on past the stop instead of turning back.
const DETOUR_RELEASE_M = 150;

const routeGeometry = (coords) => {
    const cosLat = Math.cos((coords[0][1] * Math.PI) / 180);
    const xy = coords.map((c) => toXY(c, cosLat));
    const cum = [0];
    for (let i = 1; i < xy.length; i++) cum.push(cum[i - 1] + Math.hypot(xy[i][0] - xy[i - 1][0], xy[i][1] - xy[i - 1][1]));
    const pointAt = (d) => {
        let lo = 0;
        let hi = cum.length - 1;
        while (hi - lo > 1) {
            const mid = (lo + hi) >> 1;
            if (cum[mid] <= d) lo = mid; else hi = mid;
        }
        const span = cum[hi] - cum[lo];
        return lerp(xy[lo], xy[hi], span ? Math.min(1, Math.max(0, (d - cum[lo]) / span)) : 0);
    };
    return { xy, cum, cosLat, pointAt };
};

// Out-and-back sections: the path turns around and retraces itself. Routers make short
// ones to touch a stop that sits off their path; lines also turn around at termini.
// Returns [{ index (turning vertex), pos (m along the path), length (one way, m),
// backFrom, backTo (vertex range of the way back) }].
export const findRetraces = (coords, maxLengthM = Infinity) => {
    const apexes = [];
    if (!Array.isArray(coords) || coords.length < 3) return apexes;
    const { cum, pointAt } = routeGeometry(coords);
    const total = cum[cum.length - 1];
    const gap = (c, d) => {
        const a = pointAt(c - d);
        const b = pointAt(c + d);
        return Math.hypot(a[0] - b[0], a[1] - b[1]);
    };
    let skipUntil = -Infinity;
    for (let i = 1; i < coords.length - 1; i++) {
        const c = cum[i];
        if (c < skipUntil || c < RETRACE_PROBE_M || c + RETRACE_PROBE_M > total) continue;
        if (gap(c, RETRACE_PROBE_M) > RETRACE_TOLERANCE_M) continue;
        let d = RETRACE_PROBE_M;
        while (c - d - RETRACE_STEP_M >= 0 && c + d + RETRACE_STEP_M <= total
            && gap(c, d + RETRACE_STEP_M) <= RETRACE_TOLERANCE_M) d += RETRACE_STEP_M;
        skipUntil = c + RETRACE_PROBE_M;
        if (d > maxLengthM) continue;
        let backTo = i;
        while (backTo + 1 < cum.length && cum[backTo + 1] <= c + d) backTo++;
        apexes.push({ index: i, pos: c, length: d, backFrom: i + 1, backTo });
    }
    return apexes;
};

// Waypoints that make a router follow an existing route's streets: every stop, plus guide
// points sampled along the old route between them, except right next to stops.
// Returned as legs (arrays of [lng, lat]) to route one after another: a leg ends at a stop
// where the old route turns around, since routers avoid U-turns mid-request.
// Stops in `free`, or more than OFF_ROUTE_M from the old route, count as moved: a short
// detour that turned near one of them gets no guides on its way back, so the router may
// carry on past the stop. Optional `from`/`to` matches limit the range.
export const routeGuideWaypoints = (coords, stops, { matches, from = null, to = null, free = [] } = {}) => {
    if (!Array.isArray(coords) || coords.length < 2) return [stopsToWaypoints(stops)];
    const { cum, cosLat } = routeGeometry(coords);
    const posOf = (m) => cum[m.seg] + m.t * (cum[m.seg + 1] - cum[m.seg]);
    const midOf = (k) => (cum[k] + cum[k + 1]) / 2;
    const fromPos = from ? posOf(from) : -Infinity;
    const toPos = to ? posOf(to) : Infinity;
    const matched = matches ?? matchStopsToRoute(coords, stops);
    const isMoved = (i) => free.includes(i) || (matched[i] != null && matched[i].dist > OFF_ROUTE_M);

    const apexes = findRetraces(coords);
    const movedXY = stops
        .map((s, i) => (hasCoords(s) && isMoved(i) ? toXY([Number(s.lng), Number(s.lat)], cosLat) : null))
        .filter(Boolean);
    const back = new Set();
    for (const apex of apexes) {
        if (apex.length > MAX_DETOUR_M) continue;
        const a = toXY(coords[apex.index], cosLat);
        if (!movedXY.some((p) => Math.hypot(a[0] - p[0], a[1] - p[1]) <= DETOUR_RELEASE_M)) continue;
        for (let j = apex.backFrom; j <= apex.backTo; j++) back.add(j);
    }

    const items = [];
    let lastPos = -Infinity;
    stops.forEach((s, i) => {
        if (!hasCoords(s)) return;
        const m = matched[i];
        let pos = m ? posOf(m) : lastPos;
        pos = Math.max(pos, lastPos);
        if (free.includes(i)) pos = Math.min(Math.max(pos, fromPos + 1e-6), toPos - 1e-6);
        lastPos = pos;
        if (pos <= fromPos || pos >= toPos) return;
        const turn = !isMoved(i) && apexes.some((a) => Math.abs(a.pos - pos) <= GUIDE_STOP_CLEARANCE_M);
        items.push({ pos, rank: 1, point: [Number(s.lng), Number(s.lat)], stop: i, turn });
    });
    const firstStop = from ? fromPos : (items[0]?.pos ?? 0);
    const lastStop = to ? toPos : (items[items.length - 1]?.pos ?? cum[cum.length - 1]);
    const anchors = items.filter((it) => !free.includes(it.stop)).map((it) => it.pos);
    if (from) anchors.push(fromPos);
    if (to) anchors.push(toPos);

    // Guides sit in the middle of a straight piece of the old route, away from its vertices:
    // a point right at a junction can snap onto the side street and force a loop.
    let seg = 0;
    let lastGuideSeg = -1;
    for (let d = firstStop + GUIDE_SPACING_M / 2; d < lastStop; d += GUIDE_SPACING_M) {
        while (seg < cum.length - 2 && cum[seg + 1] < d) seg++;
        let best = -1;
        for (let k = seg; k >= 0 && cum[k + 1] >= d - GUIDE_WINDOW_M; k--) {
            if (cum[k + 1] - cum[k] >= GUIDE_MIN_SEGMENT_M && (best < 0 || Math.abs(midOf(k) - d) < Math.abs(midOf(best) - d))) best = k;
        }
        for (let k = seg + 1; k < cum.length - 1 && cum[k] <= d + GUIDE_WINDOW_M; k++) {
            if (cum[k + 1] - cum[k] >= GUIDE_MIN_SEGMENT_M && (best < 0 || Math.abs(midOf(k) - d) < Math.abs(midOf(best) - d))) best = k;
        }
        if (best < 0 || best === lastGuideSeg) continue;
        const pos = midOf(best);
        if (back.has(best + 1)) continue;
        if (anchors.some((p) => Math.abs(p - pos) < GUIDE_STOP_CLEARANCE_M)) continue;
        if (pos - firstStop < GUIDE_STOP_CLEARANCE_M || lastStop - pos < GUIDE_STOP_CLEARANCE_M) continue;
        lastGuideSeg = best;
        items.push({ pos, rank: 0, point: lerp(coords[best], coords[best + 1], 0.5) });
    }

    // Stops keep their order; guides slot in by position (a guide at the same spot goes first).
    items.sort((a, b) => a.pos - b.pos || a.rank - b.rank || (a.stop ?? 0) - (b.stop ?? 0));
    const legs = [[]];
    items.forEach((it, k) => {
        legs[legs.length - 1].push(it.point);
        if (it.turn && k > 0 && k < items.length - 1) legs.push([it.point]);
    });
    return legs;
};

// Stops reached by a short out-and-back stub: the path drives up to the stop and turns
// around. Returns stop indexes. Usually means the stop sits just off the bus's street.
export const findStopStubs = (coords, stops, maxLengthM = 150) => {
    const apexes = findRetraces(coords, maxLengthM);
    if (!apexes.length) return [];
    const cosLat = Math.cos((coords[0][1] * Math.PI) / 180);
    const result = [];
    stops.forEach((s, i) => {
        if (!hasCoords(s)) return;
        const p = toXY([Number(s.lng), Number(s.lat)], cosLat);
        const hit = apexes.some(({ index, length }) => {
            if (length > maxLengthM) return false;
            const a = toXY(coords[index], cosLat);
            return Math.hypot(a[0] - p[0], a[1] - p[1]) <= OFF_ROUTE_M;
        });
        if (hit) result.push(i);
    });
    return result;
};

// Split waypoints into router-sized chunks that share their boundary point.
export const chunkWaypoints = (waypoints, max = 50) => {
    if (waypoints.length <= max) return [waypoints];
    const chunks = [];
    for (let i = 0; i < waypoints.length - 1; i += max - 1) {
        chunks.push(waypoints.slice(i, i + max));
    }
    return chunks;
};

// Join chunked router results, dropping the duplicated boundary vertex.
export const joinChunks = (paths) =>
    paths.reduce((all, path, i) => (i === 0 ? path.slice() : all.concat(path.slice(1))), []);

// Sort lines-locations rows by stop order and flatten them to stops.
export const orderedStops = (linesLocations) =>
    [...(linesLocations ?? [])]
        .sort((a, b) => a.stop_number - b.stop_number)
        .map((ll) => ({
            assignmentId: ll.id,
            stopNumber: ll.stop_number,
            id: ll.locations?.id,
            lat_name: ll.locations?.lat_name,
            cyr_name: ll.locations?.cyr_name,
            lat: ll.locations?.lat,
            lng: ll.locations?.lng,
        }));
