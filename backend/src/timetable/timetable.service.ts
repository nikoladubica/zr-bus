import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { Repository } from 'typeorm';
import { LinesLocations } from 'src/lines-locations/lines-locations.entity';
import { LINES_LOCATIONS_REPOSITORY } from 'src/utils/constants';

export type TimetableDay = 'workday' | 'saturday' | 'sunday';

const DAY_TYPES: Record<TimetableDay, string[]> = {
    workday: ['workday', 'everyday'],
    saturday: ['saturday', 'weekend', 'everyday'],
    sunday: ['sunday', 'weekend', 'everyday'],
};

const CACHE_TTL_MS = 10 * 60 * 1000;

type StopEntry = [number, number[]];

export interface Timetable {
    day: TimetableDay;
    generatedAt: string;
    departures: number;
    lines: Record<string, StopEntry[]>;
}

@Injectable()
export class TimetableService {
    private cache = new Map<
        TimetableDay,
        { expires: number; data: Timetable }
    >();

    constructor(
        @Inject(LINES_LOCATIONS_REPOSITORY)
        private linesLocationsRepository: Repository<LinesLocations>,
    ) {}

    async getTimetable(day: string = 'workday'): Promise<Timetable> {
        if (!(day in DAY_TYPES)) {
            throw new BadRequestException(
                'day must be one of: workday, saturday, sunday',
            );
        }
        const key = day as TimetableDay;

        const cached = this.cache.get(key);
        if (cached && cached.expires > Date.now()) {
            return cached.data;
        }

        const data = await this.build(key);
        this.cache.set(key, { expires: Date.now() + CACHE_TTL_MS, data });
        return data;
    }

    private async build(day: TimetableDay): Promise<Timetable> {
        const rows = await this.linesLocationsRepository
            .createQueryBuilder('ll')
            .innerJoin('ll.lines', 'lines')
            .leftJoin(
                'lines_locations_departures',
                'd',
                'd.lines_locations_id = ll.id AND d.day_type IN (:...dayTypes)',
                { dayTypes: DAY_TYPES[day] },
            )
            .where('lines.category = :category', { category: 'city' })
            .select([
                'll.id AS ll_id',
                'll.stop_number AS stop_number',
                'lines.id AS line_id',
                'll.location_id AS location_id',
                'TIME_TO_SEC(d.departure) DIV 60 AS minutes',
            ])
            .orderBy('lines.id', 'ASC')
            .addOrderBy('ll.stop_number', 'ASC')
            .addOrderBy('ll.id', 'ASC')
            .getRawMany();

        const lines: Record<string, StopEntry[]> = {};
        const stops = new Map<number, StopEntry>();
        let departures = 0;

        for (const r of rows) {
            const llId = Number(r.ll_id);
            let stop = stops.get(llId);
            if (!stop) {
                stop = [Number(r.location_id), []];
                stops.set(llId, stop);
                (lines[r.line_id] ??= []).push(stop);
            }
            if (r.minutes !== null && r.minutes !== undefined) {
                stop[1].push(Number(r.minutes));
                departures++;
            }
        }

        for (const stop of stops.values()) {
            stop[1] = [...new Set(stop[1])].sort((a, b) => a - b);
        }

        return {
            day,
            generatedAt: new Date().toISOString(),
            departures,
            lines,
        };
    }
}
