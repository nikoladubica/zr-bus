import {
    Body,
    Controller,
    Delete,
    Get,
    Header,
    HttpCode,
    Post,
} from '@nestjs/common';
import { PushService } from './push.service';

@Controller('push')
export class PushController {
    constructor(private readonly service: PushService) {}

    @Get('key')
    @Header('Cache-Control', 'no-store')
    getKey() {
        return this.service.getKey();
    }

    @Post('reminders')
    schedule(@Body() body: unknown) {
        return this.service.schedule(body);
    }

    @Delete('reminders')
    @HttpCode(200)
    cancel(@Body() body: unknown) {
        return this.service.cancel(body);
    }
}
