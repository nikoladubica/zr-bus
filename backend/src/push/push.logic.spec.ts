import { parseCancel, parseReminder } from './push.logic';

const NOW = 1_800_000_000_000;
const MINUTE = 60_000;

const valid = () => ({
    subscription: {
        endpoint: 'https://fcm.googleapis.com/fcm/send/abc',
        keys: { p256dh: 'key', auth: 'auth' },
    },
    tag: 'zrbus_4_me_600',
    title: 'Krenite za 10 min',
    body: 'Autobus 4 polazi u 10:05',
    url: '/planer?to=stop:12',
    highAlert: true,
    fireAt: NOW + 5 * MINUTE,
    expiresAt: NOW + 15 * MINUTE,
});

const withEndpoint = (endpoint: string) => ({
    ...valid(),
    subscription: { ...valid().subscription, endpoint },
});

describe('parseReminder', () => {
    it('accepts a reminder for a known push service', () => {
        expect(parseReminder(valid(), NOW)).toMatchObject({
            tag: 'zrbus_4_me_600',
            high_alert: true,
            fire_at: NOW + 5 * MINUTE,
        });
    });

    it.each([
        'http://fcm.googleapis.com/x',
        'https://127.0.0.1/x',
        'https://fcm.googleapis.com.evil.test/x',
        'https://evilpush.apple.com.test/x',
        'https://fcm.googleapis.com:8443/x',
        'not a url',
    ])('refuses the endpoint %s', (endpoint) => {
        expect(() => parseReminder(withEndpoint(endpoint), NOW)).toThrow();
    });

    it.each(['https://evil.test', '//evil.test', '/\\evil.test'])(
        'refuses to open %s',
        (url) => {
            expect(() => parseReminder({ ...valid(), url }, NOW)).toThrow();
        },
    );

    it('refuses times that are past, too far or out of order', () => {
        const at = (fireAt: number, expiresAt: number) => () =>
            parseReminder({ ...valid(), fireAt, expiresAt }, NOW);
        expect(at(NOW - 1, NOW + MINUTE)).toThrow();
        expect(at(NOW + 25 * 60 * MINUTE, NOW + 26 * 60 * MINUTE)).toThrow();
        expect(at(NOW + 5 * MINUTE, NOW + MINUTE)).toThrow();
    });

    it('refuses an empty body', () => {
        expect(() => parseReminder(undefined, NOW)).toThrow();
        expect(() => parseCancel(undefined)).toThrow();
    });
});
