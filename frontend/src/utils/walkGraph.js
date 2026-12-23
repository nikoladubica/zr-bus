import { getDistance } from './helpers';

export const WALK_GRAPH_URL = '/data/walk-graph.json';

// A point farther than this from any street is outside the graph; callers fall back to the estimate.
const SNAP_MAX_M = 150;
const CELL_M = 160;
const KY = 110574;
const KX = 111320 * Math.cos((45.38 * Math.PI) / 180);
const PATH_LIMIT_M = 4000;

const toXY = (lat, lng) => [lng * KX, lat * KY];

class MinHeap {
    constructor() {
        this.keys = [];
        this.vals = [];
    }

    get size() {
        return this.keys.length;
    }

    push(key, val) {
        const { keys, vals } = this;
        let i = keys.length;
        keys.push(key);
        vals.push(val);
        while (i > 0) {
            const p = (i - 1) >> 1;
            if (keys[p] <= key) break;
            keys[i] = keys[p];
            vals[i] = vals[p];
            i = p;
        }
        keys[i] = key;
        vals[i] = val;
    }

    pop() {
        const { keys, vals } = this;
        const topKey = keys[0];
        const topVal = vals[0];
        const lastKey = keys.pop();
        const lastVal = vals.pop();
        const n = keys.length;
        if (n) {
            let i = 0;
            for (;;) {
                const l = 2 * i + 1;
                if (l >= n) break;
                const r = l + 1;
                const c = r < n && keys[r] < keys[l] ? r : l;
                if (keys[c] >= lastKey) break;
                keys[i] = keys[c];
                vals[i] = vals[c];
                i = c;
            }
            keys[i] = lastKey;
            vals[i] = lastVal;
        }
        return [topKey, topVal];
    }
}

/**
 * createWalkGraph(data) -> walker
 *   distances(origin, targets: [{ id, lat, lng }], limitM) -> Map(id -> metres, Infinity when not reachable within limitM)
 *                                                            | null when origin is off the network (use the estimate)
 *   distance(a, b, limitM) -> metres | Infinity | null
 *   path(a, b) -> [[lng, lat], …] along streets | null
 * Targets that are off the network are left out of the distances map; callers estimate those.
 */
export const createWalkGraph = (data) => {
    const nodeCount = data.n.length / 2;
    const lat = new Float64Array(nodeCount);
    const lng = new Float64Array(nodeCount);
    let accLat = 0;
    let accLng = 0;
    for (let i = 0; i < nodeCount; i += 1) {
        accLat += data.n[2 * i];
        accLng += data.n[2 * i + 1];
        lat[i] = accLat / 1e5;
        lng[i] = accLng / 1e5;
    }

    const edgeCount = data.e.length / 3;
    const ea = new Int32Array(edgeCount);
    const eb = new Int32Array(edgeCount);
    const elen = new Float64Array(edgeCount);
    const degree = new Int32Array(nodeCount + 1);
    for (let k = 0; k < edgeCount; k += 1) {
        ea[k] = data.e[3 * k];
        eb[k] = data.e[3 * k + 1];
        elen[k] = data.e[3 * k + 2];
        degree[ea[k] + 1] += 1;
        degree[eb[k] + 1] += 1;
    }
    for (let i = 0; i < nodeCount; i += 1) degree[i + 1] += degree[i];
    const adjStart = degree;
    const adjNode = new Int32Array(edgeCount * 2);
    const adjEdge = new Int32Array(edgeCount * 2);
    const fill = adjStart.slice(0, nodeCount);
    for (let k = 0; k < edgeCount; k += 1) {
        adjNode[fill[ea[k]]] = eb[k];
        adjEdge[fill[ea[k]]++] = k;
        adjNode[fill[eb[k]]] = ea[k];
        adjEdge[fill[eb[k]]++] = k;
    }

    // Edge polylines ([[lat, lng], …] from node a to node b) and cumulative lengths scaled to the edge length.
    const pts = new Array(edgeCount);
    const cum = new Array(edgeCount);
    for (let k = 0; k < edgeCount; k += 1) {
        const line = [[lat[ea[k]], lng[ea[k]]]];
        const g = data.g[k];
        if (g) {
            let pLat = Math.round(lat[ea[k]] * 1e5);
            let pLng = Math.round(lng[ea[k]] * 1e5);
            for (let i = 0; i < g.length; i += 2) {
                pLat += g[i];
                pLng += g[i + 1];
                line.push([pLat / 1e5, pLng / 1e5]);
            }
        }
        line.push([lat[eb[k]], lng[eb[k]]]);
        const lengths = [0];
        for (let i = 1; i < line.length; i += 1) {
            const [ax, ay] = toXY(...line[i - 1]);
            const [bx, by] = toXY(...line[i]);
            lengths.push(lengths[i - 1] + Math.hypot(bx - ax, by - ay));
        }
        const scale = lengths[lengths.length - 1] > 0 ? elen[k] / lengths[lengths.length - 1] : 0;
        pts[k] = line;
        cum[k] = lengths.map((v) => v * scale);
    }

    const grid = new Map();
    const cellKey = (cx, cy) => cx * 100000 + cy;
    for (let k = 0; k < edgeCount; k += 1) {
        const line = pts[k];
        for (let s = 0; s < line.length - 1; s += 1) {
            const [ax, ay] = toXY(...line[s]);
            const [bx, by] = toXY(...line[s + 1]);
            const x0 = Math.floor(Math.min(ax, bx) / CELL_M);
            const x1 = Math.floor(Math.max(ax, bx) / CELL_M);
            const y0 = Math.floor(Math.min(ay, by) / CELL_M);
            const y1 = Math.floor(Math.max(ay, by) / CELL_M);
            for (let cx = x0; cx <= x1; cx += 1) {
                for (let cy = y0; cy <= y1; cy += 1) {
                    const key = cellKey(cx, cy);
                    let bucket = grid.get(key);
                    if (!bucket) grid.set(key, (bucket = []));
                    bucket.push(k, s);
                }
            }
        }
    }

    const snapCache = new Map();
    const snap = (point) => {
        const pLat = Number(point?.lat);
        const pLng = Number(point?.lng);
        if (!Number.isFinite(pLat) || !Number.isFinite(pLng)) return null;
        const key = `${pLat},${pLng}`;
        if (snapCache.has(key)) return snapCache.get(key);
        const [px, py] = toXY(pLat, pLng);
        const cx = Math.floor(px / CELL_M);
        const cy = Math.floor(py / CELL_M);
        let best = null;
        for (let dx = -1; dx <= 1; dx += 1) {
            for (let dy = -1; dy <= 1; dy += 1) {
                const bucket = grid.get(cellKey(cx + dx, cy + dy));
                if (!bucket) continue;
                for (let i = 0; i < bucket.length; i += 2) {
                    const k = bucket[i];
                    const s = bucket[i + 1];
                    const [ax, ay] = toXY(...pts[k][s]);
                    const [bx, by] = toXY(...pts[k][s + 1]);
                    const vx = bx - ax;
                    const vy = by - ay;
                    const l2 = vx * vx + vy * vy;
                    const t = l2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / l2)) : 0;
                    const perp = Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
                    if (perp <= SNAP_MAX_M && (!best || perp < best.perp)) {
                        best = { edge: k, seg: t, s, perp, point: [pLat, pLng] };
                    }
                }
            }
        }
        if (best) {
            const { edge, s, seg } = best;
            best.along = cum[edge][s] + (cum[edge][s + 1] - cum[edge][s]) * seg;
            const [aLat, aLng] = pts[edge][s];
            const [bLat, bLng] = pts[edge][s + 1];
            best.proj = [aLat + (bLat - aLat) * seg, aLng + (bLng - aLng) * seg];
        }
        if (snapCache.size > 5000) snapCache.clear();
        snapCache.set(key, best);
        return best;
    };

    const dist = new Float64Array(nodeCount).fill(Infinity);
    const prevNode = new Int32Array(nodeCount).fill(-1);
    const prevEdge = new Int32Array(nodeCount).fill(-1);
    let touched = [];

    const run = (origin, limit) => {
        touched.forEach((i) => {
            dist[i] = Infinity;
            prevNode[i] = -1;
            prevEdge[i] = -1;
        });
        touched = [];
        const heap = new MinHeap();
        const seed = (node, d) => {
            if (d >= dist[node]) return;
            if (dist[node] === Infinity) touched.push(node);
            dist[node] = d;
            prevNode[node] = -1;
            prevEdge[node] = -1;
            heap.push(d, node);
        };
        seed(ea[origin.edge], origin.perp + origin.along);
        seed(eb[origin.edge], origin.perp + elen[origin.edge] - origin.along);
        while (heap.size) {
            const [d, u] = heap.pop();
            if (d > dist[u] || d > limit) continue;
            for (let j = adjStart[u]; j < adjStart[u + 1]; j += 1) {
                const v = adjNode[j];
                const nd = d + elen[adjEdge[j]];
                if (nd < dist[v]) {
                    if (dist[v] === Infinity) touched.push(v);
                    dist[v] = nd;
                    prevNode[v] = u;
                    prevEdge[v] = adjEdge[j];
                    heap.push(nd, v);
                }
            }
        }
    };

    const reach = (origin, target) => {
        const viaA = dist[ea[target.edge]] + target.along;
        const viaB = dist[eb[target.edge]] + elen[target.edge] - target.along;
        let best = { m: Math.min(viaA, viaB), end: viaA <= viaB ? 'a' : 'b' };
        if (origin.edge === target.edge) {
            const direct = Math.abs(origin.along - target.along) + origin.perp;
            if (direct <= best.m) best = { m: direct, end: 'same' };
        }
        return { m: best.m + target.perp, end: best.end };
    };

    const distances = (origin, targets, limitM) => {
        const from = snap(origin);
        if (!from) return null;
        run(from, limitM);
        const out = new Map();
        targets.forEach((target) => {
            const to = snap(target);
            if (!to) return;
            const { m } = reach(from, to);
            out.set(target.id, m <= limitM ? Math.round(m) : Infinity);
        });
        return out;
    };

    const distance = (a, b, limitM) => {
        const result = distances(a, [{ id: 0, lat: b.lat, lng: b.lng }], limitM);
        if (!result) return null;
        return result.has(0) ? result.get(0) : null;
    };

    // Points of edge k between two positions along it, in walking order, including the end positions.
    const partial = (k, s0, p0, s1, p1) => {
        const line = pts[k];
        const out = [p0];
        if (s0 < s1 || (s0 === s1 && cumAt(k, s0, p0) <= cumAt(k, s1, p1))) {
            for (let i = s0 + 1; i <= s1; i += 1) out.push(line[i]);
        } else {
            for (let i = s0; i > s1; i -= 1) out.push(line[i]);
        }
        out.push(p1);
        return out;
    };
    const cumAt = (k, s, p) => cum[k][s] + getDistance(pts[k][s], p);

    const pathCache = new Map();
    const path = (a, b) => {
        const from = snap(a);
        const to = snap(b);
        if (!from || !to) return null;
        const key = `${from.point}|${to.point}`;
        if (pathCache.has(key)) return pathCache.get(key);
        run(from, PATH_LIMIT_M);
        const { m, end } = reach(from, to);
        if (!Number.isFinite(m)) return null;

        let coords;
        if (end === 'same') {
            coords = partial(from.edge, from.s, from.proj, to.s, to.proj);
        } else {
            const endNode = end === 'a' ? ea[to.edge] : eb[to.edge];
            const chain = [];
            let startNode = endNode;
            while (prevNode[startNode] !== -1) {
                chain.push(prevEdge[startNode]);
                startNode = prevNode[startNode];
            }
            chain.reverse();

            const last = pts[from.edge].length - 1;
            coords = startNode === ea[from.edge]
                ? partial(from.edge, from.s, from.proj, 0, pts[from.edge][0])
                : partial(from.edge, from.s, from.proj, last - 1, pts[from.edge][last]);
            let node = startNode;
            chain.forEach((k) => {
                const line = ea[k] === node ? pts[k] : [...pts[k]].reverse();
                coords.push(...line.slice(1));
                node = ea[k] === node ? eb[k] : ea[k];
            });
            const tail = end === 'a'
                ? partial(to.edge, 0, pts[to.edge][0], to.s, to.proj)
                : partial(to.edge, pts[to.edge].length - 2, pts[to.edge][pts[to.edge].length - 1], to.s, to.proj);
            coords.push(...tail.slice(1));
        }
        const result = [from.point, ...coords, to.point].map(([pLat, pLng]) => [pLng, pLat]);
        if (pathCache.size > 200) pathCache.clear();
        pathCache.set(key, result);
        return result;
    };

    return { distances, distance, path, snap };
};

let loading = null;

export const loadWalkGraph = () => {
    if (!loading) {
        loading = fetch(WALK_GRAPH_URL)
            .then((response) => {
                if (!response.ok) throw new Error(`walk graph: HTTP ${response.status}`);
                return response.json();
            })
            .then(createWalkGraph)
            .catch((error) => {
                loading = null;
                throw error;
            });
    }
    return loading;
};
