import {
    Body,
    Controller,
    Get,
    Header,
    Headers,
    HttpCode,
    Logger,
    Post,
    Query,
    UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { Roles } from 'src/auth/roles.decorator';
import { RolesGuard } from 'src/auth/roles.guard';
import { createReportLimit, parseLevel, parseReport } from './logs.logic';
import { LogsService } from './logs.service';

@Controller('logs')
export class LogsController {
    private readonly logger = new Logger('Device');
    private readonly allowReport = createReportLimit();

    constructor(private readonly service: LogsService) {}

    @Get()
    @Header('Cache-Control', 'no-store')
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles('admin')
    find(@Query('level') level?: string) {
        return this.service.find(parseLevel(level));
    }

    @Post('reminder-failed')
    @HttpCode(204)
    report(@Body() body: unknown, @Headers('user-agent') userAgent?: string) {
        const message = parseReport(body, userAgent);
        if (this.allowReport()) this.logger.warn(message);
    }
}
