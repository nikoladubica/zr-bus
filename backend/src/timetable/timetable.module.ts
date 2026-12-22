import { Module } from '@nestjs/common';
import { DatabaseModule } from 'src/database/database.module';
import { linesLocationsProvider } from 'src/lines-locations/lines-locations.providers';
import { TimetableController } from './timetable.controller';
import { TimetableService } from './timetable.service';

@Module({
    imports: [DatabaseModule],
    controllers: [TimetableController],
    providers: [TimetableService, ...linesLocationsProvider],
})
export class TimetableModule {}
