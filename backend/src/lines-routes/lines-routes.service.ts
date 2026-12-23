import {
    Injectable,
    Inject,
    BadRequestException,
    InternalServerErrorException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Repository } from 'typeorm';
import { LinesRoutes } from './lines-routes.entity';
import { LINES_ROUTES_REPOSITORY } from 'src/utils/constants';
import { LINE_CATEGORIES } from 'src/lines/lines.entity';

// OpenRouteService directions endpoint — returns a GeoJSON LineString snapped to roads.
// api.openrouteservice.org was retired in Nov 2026 (HTTP 410); same API key works here.
const ORS_URL =
    'https://api.heigit.org/openrouteservice/v2/directions/driving-car/geojson';

// https://openrouteservice.org/dev/#/api-docs/v2/directions/{profile}/geojson/post

@Injectable()
export class LinesRoutesService {
    constructor(
        @Inject(LINES_ROUTES_REPOSITORY)
        private linesRoutesRepository: Repository<LinesRoutes>,
        private config: ConfigService,
    ) {}

    async findAll(category?: string) {
        const query = this.linesRoutesRepository
            .createQueryBuilder('ll')
            .innerJoin('ll.lines', 'lines');
        if ((LINE_CATEGORIES as readonly string[]).includes(category)) {
            query.where('lines.category = :category', { category });
        }
        return query
            .select([
                'll.id AS id',
                'ST_AsGeoJSON(ll.route) AS route',
                'lines.id AS line_id',
                'lines.number AS number',
                'lines.lat_name AS lat_name',
                'lines.cyr_name AS cyr_name',
                'lines.hex_color AS hex_color',
                'lines.direction AS direction',
                'lines.category AS category',
                'lines.operator AS operator',
            ])
            .getRawMany()
            .then((rows) =>
                rows.map((r) => ({
                    id: r.id,
                    route: JSON.parse(r.route),
                    line: {
                        id: r.line_id,
                        number: r.number,
                        lat_name: r.lat_name,
                        cyr_name: r.cyr_name,
                        hex_color: r.hex_color,
                        direction: r.direction,
                        category: r.category,
                        operator: r.operator,
                    },
                })),
            );
    }

    async findByLineId(lineId: number) {
        return this.linesRoutesRepository
            .createQueryBuilder('ll')
            .innerJoin('ll.lines', 'lines')
            .where('lines.id = :id', { id: lineId })
            .select([
                'll.id AS id',
                'ST_AsGeoJSON(ll.route) AS route',
                'lines.id AS line_id',
                'lines.number AS number',
                'lines.lat_name AS lat_name',
                'lines.cyr_name AS cyr_name',
                'lines.hex_color AS hex_color',
                'lines.direction AS direction',
                'lines.category AS category',
                'lines.operator AS operator',
            ])
            .getRawMany()
            .then((rows) =>
                rows.map((r) => ({
                    id: r.id,
                    route: JSON.parse(r.route),
                    line: {
                        id: r.line_id,
                        number: r.number,
                        lat_name: r.lat_name,
                        cyr_name: r.cyr_name,
                        hex_color: r.hex_color,
                        direction: r.direction,
                        category: r.category,
                        operator: r.operator,
                    },
                })),
            );
    }

    // Validate a raw [lng, lat][] payload and coerce to finite numbers.
    private validateCoordinates(coordinates: unknown): number[][] {
        if (!Array.isArray(coordinates) || coordinates.length < 2) {
            throw new BadRequestException(
                'Potrebne su najmanje dve koordinate.',
            );
        }
        return coordinates.map((pair) => {
            if (!Array.isArray(pair) || pair.length !== 2) {
                throw new BadRequestException(
                    'Svaka koordinata mora biti [lng, lat].',
                );
            }
            const lng = Number(pair[0]);
            const lat = Number(pair[1]);
            if (
                !Number.isFinite(lng) ||
                !Number.isFinite(lat) ||
                lng < -180 ||
                lng > 180 ||
                lat < -90 ||
                lat > 90
            ) {
                throw new BadRequestException('Nevažeća koordinata.');
            }
            return [lng, lat];
        });
    }

    // WKT built only from validated finite numbers — safe to interpolate.
    private toWkt(coordinates: number[][]): string {
        const points = coordinates
            .map(([lng, lat]) => `${lng} ${lat}`)
            .join(', ');
        return `LINESTRING(${points})`;
    }

    // Proxy OpenRouteService so the API key never reaches the browser.
    async generate(coordinates: number[][]) {
        const coords = this.validateCoordinates(coordinates);
        const apiKey = this.config.get<string>('ORS_API_KEY');
        if (!apiKey) {
            throw new InternalServerErrorException(
                'ORS_API_KEY nije podešen na serveru.',
            );
        }

        let res: Response;
        try {
            res = await fetch(ORS_URL, {
                method: 'POST',
                headers: {
                    Authorization: apiKey,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ coordinates: coords }),
            });
        } catch {
            throw new InternalServerErrorException(
                'Ne mogu da se povežem sa servisom za rute.',
            );
        }

        if (!res.ok) {
            const detail = await res.text().catch(() => '');
            throw new BadRequestException(
                `Greška servisa za rute (${res.status}). ${detail.slice(0, 200)}`,
            );
        }

        const data = await res.json();
        const feature = data?.features?.[0];
        if (!feature?.geometry?.coordinates?.length) {
            throw new BadRequestException('Servis nije vratio rutu.');
        }
        const summary = feature.properties?.summary ?? {};
        return {
            route: feature.geometry, // GeoJSON LineString, [lng, lat]
            distance: summary.distance ?? null, // meters
            duration: summary.duration ?? null, // seconds
        };
    }

    async create(lineId: number, coordinates: number[][]) {
        const wkt = this.toWkt(this.validateCoordinates(coordinates));
        const result = await this.linesRoutesRepository
            .createQueryBuilder()
            .insert()
            .into(LinesRoutes)
            .values({
                route: () => `ST_GeomFromText('${wkt}', 4326)`,
                lines: { id: lineId } as any,
            })
            .execute();
        return { id: result.identifiers?.[0]?.id ?? null, lineId };
    }

    async update(id: number, coordinates: number[][]) {
        const wkt = this.toWkt(this.validateCoordinates(coordinates));
        await this.linesRoutesRepository
            .createQueryBuilder()
            .update(LinesRoutes)
            .set({ route: () => `ST_GeomFromText('${wkt}', 4326)` })
            .where('id = :id', { id })
            .execute();
        return { id };
    }

    async remove(id: number) {
        await this.linesRoutesRepository.delete(id);
        return { id };
    }
}
