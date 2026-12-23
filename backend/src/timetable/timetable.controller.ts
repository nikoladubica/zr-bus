import { Controller, Get, Header, Query } from '@nestjs/common';
import { TimetableService } from './timetable.service';

@Controller('timetable')
export class TimetableController {
    constructor(private readonly service: TimetableService) {}

    @Get()
    @Header('Cache-Control', 'public, max-age=600')
    findAll(@Query('day') day?: string) {
        return this.service.getTimetable(day);
    }
}
