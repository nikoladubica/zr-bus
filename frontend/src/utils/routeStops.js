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

    const via = [Number(stop.lng), Number(stop.lat)];
    const waypoints = [prev?.point, via, next?.point].filter(Boolean);
    if (waypoints.length < 2) return null;

    return {
        waypoints,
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
