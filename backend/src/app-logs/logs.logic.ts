import { BadRequestException } from '@nestjs/common';
import type { AppLog } from './app-log.entity';

export const LEVELS = ['error', 'warn', 'log'] as const;
export type Level = (typeof LEVELS)[number];

const REPORT_MAX = 200;
const REPORTS_PER_MINUTE = 30;
const MINUTE_MS = 60 * 1000;

// Nest's own start-up messages: dozens of lines on every restart that say nothing about a problem.
const FRAMEWORK_CONTEXTS = [
    'InstanceLoader',
    'NestApplication',
    'NestFactory',
    'RouterExplorer',
    'RoutesResolver',
];

export const isWorthKeeping = (level: Level, context: string) =>
    level !== 'log' || !FRAMEWORK_CONTEXTS.includes(context);

const asText = (value: unknown): string => {
    if (typeof value === 'string') return value;
    if (value instanceof Error) return value.message;
    return JSON.stringify(value) ?? String(value);
};

export const toRow = (
    level: Level,
    message: unknown,
    context = '',
    stack: string | null = null,
    now = Date.now(),
): Omit<AppLog, 'id'> => ({
    created_at: now,
    level,
    context: context.slice(0, 60),
    message: asText(message).slice(0, 1000),
    stack: stack ? stack.slice(0, 8000) : null,
});

export const parseLevel = (value: unknown): Level | null => {
    if (value === undefined || value === '') return null;
    if (!LEVELS.includes(value as Level)) {
        throw new BadRequestException(
            `level must be one of ${LEVELS.join(', ')}`,
        );
    }
    return value as Level;
};

const oneLine = (value: string) =>
    value
        .replace(/[\p{Cc}\u2028\u2029]+/gu, ' ')
        .trim()
        .slice(0, REPORT_MAX);

/** A failure reported by a visitor's device. Anyone can send one, so it is short and on one line. */
export const parseReport = (input: any, userAgent = ''): string => {
    const reason =
        typeof input?.reason === 'string' ? oneLine(input.reason) : '';
    if (!reason) throw new BadRequestException('reason must be a text');
    const app = input.installed === true ? 'installed app' : 'browser';
    const device = oneLine(userAgent) || 'unknown device';
    return `Push reminder not set: ${reason} (${app}, ${device})`;
};

/** Limits all devices together, so a flood cannot push the useful rows out of the log. */
export const createReportLimit = () => {
    let windowStart = 0;
    let count = 0;
    return (now = Date.now()) => {
        if (now - windowStart >= MINUTE_MS) {
            windowStart = now;
            count = 0;
        }
        count += 1;
        return count <= REPORTS_PER_MINUTE;
    };
};
