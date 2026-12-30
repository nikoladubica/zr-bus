import type { VisitDay } from './visit-day.entity';

const DAY_MS = 24 * 60 * 60 * 1000;
const RANGES = [7, 30, 90];
const DEFAULT_RANGE = 30;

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
        (day) => byDay.get(day) ?? { day, visitors: 0, new_visitors: 0 },
    );
};

export const isBot = (userAgent = '') =>
    !userAgent ||
    /bot|crawl|spider|slurp|headless|lighthouse|facebookexternalhit/i.test(
        userAgent,
    );
