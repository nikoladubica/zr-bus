import { Module } from '@nestjs/common';
import { DatabaseModule } from 'src/database/database.module';
import { SuburbanController } from './suburban.controller';
import { SuburbanService } from './suburban.service';

@Module({
    imports: [DatabaseModule],
    controllers: [SuburbanController],
    providers: [SuburbanService],
    exports: [SuburbanService],
})
export class SuburbanModule {}
