import {
    BadRequestException,
    Injectable,
    NotFoundException,
    ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

// OpenStreetMap data is © OpenStreetMap contributors, ODbL 1.0.
const OSM_API = 'https://api.openstreetmap.org/api/0.6';
const OVERPASS_URLS = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
    'https://overpass.private.coffee/api/interpreter',
];
const USER_AGENT = 'zr-bus-admin/1.0 (route import)';
const TIMEOUT_MS = 30_000;
const LIST_CACHE_MS = 10 * 60_000;
// Around Zrenjanin and nearby villages; override with OSM_BBOX="south,west,north,east".
const DEFAULT_BBOX = [45.25, 20.25, 45.5, 20.6];
// A platform this close to the preceding stop position belongs to the same station.
const SAME_STATION_M = 60;

type OsmTags = Record<string, string>;
type OsmNode = {
    type: 'node';
    id: number;
    lat: number;
    lon: number;
    tags?: OsmTags;
};
type OsmWay = { type: 'way'; id: number; nodes: number[]; tags?: OsmTags };
type OsmMember = {
    type: 'node' | 'way' | 'relation';
    ref: number;
    role: string;
};
type OsmRelation = {
    type: 'relation';
    id: number;
    members: OsmMember[];
    tags?: OsmTags;
};
type OsmElement = OsmNode | OsmWay | OsmRelation;

export type OsmRelationSummary = {
    id: number;
    ref: string | null;
    name: string | null;
    from: string | null;
    to: string | null;
    operator: string | null;
};

export type OsmStop = {
    osmId: number;
    name: string | null;
    latName: string | null;
    lat: number;
    lng: number;
};

const CYR_TO_LAT: Record<string, string> = {
    А: 'A',
    Б: 'B',
    В: 'V',
    Г: 'G',
    Д: 'D',
    Ђ: 'Đ',
    Е: 'E',
    Ж: 'Ž',
    З: 'Z',
    И: 'I',
    Ј: 'J',
    К: 'K',
    Л: 'L',
    Љ: 'Lj',
    М: 'M',
    Н: 'N',
    Њ: 'Nj',
    О: 'O',
    П: 'P',
    Р: 'R',
    С: 'S',
    Т: 'T',
    Ћ: 'Ć',
    У: 'U',
    Ф: 'F',
    Х: 'H',
    Ц: 'C',
    Ч: 'Č',
    Џ: 'Dž',
    Ш: 'Š',
};

// Serbian Cyrillic → Latin. Letters outside the table pass through unchanged.
export const toLatin = (text: string): string =>
    [...text]
        .map((ch) => {
            const upper = CYR_TO_LAT[ch];
            if (upper) return upper;
            const lower = CYR_TO_LAT[ch.toUpperCase()];
            return lower ? lower.toLowerCase() : ch;
        })
        .join('');

const distanceM = (
    a: { lat: number; lon: number },
    b: { lat: number; lon: number },
) => {
    const toRad = (d: number) => (d * Math.PI) / 180;
    const dLat = toRad(b.lat - a.lat);
    const dLon = toRad(b.lon - a.lon);
    const h =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(a.lat)) *
            Math.cos(toRad(b.lat)) *
            Math.sin(dLon / 2) ** 2;
    return 2 * 6371000 * Math.asin(Math.sqrt(h));
};

@Injectable()
export class OsmService {
    private listCache: { at: number; data: OsmRelationSummary[] } | null = null;

    constructor(private config: ConfigService) {}

    private bbox(): number[] {
        const raw = this.config.get<string>('OSM_BBOX');
        const parts = raw?.split(',').map(Number);
        return parts?.length === 4 && parts.every(Number.isFinite)
            ? parts
            : DEFAULT_BBOX;
    }

    private async fetchJson(url: string, init?: RequestInit): Promise<any> {
        const res = await fetch(url, {
            ...init,
            headers: { 'User-Agent': USER_AGENT, ...(init?.headers ?? {}) },
            signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        if (res.status === 404 || res.status === 410) {
            throw new NotFoundException(
                'Relacija ne postoji na OpenStreetMap-u.',
            );
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
    }

    // Bus route relations inside the configured area (Overpass, with fallbacks).
    async listRelations(): Promise<OsmRelationSummary[]> {
        if (this.listCache && Date.now() - this.listCache.at < LIST_CACHE_MS) {
            return this.listCache.data;
        }
        const [s, w, n, e] = this.bbox();
        const query = `[out:json][timeout:25];relation["type"="route"]["route"~"^(bus|trolleybus|share_taxi)$"](${s},${w},${n},${e});out tags;`;
        let lastError: unknown = null;
        for (const url of OVERPASS_URLS) {
            try {
                const data = await this.fetchJson(url, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/x-www-form-urlencoded',
                    },
                    body: new URLSearchParams({ data: query }).toString(),
                });
                const list: OsmRelationSummary[] = (data.elements ?? [])
                    .filter((el: OsmElement) => el.type === 'relation')
                    .map((el: OsmRelation) => ({
                        id: el.id,
                        ref: el.tags?.ref ?? null,
                        name: el.tags?.name ?? null,
                        from: el.tags?.from ?? null,
                        to: el.tags?.to ?? null,
                        operator: el.tags?.operator ?? null,
                    }))
                    .sort(
                        (a: OsmRelationSummary, b: OsmRelationSummary) =>
                            String(a.ref ?? '').localeCompare(
                                String(b.ref ?? ''),
                                'sr',
                                { numeric: true },
                            ) ||
                            String(a.name ?? '').localeCompare(
                                String(b.name ?? ''),
                                'sr',
                            ),
                    );
                this.listCache = { at: Date.now(), data: list };
                return list;
            } catch (err) {
                lastError = err;
            }
        }
        throw new ServiceUnavailableException(
            `OSM pretraga trenutno nije dostupna (${String((lastError as Error)?.message ?? lastError)}). Unesi ID relacije ručno.`,
        );
    }

    // One route relation: its stops in order and its path chained from the member ways.
    async getRelation(id: number) {
        if (!Number.isInteger(id) || id <= 0) {
            throw new BadRequestException('Nevažeći ID relacije.');
        }
        let data: { elements?: OsmElement[] };
        try {
            data = await this.fetchJson(`${OSM_API}/relation/${id}/full.json`);
        } catch (err) {
            if (err instanceof NotFoundException) throw err;
            throw new ServiceUnavailableException(
                `OpenStreetMap API nije dostupan (${(err as Error).message}).`,
            );
        }
        const elements = data.elements ?? [];
        const nodes = new Map<number, OsmNode>();
        const ways = new Map<number, OsmWay>();
        let relation: OsmRelation | undefined;
        for (const el of elements) {
            if (el.type === 'node') nodes.set(el.id, el);
            else if (el.type === 'way') ways.set(el.id, el);
            else if (el.type === 'relation' && el.id === id) relation = el;
        }
        if (!relation)
            throw new NotFoundException(
                'Relacija ne postoji na OpenStreetMap-u.',
            );
        const tags = relation.tags ?? {};
        if (tags.type !== 'route') {
            throw new BadRequestException('Relacija nije ruta (type=route).');
        }

        const stops = this.collectStops(relation, nodes, ways);
        const wayList = relation.members
            .filter(
                (m) =>
                    m.type === 'way' &&
                    !m.role.startsWith('platform') &&
                    ways.has(m.ref),
            )
            .map((m) => ways.get(m.ref) as OsmWay);
        const { nodeIds, gaps } = this.chainWays(wayList);
        const route = nodeIds
            .map((nid) => nodes.get(nid))
            .filter((nd): nd is OsmNode => !!nd)
            .map((nd) => [nd.lon, nd.lat]);

        return {
            id,
            ref: tags.ref ?? null,
            name: tags.name ?? null,
            from: tags.from ?? null,
            to: tags.to ?? null,
            operator: tags.operator ?? null,
            stops,
            route,
            gaps,
            siblings: await this.siblings(id),
            attribution: '© OpenStreetMap contributors (ODbL)',
        };
    }

    // Other directions of the same line: members of the route_master that holds this route.
    // Best effort - an empty list if OSM has no route_master or the lookup fails.
    private async siblings(id: number): Promise<OsmRelationSummary[]> {
        try {
            const parents = await this.fetchJson(
                `${OSM_API}/relation/${id}/relations.json`,
            );
            const ids = new Set<number>();
            for (const el of (parents.elements ?? []) as OsmElement[]) {
                if (el.type !== 'relation' || el.tags?.type !== 'route_master')
                    continue;
                for (const m of el.members)
                    if (m.type === 'relation' && m.ref !== id) ids.add(m.ref);
            }
            const list: OsmRelationSummary[] = [];
            for (const sid of [...ids].slice(0, 6)) {
                const data = await this.fetchJson(
                    `${OSM_API}/relation/${sid}.json`,
                );
                const rel = (data.elements ?? []).find(
                    (el: OsmElement) => el.type === 'relation',
                ) as OsmRelation | undefined;
                if (!rel) continue;
                list.push({
                    id: rel.id,
                    ref: rel.tags?.ref ?? null,
                    name: rel.tags?.name ?? null,
                    from: rel.tags?.from ?? null,
                    to: rel.tags?.to ?? null,
                    operator: rel.tags?.operator ?? null,
                });
            }
            return list;
        } catch {
            return [];
        }
    }

    // PTv2 lists a station as a stop position (on the road) and/or a platform (where people
    // wait), usually one after the other. Merge each pair; prefer the platform's position.
    private collectStops(
        relation: OsmRelation,
        nodes: Map<number, OsmNode>,
        ways: Map<number, OsmWay>,
    ): OsmStop[] {
        type Station = { stop?: OsmNode; platform?: OsmNode };
        const stations: Station[] = [];
        const pointOf = (m: OsmMember): OsmNode | undefined => {
            if (m.type === 'node') return nodes.get(m.ref);
            if (m.type !== 'way') return undefined;
            const way = ways.get(m.ref);
            const pts =
                way?.nodes
                    .map((nid) => nodes.get(nid))
                    .filter((nd): nd is OsmNode => !!nd) ?? [];
            if (!pts.length) return undefined;
            const lat = pts.reduce((t, p) => t + p.lat, 0) / pts.length;
            const lon = pts.reduce((t, p) => t + p.lon, 0) / pts.length;
            return { type: 'node', id: way!.id, lat, lon, tags: way!.tags };
        };
        for (const member of relation.members) {
            const isStop = member.role.startsWith('stop');
            const isPlatform = member.role.startsWith('platform');
            if (!isStop && !isPlatform) continue;
            const point = pointOf(member);
            if (!point) continue;
            const last = stations[stations.length - 1];
            const slot = isStop ? 'stop' : 'platform';
            const other = isStop ? last?.platform : last?.stop;
            const sameName =
                other?.tags?.name && other.tags.name === point.tags?.name;
            if (
                last &&
                !last[slot] &&
                other &&
                (sameName || distanceM(other, point) <= SAME_STATION_M)
            ) {
                last[slot] = point;
            } else {
                stations.push({ [slot]: point });
            }
        }
        return stations.map((st) => {
            const main = (st.platform ?? st.stop) as OsmNode;
            const name = st.platform?.tags?.name ?? st.stop?.tags?.name ?? null;
            const latName =
                st.platform?.tags?.['name:sr-Latn'] ??
                st.stop?.tags?.['name:sr-Latn'] ??
                (name ? toLatin(name) : null);
            return {
                osmId: main.id,
                name,
                latName,
                lat: main.lat,
                lng: main.lon,
            };
        });
    }

    // Join member ways end to end into one node sequence. Roundabouts (closed ways) are
    // entered at the current node and followed in their drawn (driving) direction to the
    // node where the next way leaves.
    private chainWays(wayList: OsmWay[]): { nodeIds: number[]; gaps: number } {
        const out: number[] = [];
        let gaps = 0;
        const append = (seq: number[]) => {
            for (const nid of seq)
                if (out[out.length - 1] !== nid) out.push(nid);
        };
        const touches = (way: OsmWay | undefined, nid: number) =>
            !!way && way.nodes.includes(nid);

        wayList.forEach((way, i) => {
            const ns = way.nodes;
            const next = wayList[i + 1];
            const closed = ns.length > 2 && ns[0] === ns[ns.length - 1];
            const end = out[out.length - 1];

            if (end === undefined) {
                if (closed) {
                    append(ns);
                } else if (
                    next &&
                    (ns[0] === next.nodes[0] ||
                        ns[0] === next.nodes[next.nodes.length - 1])
                ) {
                    append([...ns].reverse());
                } else {
                    append(ns);
                }
                return;
            }

            if (closed && ns.includes(end)) {
                const ring = ns.slice(0, -1);
                const start = ring.indexOf(end);
                const seq: number[] = [];
                for (let k = 0; k <= ring.length; k++) {
                    const nid = ring[(start + k) % ring.length];
                    seq.push(nid);
                    if (k > 0 && touches(next, nid)) break;
                }
                append(seq);
                return;
            }
            if (ns[0] === end) return append(ns);
            if (ns[ns.length - 1] === end) return append([...ns].reverse());
            const at = ns.indexOf(end);
            if (at >= 0) {
                const forward = ns.slice(at);
                const backward = ns.slice(0, at + 1).reverse();
                const forwardEnd = forward[forward.length - 1];
                return append(
                    next && touches(next, forwardEnd)
                        ? forward
                        : touches(next, backward[backward.length - 1])
                          ? backward
                          : forward,
                );
            }
            gaps++;
            const reversed =
                next &&
                touches(next, ns[0]) &&
                !touches(next, ns[ns.length - 1]);
            append(reversed ? [...ns].reverse() : ns);
        });
        return { nodeIds: out, gaps };
    }
}
