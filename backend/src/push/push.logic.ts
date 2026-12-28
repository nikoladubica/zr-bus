import { createHash } from 'crypto';
import { BadRequestException } from '@nestjs/common';
import type { PushReminder } from './push-reminder.entity';

const DAY_MS = 24 * 60 * 60 * 1000;

// The server posts to the endpoint a visitor sends, so only real push services are accepted.
const PUSH_HOSTS = [
    'fcm.googleapis.com',
    'push.services.mozilla.com',
    'push.apple.com',
    'notify.windows.com',
];

const isPushEndpoint = (value: string) => {
    try {
        const { protocol, hostname, port, username } = new URL(value);
        return (
            protocol === 'https:' &&
            !port &&
            !username &&
            PUSH_HOSTS.some(
                (host) => hostname === host || hostname.endsWith(`.${host}`),
            )
        );
    } catch {
        return false;
    }
};

const text = (value: unknown, field: string, max: number): string => {
    if (typeof value !== 'string' || !value || value.length > max) {
        throw new BadRequestException(
            `${field} must be a text of 1 to ${max} characters`,
        );
    }
    return value;
};

const endpointOf = (value: unknown): string => {
    const endpoint = text(value, 'endpoint', 1024);
    if (!isPushEndpoint(endpoint)) {
        throw new BadRequestException('endpoint is not a known push service');
    }
    return endpoint;
};

export const hashEndpoint = (endpoint: string) =>
    createHash('sha256').update(endpoint).digest('hex');

export const parseReminder = (
    input: any,
    now = Date.now(),
): Omit<PushReminder, 'id'> => {
    const endpoint = endpointOf(input?.subscription?.endpoint);
    const url = text(input?.url, 'url', 500);
    // Paths only: "//host" and "/\host" would open another site.
    if (!/^\/(?![/\\])/.test(url)) {
        throw new BadRequestException('url must be a path on this site');
    }
    const { fireAt, expiresAt } = input;
    if (
        !Number.isInteger(fireAt) ||
        !Number.isInteger(expiresAt) ||
        fireAt <= now ||
        fireAt > now + DAY_MS ||
        expiresAt < fireAt ||
        expiresAt > fireAt + DAY_MS
    ) {
        throw new BadRequestException(
            'fireAt must be within the next 24 hours and not after expiresAt',
        );
    }
    return {
        endpoint_hash: hashEndpoint(endpoint),
        endpoint,
        p256dh: text(input.subscription.keys?.p256dh, 'p256dh', 128),
        auth: text(input.subscription.keys?.auth, 'auth', 64),
        tag: text(input.tag, 'tag', 191),
        title: text(input.title, 'title', 120),
        body: text(input.body, 'body', 300),
        url,
        high_alert: input.highAlert === true,
        fire_at: fireAt,
        expires_at: expiresAt,
    };
};

export const parseCancel = (input: any) => ({
    endpoint_hash: hashEndpoint(endpointOf(input?.endpoint)),
    tag: text(input?.tag, 'tag', 191),
});
