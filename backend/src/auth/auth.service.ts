import {
    BadRequestException,
    ForbiddenException,
    Inject,
    Injectable,
    Logger,
    UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { randomUUID } from 'crypto';
import { Repository } from 'typeorm';
import { User } from 'src/users/users.entity';
import { UsersService } from 'src/users/users.service';
import { USER_SECURITY_REPOSITORY } from 'src/utils/constants';
import { AttemptLimit } from './attempt-limit';
import { TwoFactorService, tooManyAttempts } from './two-factor.service';
import { UserSecurity } from './user-security.entity';

const BCRYPT_ROUNDS = 12;
const MAX_WRONG_PASSWORDS = 20;
const MIN_PASSWORD_LENGTH = 12;
// bcrypt ignores everything after 72 bytes.
const MAX_PASSWORD_BYTES = 72;
const UNKNOWN_USER = 0;

@Injectable()
export class AuthService {
    private readonly logger = new Logger(AuthService.name);
    private readonly limit = new AttemptLimit(MAX_WRONG_PASSWORDS, () =>
        this.logger.warn('Too many wrong passwords, sign-in is paused'),
    );
    // Compared for unknown usernames, so the answer takes as long as for a real one.
    private readonly decoyHash = bcrypt.hash(randomUUID(), BCRYPT_ROUNDS);

    constructor(
        private readonly usersService: UsersService,
        private readonly jwtService: JwtService,
        private readonly twoFactor: TwoFactorService,
        @Inject(USER_SECURITY_REPOSITORY)
        private readonly security: Repository<UserSecurity>,
    ) {}

    async login(username: string, password: string, code: string) {
        const user = await this.usersService.findByUsername(username);
        if (!(await this.checkPassword(user, password))) {
            throw new UnauthorizedException({ reason: 'password' });
        }
        if (await this.twoFactor.isEnabled(user.id)) {
            if (!code) return { two_factor_required: true };
            if (!(await this.twoFactor.check(user.id, code))) {
                throw new UnauthorizedException({ reason: 'code' });
            }
        }
        return { access_token: this.sign(user) };
    }

    async setupTwoFactor(userId: number, password: string) {
        const user = await this.confirm(userId, password);
        return this.twoFactor.setup(user.id, user.username);
    }

    async enableTwoFactor(userId: number, code: string) {
        const user = await this.usersService.findById(userId);
        const recovery_codes = await this.twoFactor.enable(userId, code);
        if (!recovery_codes) throw new ForbiddenException({ reason: 'code' });
        return { recovery_codes, access_token: await this.renewSession(user) };
    }

    async disableTwoFactor(userId: number, password: string, code: string) {
        const user = await this.confirm(userId, password, code);
        await this.twoFactor.disable(user.id);
    }

    async changePassword(
        userId: number,
        current: string,
        next: string,
        code: string,
    ) {
        if (
            next.length < MIN_PASSWORD_LENGTH ||
            Buffer.byteLength(next) > MAX_PASSWORD_BYTES ||
            next === current
        ) {
            throw new BadRequestException({ reason: 'weak' });
        }
        const user = await this.confirm(userId, current, code);
        await this.usersService.setPasswordHash(
            user.id,
            await bcrypt.hash(next, BCRYPT_ROUNDS),
        );
        this.logger.warn('Password changed');
        return { access_token: await this.renewSession(user) };
    }

    // 403 and not 401: the session itself is fine, only the typed password or code is not.
    private async confirm(userId: number, password: string, code?: string) {
        const user = await this.usersService.findById(userId);
        if (!(await this.checkPassword(user, password))) {
            throw new ForbiddenException({ reason: 'password' });
        }
        if (
            code !== undefined &&
            !(await this.twoFactor.check(user.id, code))
        ) {
            throw new ForbiddenException({ reason: 'code' });
        }
        return user;
    }

    private async checkPassword(user: User | null, password: string) {
        const account = user?.id ?? UNKNOWN_USER;
        if (!this.limit.allow(account)) throw tooManyAttempts();
        const hash = user?.password_hash ?? (await this.decoyHash);
        const matches = await bcrypt.compare(password, hash);
        if (!user || !matches) return false;
        this.limit.reset(account);
        return true;
    }

    /** Signs out every other session and returns a new token for this one. */
    private async renewSession(user: User) {
        await this.security.upsert(
            {
                user_id: user.id,
                tokens_valid_from: Math.floor(Date.now() / 1000),
            },
            ['user_id'],
        );
        return this.sign(user);
    }

    private sign({ id, username, role }: User) {
        return this.jwtService.sign({ sub: id, username, role });
    }
}
