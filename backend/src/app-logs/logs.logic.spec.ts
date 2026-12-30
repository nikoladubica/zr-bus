import {
    createReportLimit,
    isWorthKeeping,
    parseLevel,
    parseReport,
    toRow,
} from './logs.logic';

describe('logs', () => {
    it('drops framework start-up messages but keeps their errors', () => {
        expect(isWorthKeeping('log', 'RouterExplorer')).toBe(false);
        expect(isWorthKeeping('error', 'RouterExplorer')).toBe(true);
        expect(isWorthKeeping('log', 'PushService')).toBe(true);
    });

    it('fits any message into the table', () => {
        expect(toRow('error', new Error('boom')).message).toBe('boom');
        expect(toRow('log', undefined).message).toBe('undefined');
        expect(toRow('log', 'x'.repeat(5000)).message).toHaveLength(1000);
    });

    it('refuses unknown levels', () => {
        expect(parseLevel('')).toBeNull();
        expect(parseLevel('warn')).toBe('warn');
        expect(() => parseLevel('debug')).toThrow();
    });

    it('puts a device report on one short line', () => {
        const reason = `HTTP 503\nfake line ${'x'.repeat(500)}`;
        const report = parseReport({ reason }, 'iPhone');
        expect(report).not.toContain('\n');
        expect(report.length).toBeLessThan(300);
        expect(report).toContain('(browser, iPhone)');
    });

    it('refuses a report without a reason', () => {
        expect(() => parseReport({ reason: ' ' })).toThrow();
        expect(() => parseReport(undefined)).toThrow();
    });

    it('limits reports per minute', () => {
        const allow = createReportLimit();
        const results = Array.from({ length: 31 }, () => allow(100_000));
        expect(results.filter(Boolean)).toHaveLength(30);
        expect(allow(160_000)).toBe(true);
    });
});
