import {
    belgradeDay,
    fillDays,
    isBot,
    lastDays,
    parseRange,
} from './visits.logic';

describe('visits', () => {
    it.each([
        ['2026-12-31T22:59:00Z', '2026-12-31'],
        ['2026-12-31T23:00:00Z', '2027-01-01'],
    ])('counts %s on %s in Belgrade', (instant, day) => {
        expect(belgradeDay(new Date(instant))).toBe(day);
    });

    it('lists every day once across a clock change', () => {
        expect(lastDays('2026-03-30', 3)).toEqual([
            '2026-03-28',
            '2026-03-29',
            '2026-03-30',
        ]);
    });

    it('shows days without visits as zero', () => {
        const row = { day: '2026-12-30', visitors: 4, new_visitors: 1 };
        expect(fillDays(['2026-12-29', '2026-12-30'], [row])).toEqual([
            { day: '2026-12-29', visitors: 0, new_visitors: 0 },
            row,
        ]);
    });

    it('accepts only the offered ranges', () => {
        expect(parseRange('7')).toBe(7);
        expect(parseRange('100000')).toBe(30);
        expect(parseRange(undefined)).toBe(30);
    });

    it('does not count bots', () => {
        expect(isBot('Mozilla/5.0 (compatible; Googlebot/2.1)')).toBe(true);
        expect(isBot(undefined)).toBe(true);
        expect(isBot('Mozilla/5.0 (iPhone; CPU iPhone OS 18_2)')).toBe(false);
    });
});
