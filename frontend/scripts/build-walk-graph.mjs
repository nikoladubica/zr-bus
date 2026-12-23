// Builds public/data/walk-graph.json: the OpenStreetMap walking network around every address in
// public/data/addresses.json (city and villages), compressed to junctions + edge geometry.
// usage: node scripts/build-walk-graph.mjs [overpass.json]   (queries Overpass when no file is given)
import { readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const ADDRESSES = fileURLToPath(new URL('../public/data/addresses.json', import.meta.url));
const OUT = fileURLToPath(new URL('../public/data/walk-graph.json', import.meta.url));
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const CELL_LAT = 0.0045;
const CELL_LNG = 0.0064;
const COVER_CELLS = 2;
const MIN_COMPONENT_M = 300;

const R = 6371000;
const rad = (d) => (d * Math.PI) / 180;
const hav = (a, b) => {
    const dLat = rad(b[0] - a[0]);
    const dLng = rad(b[1] - a[1]);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
};

const addressPoints = () => {
    const data = JSON.parse(readFileSync(ADDRESSES, 'utf8'));
    const points = [];
    data.streets.forEach(([, , , , , coords]) => {
        let lat = 0;
        let lng = 0;
        for (let i = 0; i < coords.length; i += 2) {
            lat += coords[i];
            lng += coords[i + 1];
            points.push([lat / 1e5, lng / 1e5]);
        }
    });
    return points;
};

const fetchWays = async (bbox) => {
    const query = `[out:json][timeout:300];
way["highway"]["highway"!~"^(motorway|motorway_link|track|construction|proposed|raceway|bus_guideway|abandoned|platform)$"]["foot"!~"^(no|private)$"]["access"!~"^(no|private)$"]["area"!="yes"](${bbox.join(',')});
out body geom qt;`;
    for (let attempt = 0; attempt < 6; attempt += 1) {
        const url = OVERPASS[attempt % OVERPASS.length];
        console.log(`querying ${url}`);
        try {
            const response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'zr-bus-walk-graph' },
                body: `data=${encodeURIComponent(query)}`,
            });
            const text = await response.text();
            if (response.ok && text.startsWith('{')) {
                const saved = join(tmpdir(), 'walk-graph-overpass.json');
                writeFileSync(saved, text);
                console.log(`  saved the response to ${saved}`);
                return JSON.parse(text);
            }
            console.log(`  HTTP ${response.status}, retrying`);
        } catch (error) {
            console.log(`  ${error.message}, retrying`);
        }
        await new Promise((resolve) => setTimeout(resolve, 15000 * (attempt + 1)));
    }
    throw new Error('Overpass is unavailable; try again later or pass a saved response file');
};

const main = async () => {
    const points = addressPoints();
    const covered = new Set();
    const cellOf = (lat, lng) => [Math.floor(lat / CELL_LAT), Math.floor(lng / CELL_LNG)];
    points.forEach(([lat, lng]) => {
        const [ci, cj] = cellOf(lat, lng);
        for (let di = -COVER_CELLS; di <= COVER_CELLS; di += 1)
            for (let dj = -COVER_CELLS; dj <= COVER_CELLS; dj += 1) covered.add(`${ci + di}|${cj + dj}`);
    });
    const inCover = ([lat, lng]) => covered.has(cellOf(lat, lng).join('|'));

    const lats = points.map((p) => p[0]);
    const lngs = points.map((p) => p[1]);
    const margin = 0.012;
    const bbox = [Math.min(...lats) - margin, Math.min(...lngs) - margin, Math.max(...lats) + margin, Math.max(...lngs) + margin].map((v) =>
        v.toFixed(4),
    );

    const osm = process.argv[2] ? JSON.parse(readFileSync(process.argv[2], 'utf8')) : await fetchWays(bbox);
    const ways = osm.elements.filter((e) => e.type === 'way' && e.geometry && e.nodes?.length === e.geometry.length);

    // Undirected segment graph over OSM nodes, clipped to the covered area.
    const coord = new Map();
    const adj = new Map();
    const link = (a, b) => {
        if (!adj.has(a)) adj.set(a, new Set());
        adj.get(a).add(b);
    };
    ways.forEach((way) => {
        for (let i = 1; i < way.nodes.length; i += 1) {
            const a = way.nodes[i - 1];
            const b = way.nodes[i];
            if (a === b) continue;
            const pa = [way.geometry[i - 1].lat, way.geometry[i - 1].lon];
            const pb = [way.geometry[i].lat, way.geometry[i].lon];
            if (!inCover(pa) || !inCover(pb)) continue;
            coord.set(a, pa);
            coord.set(b, pb);
            link(a, b);
            link(b, a);
        }
    });

    // Drop small islands (closed courtyards, fragments cut by the clip) that would trap a snapped point.
    const keep = new Set();
    const seen = new Set();
    adj.forEach((_, start) => {
        if (seen.has(start)) return;
        const component = [start];
        seen.add(start);
        let length = 0;
        for (let k = 0; k < component.length; k += 1) {
            const u = component[k];
            adj.get(u).forEach((v) => {
                length += hav(coord.get(u), coord.get(v)) / 2;
                if (!seen.has(v)) {
                    seen.add(v);
                    component.push(v);
                }
            });
        }
        if (length >= MIN_COMPONENT_M) component.forEach((u) => keep.add(u));
    });

    // Compress degree-2 chains into edges between junctions.
    const isJunction = (u) => adj.get(u).size !== 2;
    const junctionIndex = new Map();
    const junctions = [];
    const indexOf = (u) => {
        if (!junctionIndex.has(u)) {
            junctionIndex.set(u, junctions.length);
            junctions.push(u);
        }
        return junctionIndex.get(u);
    };
    const used = new Set();
    const segKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
    const edges = [];
    const walkChain = (start, next) => {
        const chain = [start];
        let prev = start;
        let cur = next;
        used.add(segKey(start, next));
        while (!isJunction(cur) && cur !== start) {
            chain.push(cur);
            const [a, b] = [...adj.get(cur)];
            const nxt = a === prev ? b : a;
            used.add(segKey(cur, nxt));
            prev = cur;
            cur = nxt;
        }
        chain.push(cur);
        return chain;
    };
    const addEdge = (chain) => {
        const pts = chain.map((u) => coord.get(u));
        let len = 0;
        for (let i = 1; i < pts.length; i += 1) len += hav(pts[i - 1], pts[i]);
        if (chain[0] === chain[chain.length - 1] && chain.length <= 2) return;
        edges.push({ a: indexOf(chain[0]), b: indexOf(chain[chain.length - 1]), len, mid: pts.slice(1, -1) });
    };
    const nodes = [...keep];
    nodes.filter(isJunction).forEach((u) => {
        adj.get(u).forEach((v) => {
            if (!used.has(segKey(u, v))) addEdge(walkChain(u, v));
        });
    });
    // Loops made only of degree-2 nodes have no junction yet: promote one node per loop.
    nodes.forEach((u) => {
        adj.get(u).forEach((v) => {
            if (!used.has(segKey(u, v))) addEdge(walkChain(u, v));
        });
    });

    const q = (v) => Math.round(v * 1e5);
    const nodeDeltas = [];
    let pLat = 0;
    let pLng = 0;
    junctions.forEach((u) => {
        const [lat, lng] = coord.get(u);
        nodeDeltas.push(q(lat) - pLat, q(lng) - pLng);
        pLat = q(lat);
        pLng = q(lng);
    });
    const edgeFlat = [];
    const geoms = [];
    edges.forEach((edge) => {
        edgeFlat.push(edge.a, edge.b, Math.max(1, Math.round(edge.len)));
        if (!edge.mid.length) {
            geoms.push(0);
            return;
        }
        let [lat, lng] = coord.get(junctions[edge.a]).map(q);
        geoms.push(
            edge.mid.flatMap(([mLat, mLng]) => {
                const out = [q(mLat) - lat, q(mLng) - lng];
                lat = q(mLat);
                lng = q(mLng);
                return out;
            }),
        );
    });

    const data = {
        v: 1,
        source: 'OpenStreetMap contributors (ODbL), via Overpass',
        generated: new Date().toISOString().slice(0, 10),
        // n: junction coordinates as 1e-5° deltas; e: [a, b, metres] per edge; g: per edge, intermediate points as deltas from a (0 = straight)
        n: nodeDeltas,
        e: edgeFlat,
        g: geoms,
    };
    const json = JSON.stringify(data);
    writeFileSync(OUT, json);
    const km = edges.reduce((sum, edge) => sum + edge.len, 0) / 1000;
    console.log(`${ways.length} ways -> ${junctions.length} junctions, ${edges.length} edges, ${km.toFixed(0)} km (bbox ${bbox.join(',')})`);
    console.log(`${OUT}: ${(json.length / 1024).toFixed(0)} KB raw, ${(gzipSync(json, { level: 9 }).length / 1024).toFixed(0)} KB gzip`);
};

await main();
