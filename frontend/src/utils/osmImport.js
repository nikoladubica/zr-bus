// Plan an import of one OpenStreetMap bus route (stops in order + exact path) into a line.
// OSM stops: { osmId, name, latName, lat, lng }. Line stops: orderedStops() rows.
// Locations: rows from GET /locations.

// An OSM stop and a line station are the same stop when this close…
const SAME_STOP_M = 50;
// …or when their names match and they are at most this far apart.
const SAME_NAME_STOP_M = 300;
// An OSM stop not on the line reuses an existing station this close (or same name, near).
const REUSE_LOCATION_M = 30;
const REUSE_NAME_M = 150;
// Coordinate changes below this are not worth writing.
export const MIN_MOVE_M = 3;

const LATIN_FOLD = { š: 's', đ: 'dj', č: 'c', ć: 'c', ž: 'z' };
const CYR = {
    а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', ђ: 'dj', е: 'e', ж: 'z', з: 'z', и: 'i', ј: 'j', к: 'k',
    л: 'l', љ: 'lj', м: 'm', н: 'n', њ: 'nj', о: 'o', п: 'p', р: 'r', с: 's', т: 't', ћ: 'c', у: 'u',
    ф: 'f', х: 'h', ц: 'c', ч: 'c', џ: 'dz', ш: 's',
};

// Compare names across scripts, case, diacritics and punctuation.
export const normalizeName = (name) =>
    [...String(name ?? '').toLowerCase()]
        .map((ch) => CYR[ch] ?? LATIN_FOLD[ch] ?? ch)
        .join('')
        .replace(/[^a-z0-9]/g, '');

// Line numbers: "10A" and OSM's Cyrillic "10а" are the same line.
export const normalizeRef = (ref) => normalizeName(ref);

// Great-circle distance in meters between two { lat, lng } points.
const dist = (a, b) => {
    const rad = (d) => (Number(d) * Math.PI) / 180;
    const dLat = rad(b.lat) - rad(a.lat);
    const dLng = rad(b.lng) - rad(a.lng);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
    return 2 * 6371000 * Math.asin(Math.sqrt(h));
};

const hasCoords = (s) => Number.isFinite(Number(s?.lat)) && Number.isFinite(Number(s?.lng));

const sameStop = (osm, station) => {
    if (!hasCoords(station)) return null;
    const d = dist(osm, station);
    if (d <= SAME_STOP_M) return d;
    const a = normalizeName(osm.latName ?? osm.name);
    if (a && d <= SAME_NAME_STOP_M && (a === normalizeName(station.lat_name) || a === normalizeName(station.cyr_name))) return d;
    return null;
};

// Pair OSM stops with line stations, keeping both orders (longest common subsequence,
// closer pairs preferred). Returns lineIndexByOsm: array of line-station index or -1.
export const alignStops = (osmStops, lineStops) => {
    const n = osmStops.length;
    const m = lineStops.length;
    const score = Array.from({ length: n + 1 }, () => new Float64Array(m + 1));
    for (let i = 1; i <= n; i++) {
        for (let j = 1; j <= m; j++) {
            let best = Math.max(score[i - 1][j], score[i][j - 1]);
            const d = sameStop(osmStops[i - 1], lineStops[j - 1]);
            if (d != null) best = Math.max(best, score[i - 1][j - 1] + 1 + (1 - d / SAME_NAME_STOP_M) * 0.01);
            score[i][j] = best;
        }
    }
    const lineIndexByOsm = new Array(n).fill(-1);
    let i = n;
    let j = m;
    while (i > 0 && j > 0) {
        const d = sameStop(osmStops[i - 1], lineStops[j - 1]);
        if (d != null && score[i][j] === score[i - 1][j - 1] + 1 + (1 - d / SAME_NAME_STOP_M) * 0.01) {
            lineIndexByOsm[i - 1] = j - 1;
            i--;
            j--;
        } else if (score[i - 1][j] >= score[i][j - 1]) {
            i--;
        } else {
            j--;
        }
    }
    return lineIndexByOsm;
};

// How well an OSM route fits a line's current stations (share of stations matched in order).
export const fitScore = (osmStops, lineStops) => {
    if (!lineStops.length) return 0;
    const matched = alignStops(osmStops, lineStops).filter((j) => j >= 0).length;
    return matched / Math.max(lineStops.length, osmStops.length);
};

const findReusable = (osm, locations) => {
    let best = null;
    const name = normalizeName(osm.latName ?? osm.name);
    for (const loc of locations) {
        if (!hasCoords(loc)) continue;
        const d = dist(osm, loc);
        const nameHit = name && d <= REUSE_NAME_M && (name === normalizeName(loc.lat_name) || name === normalizeName(loc.cyr_name));
        if ((d <= REUSE_LOCATION_M || nameHit) && (!best || d < best.d)) best = { loc, d };
    }
    return best;
};

// Build the import plan.
// rows (OSM order): { kind: 'keep' | 'reuse' | 'new', osm, station?, location?, moveM }
// extras: line stations OSM does not have: { station, index }
export const planOsmImport = (osmStops, lineStops, locations) => {
    const lineIndexByOsm = alignStops(osmStops, lineStops);
    const rows = osmStops.map((osm, k) => {
        const j = lineIndexByOsm[k];
        if (j >= 0) {
            const station = lineStops[j];
            return { kind: 'keep', osm, station, lineIndex: j, moveM: dist(osm, station) };
        }
        const reuse = findReusable(osm, locations);
        if (reuse) return { kind: 'reuse', osm, location: reuse.loc, moveM: reuse.d };
        return { kind: 'new', osm, moveM: 0 };
    });
    const used = new Set(lineIndexByOsm.filter((j) => j >= 0));
    const extras = lineStops.map((station, index) => ({ station, index })).filter(({ index }) => !used.has(index));
    return { rows, extras };
};

// Final stop order: OSM rows, with each kept extra placed after the line station that
// preceded it before the import (or first, if none did).
export const finalOrder = (rows, extras, keepExtra) => {
    const order = rows.map((row) => ({ row }));
    for (const extra of extras) {
        if (!keepExtra(extra)) continue;
        let at = 0;
        for (let k = 0; k < order.length; k++) {
            const idx = order[k].row?.lineIndex ?? order[k].extra?.index;
            if (idx != null && idx < extra.index) at = k + 1;
        }
        order.splice(at, 0, { extra });
    }
    return order;
};

// Accept a relation id, "r123", or an openstreetmap.org/relation/123 link.
export const parseRelationId = (text) => {
    const match = String(text ?? '').trim().match(/(?:relation\/|^r?)(\d{3,})/i);
    return match ? Number(match[1]) : null;
};
