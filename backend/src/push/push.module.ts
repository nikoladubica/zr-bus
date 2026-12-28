import { Module } from '@nestjs/common';
import { DatabaseModule } from 'src/database/database.module';
import { PushController } from './push.controller';
import { pushProviders } from './push.providers';
import { PushService } from './push.service';

@Module({
    imports: [DatabaseModule],
    controllers: [PushController],
    providers: [...pushProviders, PushService],
})
export class PushModule {}
