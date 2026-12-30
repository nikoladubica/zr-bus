import {
    HttpException,
    HttpStatus,
    Inject,
    Injectable,
    Logger,
    OnApplicationBootstrap,
    OnModuleDestroy,
    ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LessThanOrEqual, MoreThan, Not, Repository } from 'typeorm';
import * as webpush from 'web-push';
import { PUSH_REMINDERS_REPOSITORY } from 'src/utils/constants';
import { PushReminder } from './push-reminder.entity';
import { parseCancel, parseReminder } from './push.logic';

const POLL_MS = 5000;
const BATCH = 100;
const SEND_TIMEOUT_MS = 10000;
const RETRY_DELAYS_MS = [2000, 10000];
const MAX_PER_DEVICE = 20;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// The endpoint itself stays out of the log: whoever has it can address the device.
const deviceOf = (reminder: Pick<PushReminder, 'endpoint' | 'endpoint_hash'>) =>
    `${new URL(reminder.endpoint).hostname}, device ${reminder.endpoint_hash.slice(0, 8)}`;

@Injectable()
export class PushService implements OnApplicationBootstrap, OnModuleDestroy {
    private readonly logger = new Logger(PushService.name);
    private readonly publicKey: string | null = null;
    private timer: NodeJS.Timeout | null = null;
    private polling = false;
    private lastError: string | null = null;

    constructor(
        @Inject(PUSH_REMINDERS_REPOSITORY)
        private readonly reminders: Repository<PushReminder>,
        config: ConfigService,
    ) {
        const publicKey = config.get<string>('VAPID_PUBLIC_KEY');
        const privateKey = config.get<string>('VAPID_PRIVATE_KEY');
        const subject = config.get<string>('VAPID_SUBJECT');
        if (!publicKey || !privateKey || !subject) {
            this.logger.warn('VAPID keys are not set, push alerts are off');
            return;
        }
        try {
            webpush.setVapidDetails(subject, publicKey, privateKey);
            this.publicKey = publicKey;
        } catch (error) {
            this.logger.error(`Push alerts are off: ${error.message}`);
        }
    }

    onApplicationBootstrap() {
        if (!this.publicKey) return;
        this.timer = setInterval(() => this.sendDue(), POLL_MS);
    }

    onModuleDestroy() {
        clearInterval(this.timer);
    }

    getKey() {
        this.assertEnabled();
        return { publicKey: this.publicKey };
    }

    async schedule(input: unknown) {
        this.assertEnabled();
        const reminder = parseReminder(input);
        const others = await this.reminders.countBy({
            endpoint_hash: reminder.endpoint_hash,
            tag: Not(reminder.tag),
            expires_at: MoreThan(Date.now()),
        });
        if (others >= MAX_PER_DEVICE) {
            throw new HttpException(
                'Too many reminders on this device',
                HttpStatus.TOO_MANY_REQUESTS,
            );
        }
        await this.reminders.upsert(reminder, ['endpoint_hash', 'tag']);
        const minutes = Math.round((reminder.fire_at - Date.now()) / 60000);
        this.logger.log(
            `Reminder set, due in ${minutes} min (${deviceOf(reminder)})`,
        );
        return { ok: true };
    }

    async cancel(input: unknown) {
        await this.reminders.delete(parseCancel(input));
        return { ok: true };
    }

    private assertEnabled() {
        if (!this.publicKey) {
            throw new ServiceUnavailableException('Push alerts are off');
        }
    }

    private async sendDue() {
        if (this.polling) return;
        this.polling = true;
        try {
            const due = await this.reminders.find({
                where: { fire_at: LessThanOrEqual(Date.now()) },
                order: { fire_at: 'ASC' },
                take: BATCH,
            });
            for (const reminder of due) {
                // Deleting first claims the row, so an alert is never sent twice.
                const { affected } = await this.reminders.delete({
                    id: reminder.id,
                });
                if (affected) void this.send(reminder);
            }
            this.lastError = null;
        } catch (error) {
            // The poll repeats every few seconds: log a lasting problem once.
            if (error.message !== this.lastError) {
                this.logger.error(`Reading reminders failed: ${error.message}`);
            }
            this.lastError = error.message;
        } finally {
            this.polling = false;
        }
    }

    private async send(reminder: PushReminder) {
        const { endpoint, p256dh, auth, expires_at } = reminder;
        const payload = JSON.stringify({
            tag: reminder.tag,
            title: reminder.title,
            body: reminder.body,
            url: reminder.url,
            highAlert: reminder.high_alert,
        });

        for (let attempt = 0; ; attempt++) {
            const ttl = Math.floor((expires_at - Date.now()) / 1000);
            if (ttl <= 0) {
                this.logger.warn(
                    `Reminder expired before it was sent (${deviceOf(reminder)})`,
                );
                return;
            }
            try {
                await webpush.sendNotification(
                    { endpoint, keys: { p256dh, auth } },
                    payload,
                    // High urgency wakes a phone that is saving battery.
                    { TTL: ttl, urgency: 'high', timeout: SEND_TIMEOUT_MS },
                );
                this.logger.log(`Reminder sent (${deviceOf(reminder)})`);
                return;
            } catch (error) {
                const status = error.statusCode;
                const permanent =
                    status >= 400 && status < 500 && status !== 429;
                const delay = RETRY_DELAYS_MS[attempt];
                if (permanent || delay === undefined) {
                    // The body says why, for example Apple's {"reason":"BadJwtToken"}.
                    const reason = [status ?? error.message, error.body]
                        .filter(Boolean)
                        .join(' ');
                    this.logger.warn(
                        `Reminder not sent: ${reason} (${deviceOf(reminder)})`,
                    );
                    return;
                }
                await wait(delay);
            }
        }
    }
}
