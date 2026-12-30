import {
    belgradeDay,
    fillDays,
    isBot,
    lastDays,
    parseRange,
    timeChange,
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
        const empty = {
            day: '2026-12-29',
            visitors: 0,
            new_visitors: 0,
            time_seconds: 0,
            visits_under_30s: 0,
            visits_under_2m: 0,
            visits_under_10m: 0,
            visits_longer: 0,
        };
        const row = {
            ...empty,
            day: '2026-12-30',
            visitors: 4,
            new_visitors: 1,
        };
        expect(fillDays(['2026-12-29', '2026-12-30'], [row])).toEqual([
            empty,
            row,
        ]);
    });

    it.each([
        [29, 'visits_under_30s'],
        [30, 'visits_under_2m'],
        [119, 'visits_under_2m'],
        [120, 'visits_under_10m'],
        [599, 'visits_under_10m'],
        [600, 'visits_longer'],
    ])('puts a visit of %i s in %s', (seconds, to) => {
        expect(timeChange(seconds, 0)).toEqual({
            added: seconds,
            from: null,
            to,
        });
    });

    it('adds only the new part of a visit that goes on', () => {
        expect(timeChange(95, 20)).toEqual({
            added: 75,
            from: 'visits_under_30s',
            to: 'visits_under_2m',
        });
        expect(timeChange(25, 20)).toEqual({
            added: 5,
            from: 'visits_under_30s',
            to: 'visits_under_30s',
        });
    });

    it('caps a visit at 30 minutes', () => {
        expect(timeChange(1e9, 0).added).toBe(1800);
        expect(timeChange(1e9, 1800)).toBeNull();
    });

    it.each([[0], [-5], [NaN], ['95'], [undefined], [null]])(
        'ignores %p as a time',
        (seconds) => {
            expect(timeChange(seconds, 0)).toBeNull();
        },
    );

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
