import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Repository } from 'typeorm';
import { USER_SECURITY_REPOSITORY } from 'src/utils/constants';
import { UserSecurity } from './user-security.entity';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
    constructor(
        @Inject(USER_SECURITY_REPOSITORY)
        private readonly security: Repository<UserSecurity>,
    ) {
        super({
            jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
            ignoreExpiration: false,
            secretOrKey: process.env.JWT_SECRET,
        });
    }

    async validate(payload: {
        sub: number;
        username: string;
        role: string;
        iat: number;
    }) {
        const row = await this.security.findOneBy({ user_id: payload.sub });
        if (row && payload.iat < row.tokens_valid_from) {
            throw new UnauthorizedException();
        }
        return {
            id: payload.sub,
            username: payload.username,
            role: payload.role,
        };
    }
}
