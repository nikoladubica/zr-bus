import {
    BadRequestException,
    ConflictException,
    HttpException,
    HttpStatus,
    Inject,
    Injectable,
    Logger,
    ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LessThan, Repository } from 'typeorm';
import {
    RECOVERY_CODES_REPOSITORY,
    USER_SECURITY_REPOSITORY,
} from 'src/utils/constants';
import { AttemptLimit } from './attempt-limit';
import { RecoveryCode } from './recovery-code.entity';
import { SecretBox } from './secret-box';
import {
    cleanCode,
    createRecoveryCodes,
    createSecret,
    hashRecoveryCode,
    matchStep,
    otpauthUri,
    toBase32,
} from './totp';
import { UserSecurity } from './user-security.entity';

const MAX_WRONG_CODES = 10;

export const tooManyAttempts = () =>
    new HttpException(
        { reason: 'limit', message: 'Too many attempts, try again later' },
        HttpStatus.TOO_MANY_REQUESTS,
    );

@Injectable()
export class TwoFactorService {
    private readonly logger = new Logger(TwoFactorService.name);
    private readonly limit = new AttemptLimit(MAX_WRONG_CODES, () =>
        this.logger.warn('Too many wrong codes, sign-in is paused'),
    );
    private readonly box: SecretBox | null = null;

    constructor(
        @Inject(USER_SECURITY_REPOSITORY)
        private readonly security: Repository<UserSecurity>,
        @Inject(RECOVERY_CODES_REPOSITORY)
        private readonly recoveryCodes: Repository<RecoveryCode>,
        config: ConfigService,
    ) {
        const key = config.get<string>('TWO_FACTOR_KEY');
        if (SecretBox.isValidKey(key)) this.box = new SecretBox(key);
        else this.logger.warn('TWO_FACTOR_KEY is missing or too short');
    }

    async isEnabled(userId: number) {
        const row = await this.security.findOneBy({ user_id: userId });
        return !!row?.totp_enabled;
    }

    async status(userId: number) {
        const enabled = await this.isEnabled(userId);
        return {
            enabled,
            available: !!this.box,
            recovery_left: enabled
                ? await this.recoveryCodes.countBy({ user_id: userId })
                : 0,
        };
    }

    /** Prepares a secret. Nothing changes at sign-in until `enable` confirms that the phone has it. */
    async setup(userId: number, username: string) {
        const box = this.requireBox();
        if (await this.isEnabled(userId)) {
            throw new ConflictException('Two-factor is already on');
        }
        const secret = createSecret();
        await this.security.upsert(
            {
                user_id: userId,
                totp_secret: box.seal(secret, userId),
                totp_enabled: false,
                totp_last_step: 0,
            },
            ['user_id'],
        );
        return {
            secret: toBase32(secret),
            uri: otpauthUri(username, secret),
        };
    }

    /** Returns the recovery codes, or null for a wrong code. They are shown only this once. */
    async enable(userId: number, code: string) {
        const row = await this.security.findOneBy({ user_id: userId });
        if (!row?.totp_secret || row.totp_enabled) {
            throw new BadRequestException('Start the setup first');
        }
        if (!(await this.useAppCode(row, cleanCode(code)))) return null;

        const codes = createRecoveryCodes();
        await this.recoveryCodes.delete({ user_id: userId });
        await this.recoveryCodes.insert(
            codes.map((value) => ({
                user_id: userId,
                code_hash: hashRecoveryCode(value),
            })),
        );
        await this.security.update({ user_id: userId }, { totp_enabled: true });
        this.logger.log('Two-factor turned on');
        return codes;
    }

    async disable(userId: number) {
        await this.security.update(
            { user_id: userId },
            { totp_secret: null, totp_enabled: false },
        );
        await this.recoveryCodes.delete({ user_id: userId });
        this.logger.warn('Two-factor turned off');
    }

    /** Accepts a code from the app or a recovery code. Each works once. */
    async check(userId: number, input: string) {
        const row = await this.security.findOneBy({ user_id: userId });
        if (!row?.totp_enabled) return true;
        const code = cleanCode(input);
        const accepted = /^\d{6}$/.test(code)
            ? await this.useAppCode(row, code)
            : await this.useRecoveryCode(userId, code);
        if (!accepted) this.logger.warn('Right password, but a wrong code');
        return accepted;
    }

    private async useAppCode(row: UserSecurity, code: string) {
        const secret = this.requireBox().open(row.totp_secret, row.user_id);
        this.countAttempt(row.user_id);
        const step = matchStep(secret, code);
        if (step === null) return false;
        // The condition and the change are one statement, so the same code cannot pass twice at once.
        const { affected } = await this.security.update(
            { user_id: row.user_id, totp_last_step: LessThan(step) },
            { totp_last_step: step },
        );
        if (!affected) return false;
        this.limit.reset(row.user_id);
        return true;
    }

    private async useRecoveryCode(userId: number, code: string) {
        this.countAttempt(userId);
        const { affected } = await this.recoveryCodes.delete({
            user_id: userId,
            code_hash: hashRecoveryCode(code),
        });
        if (!affected) return false;
        this.limit.reset(userId);
        this.logger.warn('A recovery code was used');
        return true;
    }

    private countAttempt(userId: number) {
        if (!this.limit.allow(userId)) throw tooManyAttempts();
    }

    private requireBox() {
        if (!this.box) {
            throw new ServiceUnavailableException({
                reason: 'key',
                message: 'TWO_FACTOR_KEY is not set on the server',
            });
        }
        return this.box;
    }
}
