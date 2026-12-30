import {
    Body,
    Controller,
    Get,
    Header,
    Headers,
    HttpCode,
    Post,
    Query,
    UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { Roles } from 'src/auth/roles.decorator';
import { RolesGuard } from 'src/auth/roles.guard';
import { isBot, parseRange } from './visits.logic';
import { VisitsService } from './visits.service';

@Controller('visits')
export class VisitsController {
    constructor(private readonly service: VisitsService) {}

    @Get()
    @Header('Cache-Control', 'no-store')
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles('admin')
    summary(@Query('days') days?: string) {
        return this.service.summary(parseRange(days));
    }

    @Post()
    @HttpCode(204)
    async count(
        @Body() body: { first?: unknown },
        @Headers('user-agent') userAgent?: string,
    ) {
        if (!isBot(userAgent)) await this.service.count(body?.first === true);
    }

    @Post('time')
    @HttpCode(204)
    async addTime(
        @Body() body: { seconds?: unknown; counted?: unknown },
        @Headers('user-agent') userAgent?: string,
    ) {
        if (!isBot(userAgent))
            await this.service.addTime(body?.seconds, body?.counted);
    }
}
