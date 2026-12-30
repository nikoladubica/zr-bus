import { ConsoleLogger, Injectable } from '@nestjs/common';
import { isWorthKeeping, Level, toRow } from './logs.logic';
import { LogsService } from './logs.service';

/** Prints like Nest's own logger and also keeps the rows for the admin. */
@Injectable()
export class AppLogger extends ConsoleLogger {
    constructor(private readonly logs: LogsService) {
        super();
    }

    log(message: any, ...rest: any[]) {
        super.log(message, ...rest);
        this.keep('log', message, rest);
    }

    warn(message: any, ...rest: any[]) {
        super.warn(message, ...rest);
        this.keep('warn', message, rest);
    }

    error(message: any, ...rest: any[]) {
        super.error(message, ...rest);
        this.keep('error', message, rest);
    }

    fatal(message: any, ...rest: any[]) {
        super.fatal(message, ...rest);
        this.keep('error', message, rest);
    }

    // Nest passes the context last, and for errors the stack before it.
    private keep(level: Level, message: unknown, rest: unknown[]) {
        const last = rest[rest.length - 1];
        const context = typeof last === 'string' ? last : '';
        if (!isWorthKeeping(level, context)) return;
        const stack =
            rest.length > 1 && typeof rest[0] === 'string' ? rest[0] : null;
        this.logs.add(toRow(level, message, context, stack));
    }
}
