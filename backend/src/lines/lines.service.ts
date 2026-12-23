import { Injectable, Inject } from '@nestjs/common';
import { Repository } from 'typeorm';
import { LINE_CATEGORIES, LineCategory, Lines } from './lines.entity';
import { LinesRoutes } from 'src/lines-routes/lines-routes.entity';
import { LINES_REPOSITORY, LINES_ROUTES_REPOSITORY } from 'src/utils/constants';
import { CreateLineDto } from './dto/create-line.dto';
import { UpdateLineDto } from './dto/update-line.dto';

@Injectable()
export class LinesService {
    constructor(
        @Inject(LINES_REPOSITORY)
        private linesRepository: Repository<Lines>,
        @Inject(LINES_ROUTES_REPOSITORY)
        private linesRoutesRepository: Repository<LinesRoutes>,
    ) {}

    async findAll(category?: string): Promise<Lines[]> {
        if ((LINE_CATEGORIES as readonly string[]).includes(category)) {
            return this.linesRepository.find({
                where: { category: category as LineCategory },
            });
        }
        return this.linesRepository.find();
    }

    async findIntercity(from: string, to: string): Promise<Lines[]> {
        const toTitle = (slug: string) =>
            slug.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
        const fromCity = toTitle(from);
        const toCity = toTitle(to);

        const lines = await this.linesRepository.find({
            where: { category: 'intercity' },
            relations: { linesLocations: { locations: true } },
            order: { direction: 'ASC' },
        });

        const filtered = lines.filter((line) => {
            const cities = new Set(
                line.linesLocations.map((ll) => ll.locations?.city).filter(Boolean),
            );
            return cities.has(fromCity) && cities.has(toCity);
        });

        return this.attachRoutes(filtered);
    }

    // Attach each line's route geometry (GeoJSON LineString) so the public map can draw it.
    private async attachRoutes(lines: Lines[]): Promise<Lines[]> {
        const ids = lines.map((l) => l.id);
        if (ids.length === 0) return lines;

        const rows = await this.linesRoutesRepository
            .createQueryBuilder('lr')
            .innerJoin('lr.lines', 'line')
            .select(['ST_AsGeoJSON(lr.route) AS route', 'line.id AS line_id'])
            .where('line.id IN (:...ids)', { ids })
            .getRawMany();

        const routeByLine = new Map<number, unknown>();
        for (const row of rows) {
            if (!routeByLine.has(row.line_id)) {
                routeByLine.set(row.line_id, JSON.parse(row.route));
            }
        }

        return lines.map((line) => ({
            ...line,
            route: routeByLine.get(line.id) ?? null,
        })) as Lines[];
    }

    async create(dto: CreateLineDto): Promise<Lines> {
        const line = this.linesRepository.create(dto);
        return this.linesRepository.save(line);
    }

    async update(id: number, dto: UpdateLineDto): Promise<Lines> {
        await this.linesRepository.update(id, dto);
        return this.linesRepository.findOneBy({ id });
    }

    async remove(id: number): Promise<void> {
        await this.linesRepository.delete(id);
    }
}
