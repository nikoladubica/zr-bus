import {
    Controller,
    Get,
    Param,
    ParseIntPipe,
    UseGuards,
} from '@nestjs/common';
import { OsmService } from './osm.service';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { RolesGuard } from 'src/auth/roles.guard';
import { Roles } from 'src/auth/roles.decorator';

// Admin-only: read bus routes and stops from OpenStreetMap for the import tool.
@Controller('osm')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class OsmController {
    constructor(private readonly service: OsmService) {}

    @Get('relations')
    listRelations() {
        return this.service.listRelations();
    }

    @Get('relations/:id')
    getRelation(@Param('id', ParseIntPipe) id: number) {
        return this.service.getRelation(id);
    }
}
