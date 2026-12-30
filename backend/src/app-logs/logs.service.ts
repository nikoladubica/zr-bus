import {
    Inject,
    Injectable,
    OnApplicationBootstrap,
    OnModuleDestroy,
} from '@nestjs/common';
import { LessThan, LessThanOrEqual, Repository } from 'typeorm';
import { APP_LOGS_REPOSITORY } from 'src/utils/constants';
import { AppLog } from './app-log.entity';
import type { Level } from './logs.logic';

const FLUSH_MS = 2000;
const CLEAN_MS = 60 * 60 * 1000;
const MAX_WAITING = 100;
const MAX_ROWS = 5000;
const MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;
const PAGE = 200;

@Injectable()
export class LogsService implements OnApplicationBootstrap, OnModuleDestroy {
    private waiting: Omit<AppLog, 'id'>[] = [];
    private timers: NodeJS.Timeout[] = [];
    private lastError: string | null = null;

    constructor(
        @Inject(APP_LOGS_REPOSITORY)
        private readonly logs: Repository<AppLog>,
    ) {}

    onApplicationBootstrap() {
        this.timers = [
            setInterval(() => this.flush(), FLUSH_MS),
            setInterval(() => this.clean(), CLEAN_MS),
        ];
        void this.clean();
    }

    onModuleDestroy() {
        this.timers.forEach((timer) => clearInterval(timer));
    }

    add(row: Omit<AppLog, 'id'>) {
        if (this.waiting.length < MAX_WAITING) this.waiting.push(row);
    }

    find(level: Level | null) {
        return this.logs.find({
            where: level ? { level } : {},
            order: { id: 'DESC' },
            take: PAGE,
        });
    }

    private async flush() {
        if (!this.waiting.length) return;
        const rows = this.waiting;
        this.waiting = [];
        await this.attempt(() => this.logs.insert(rows));
    }

    private async clean() {
        await this.attempt(async () => {
            await this.logs.delete({
                created_at: LessThan(Date.now() - MAX_AGE_MS),
            });
            const [newest] = await this.logs.find({
                order: { id: 'DESC' },
                take: 1,
            });
            if (newest) {
                await this.logs.delete({
                    id: LessThanOrEqual(newest.id - MAX_ROWS),
                });
            }
        });
    }

    // Straight to the console: logging this through Nest would add another row that cannot be saved.
    private async attempt(action: () => Promise<unknown>) {
        try {
            await action();
            this.lastError = null;
        } catch (error) {
            if (error.message !== this.lastError) {
                console.error(`Saving logs failed: ${error.message}`);
            }
            this.lastError = error.message;
        }
    }
}
