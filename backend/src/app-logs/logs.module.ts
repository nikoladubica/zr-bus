import { Module } from '@nestjs/common';
import { DatabaseModule } from 'src/database/database.module';
import { AppLogger } from './app-logger';
import { LogsController } from './logs.controller';
import { logsProviders } from './logs.providers';
import { LogsService } from './logs.service';

@Module({
    imports: [DatabaseModule],
    controllers: [LogsController],
    providers: [...logsProviders, LogsService, AppLogger],
})
export class LogsModule {}
