import type { VisitDay } from './visit-day.entity';

const DAY_MS = 24 * 60 * 60 * 1000;
const RANGES = [7, 30, 90];
const DEFAULT_RANGE = 30;
/** One tab left open must not distort the average. */
const MAX_VISIT_SECONDS = 30 * 60;

const dayFormat = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Belgrade',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
});

export const belgradeDay = (date = new Date()) => {
    const parts = dayFormat.formatToParts(date);
    const read = (type: string) => parts.find((p) => p.type === type).value;
    return `${read('year')}-${read('month')}-${read('day')}`;
};

export const parseRange = (value: unknown) => {
    const days = Number(value);
    return RANGES.includes(days) ? days : DEFAULT_RANGE;
};

/** The last `count` days up to `today`, oldest first. Counted in UTC, so clock changes skip no day. */
export const lastDays = (today: string, count: number) => {
    const end = Date.parse(`${today}T00:00:00Z`);
    return Array.from({ length: count }, (_, i) =>
        new Date(end - (count - 1 - i) * DAY_MS).toISOString().slice(0, 10),
    );
};

export const fillDays = (days: string[], rows: VisitDay[]): VisitDay[] => {
    const byDay = new Map(rows.map((row) => [row.day, row]));
    return days.map(
        (day) =>
            byDay.get(day) ?? {
                day,
                visitors: 0,
                new_visitors: 0,
                time_seconds: 0,
                visits_under_30s: 0,
                visits_under_2m: 0,
                visits_under_10m: 0,
                visits_longer: 0,
            },
    );
};

const visitSeconds = (value: unknown) =>
    typeof value === 'number' && value > 0
        ? Math.min(Math.round(value), MAX_VISIT_SECONDS)
        : 0;

const groupOf = (seconds: number) => {
    if (seconds < 30) return 'visits_under_30s';
    if (seconds < 2 * 60) return 'visits_under_2m';
    if (seconds < 10 * 60) return 'visits_under_10m';
    return 'visits_longer';
};

/**
 * What a report changes in the day's totals, or null when it adds no time.
 * A visitor who comes back reports the same visit again: `counted` is the part reported before,
 * so only the rest is added and the visit moves from its old group (`from`) to the new one (`to`).
 */
export const timeChange = (seconds: unknown, counted: unknown) => {
    const total = visitSeconds(seconds);
    const before = visitSeconds(counted);
    if (total <= before) return null;
    return {
        added: total - before,
        from: before ? groupOf(before) : null,
        to: groupOf(total),
    };
};

export const isBot = (userAgent = '') =>
    !userAgent ||
    /bot|crawl|spider|slurp|headless|lighthouse|facebookexternalhit/i.test(
        userAgent,
    );
