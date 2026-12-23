import { Module } from '@nestjs/common';
import { OsmController } from './osm.controller';
import { OsmService } from './osm.service';

@Module({
    providers: [OsmService],
    controllers: [OsmController],
})
export class OsmModule {}
