import { Inject, Injectable } from '@nestjs/common';
import { MoreThanOrEqual, Repository } from 'typeorm';
import { VISIT_DAYS_REPOSITORY } from 'src/utils/constants';
import { VisitDay } from './visit-day.entity';
import { belgradeDay, fillDays, lastDays, timeChange } from './visits.logic';

@Injectable()
export class VisitsService {
    constructor(
        @Inject(VISIT_DAYS_REPOSITORY)
        private readonly visitDays: Repository<VisitDay>,
    ) {}

    async count(isNew: boolean) {
        const added = isNew ? 1 : 0;
        // One statement, so visits at the same moment are all counted.
        await this.visitDays.query(
            `INSERT INTO visit_days (day, visitors, new_visitors) VALUES (?, 1, ?)
             ON DUPLICATE KEY UPDATE visitors = visitors + 1, new_visitors = new_visitors + ?`,
            [belgradeDay(), added, added],
        );
    }

    async addTime(seconds: unknown, counted: unknown) {
        const change = timeChange(seconds, counted);
        if (!change) return;
        const { added, from, to } = change;
        // Column names come from a fixed list in timeChange, never from the request.
        const move =
            from === to
                ? ''
                : `, ${to} = ${to} + 1` +
                  (from ? `, ${from} = GREATEST(0, ${from} - 1)` : '');
        await this.visitDays.query(
            `INSERT INTO visit_days (day, time_seconds, ${to}) VALUES (?, ?, 1)
             ON DUPLICATE KEY UPDATE time_seconds = time_seconds + ?${move}`,
            [belgradeDay(), added, added],
        );
    }

    async summary(range: number) {
        const days = lastDays(belgradeDay(), range);
        const [rows, total, [first]] = await Promise.all([
            this.visitDays.findBy({ day: MoreThanOrEqual(days[0]) }),
            this.visitDays.sum('new_visitors'),
            this.visitDays.find({ order: { day: 'ASC' }, take: 1 }),
        ]);
        return {
            days: fillDays(days, rows),
            total: Number(total ?? 0),
            since: first?.day ?? null,
        };
    }
}
