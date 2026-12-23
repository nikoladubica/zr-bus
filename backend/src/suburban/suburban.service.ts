import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { DATA_SOURCE } from 'src/utils/constants';
import { planVillages, StopRow, VillagePlan } from './suburban.logic';

const CACHE_TTL_MS = 10 * 60 * 1000;

export type BoardDeparture = {
    time: string;
    day_type: string;
    period: string;
    note: string | null;
    operator: string | null;
};

type Network = {
    villages: VillagePlan[];
    routes: Map<number, unknown>;
    departures: Map<number, BoardDeparture[]>;
};

@Injectable()
export class SuburbanService {
    private cache: { expires: number; data: Promise<Network> } | null = null;

    constructor(@Inject(DATA_SOURCE) private dataSource: DataSource) {}

    async listVillages() {
        const { villages, departures } = await this.network();
        return villages.map((v) => ({
            slug: v.slug,
            name: v.name,
            hasOwnLine: v.lines.some((l) => l.own),
            // workday trips of the village's own suburban lines, both directions
            workdayTrips: v.lines
                .filter((l) => l.own && l.boardStop)
                .reduce(
                    (n, l) =>
                        n +
                        (departures.get(l.boardStop.id) ?? []).filter(
                            (d) => d.day_type === 'workday',
                        ).length,
                    0,
                ),
            lines: v.lines.map((l) => ({
                id: l.id,
                number: l.number,
                category: l.category,
                direction: l.direction,
                lat_name: l.lat_name,
                cyr_name: l.cyr_name,
                hex_color: l.hex_color,
                own: l.own,
            })),
        }));
    }

    async getVillage(slug: string) {
        const { villages, routes, departures } = await this.network();
        const village = villages.find((v) => v.slug === slug);
        if (!village) throw new NotFoundException('Mesto nije pronađeno.');
        return {
            slug: village.slug,
            name: village.name,
            lines: village.lines.map(({ boardStop, ...line }) => ({
                ...line,
                route: routes.get(line.id) ?? null,
                board: boardStop
                    ? {
                          stop_number: boardStop.stop_number,
                          location: boardStop.location,
                          departures: departures.get(boardStop.id) ?? [],
                      }
                    : null,
            })),
        };
    }

    private network(): Promise<Network> {
        if (this.cache && this.cache.expires > Date.now())
            return this.cache.data;
        const data = this.build();
        this.cache = { expires: Date.now() + CACHE_TTL_MS, data };
        data.catch(() => {
            this.cache = null;
        });
        return data;
    }

    private async build(): Promise<Network> {
        const rows: StopRow[] = await this.dataSource
            .createQueryBuilder()
            .from('lines_locations', 'll')
            .innerJoin('lines', 'ln', 'ln.id = ll.line_id')
            .innerJoin('locations', 'loc', 'loc.id = ll.location_id')
            .where('ln.category IN (:...categories)', {
                categories: ['city', 'suburban'],
            })
            .select([
                'll.id AS ll_id',
                'll.stop_number AS stop_number',
                'll.line_id AS line_id',
                'loc.id AS location_id',
                'loc.lat_name AS loc_lat_name',
                'loc.cyr_name AS loc_cyr_name',
                'loc.city AS city',
                'loc.lat AS lat',
                'loc.lng AS lng',
                'ln.number AS number',
                'ln.lat_name AS line_lat_name',
                'ln.cyr_name AS line_cyr_name',
                'ln.hex_color AS hex_color',
                'ln.direction AS direction',
                'ln.category AS category',
                'ln.operator AS operator',
            ])
            .getRawMany()
            .then((raw) =>
                raw.map((r) => ({
                    ...r,
                    ll_id: Number(r.ll_id),
                    stop_number: Number(r.stop_number),
                    line_id: Number(r.line_id),
                    location_id: Number(r.location_id),
                })),
            );

        const counts = new Map<number, number>();
        if (rows.length > 0) {
            const raw = await this.dataSource
                .createQueryBuilder()
                .from('lines_locations_departures', 'd')
                .where('d.lines_locations_id IN (:...ids)', {
                    ids: rows.map((r) => r.ll_id),
                })
                .select(['d.lines_locations_id AS ll_id', 'COUNT(*) AS n'])
                .groupBy('d.lines_locations_id')
                .getRawMany();
            for (const r of raw) counts.set(Number(r.ll_id), Number(r.n));
        }

        const villages = planVillages(rows, (id) => (counts.get(id) ?? 0) > 0);

        const lineIds = [
            ...new Set(villages.flatMap((v) => v.lines.map((l) => l.id))),
        ];
        const boardIds = [
            ...new Set(
                villages.flatMap((v) =>
                    v.lines
                        .map((l) => l.boardStop?.id)
                        .filter((id) => id != null),
                ),
            ),
        ];

        const routes = new Map<number, unknown>();
        if (lineIds.length > 0) {
            const raw = await this.dataSource
                .createQueryBuilder()
                .from('lines_routes', 'lr')
                .where('lr.line_id IN (:...ids)', { ids: lineIds })
                .select([
                    'lr.line_id AS line_id',
                    'ST_AsGeoJSON(lr.route) AS route',
                ])
                .getRawMany();
            for (const r of raw)
                routes.set(Number(r.line_id), JSON.parse(r.route));
        }

        const departures = new Map<number, BoardDeparture[]>();
        if (boardIds.length > 0) {
            const raw = await this.dataSource
                .createQueryBuilder()
                .from('lines_locations_departures', 'd')
                .where('d.lines_locations_id IN (:...ids)', { ids: boardIds })
                .select([
                    'd.lines_locations_id AS ll_id',
                    'LEFT(d.departure, 5) AS time',
                    'd.day_type AS day_type',
                    'd.period AS period',
                    'd.note AS note',
                    'd.operator AS operator',
                ])
                .orderBy('d.departure', 'ASC')
                .getRawMany();
            for (const r of raw) {
                const id = Number(r.ll_id);
                if (!departures.has(id)) departures.set(id, []);
                departures.get(id).push({
                    time: r.time,
                    day_type: r.day_type,
                    period: r.period,
                    note: r.note,
                    operator: r.operator,
                });
            }
        }

        return { villages, routes, departures };
    }
}
