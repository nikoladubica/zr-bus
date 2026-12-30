import { Module } from '@nestjs/common';
import { DatabaseModule } from 'src/database/database.module';
import { VisitsController } from './visits.controller';
import { visitsProviders } from './visits.providers';
import { VisitsService } from './visits.service';

@Module({
    imports: [DatabaseModule],
    controllers: [VisitsController],
    providers: [...visitsProviders, VisitsService],
})
export class VisitsModule {}
