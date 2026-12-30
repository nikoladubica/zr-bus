import {
    Body,
    Controller,
    Get,
    Header,
    HttpCode,
    Post,
    Request,
    UnauthorizedException,
    UseGuards,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { TwoFactorService } from './two-factor.service';

type Fields = Record<string, unknown> | undefined;

const text = (body: Fields, field: string) => {
    const value = body?.[field];
    return typeof value === 'string' ? value : '';
};

@Controller('auth')
export class AuthController {
    constructor(
        private readonly authService: AuthService,
        private readonly twoFactor: TwoFactorService,
    ) {}

    @Post('login')
    async login(@Body() body: Fields) {
        const username = text(body, 'username');
        const password = text(body, 'password');
        if (!username || !password) {
            throw new UnauthorizedException({ reason: 'password' });
        }
        return this.authService.login(username, password, text(body, 'code'));
    }

    @Post('password')
    @UseGuards(JwtAuthGuard)
    changePassword(@Body() body: Fields, @Request() req) {
        return this.authService.changePassword(
            req.user.id,
            text(body, 'current'),
            text(body, 'next'),
            text(body, 'code'),
        );
    }

    @Get('2fa')
    @Header('Cache-Control', 'no-store')
    @UseGuards(JwtAuthGuard)
    status(@Request() req) {
        return this.twoFactor.status(req.user.id);
    }

    @Post('2fa/setup')
    @UseGuards(JwtAuthGuard)
    setup(@Body() body: Fields, @Request() req) {
        return this.authService.setupTwoFactor(
            req.user.id,
            text(body, 'password'),
        );
    }

    @Post('2fa/enable')
    @UseGuards(JwtAuthGuard)
    enable(@Body() body: Fields, @Request() req) {
        return this.authService.enableTwoFactor(
            req.user.id,
            text(body, 'code'),
        );
    }

    @Post('2fa/disable')
    @HttpCode(204)
    @UseGuards(JwtAuthGuard)
    disable(@Body() body: Fields, @Request() req) {
        return this.authService.disableTwoFactor(
            req.user.id,
            text(body, 'password'),
            text(body, 'code'),
        );
    }
}
