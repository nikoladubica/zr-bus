import {
    Controller,
    Get,
    Post,
    Patch,
    Delete,
    Param,
    Body,
    Query,
    UseGuards,
} from '@nestjs/common';
import { LinesRoutesService } from './lines-routes.service';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { RolesGuard } from 'src/auth/roles.guard';
import { Roles } from 'src/auth/roles.decorator';
import { GenerateRouteDto } from './dto/generate-route.dto';
import { CreateRouteDto } from './dto/create-route.dto';
import { UpdateRouteDto } from './dto/update-route.dto';

@Controller('lines-routes')
export class LinesRoutesController {
    constructor(private readonly service: LinesRoutesService) {}

    @Get()
    findAll(@Query('category') category?: string) {
        return this.service.findAll(category);
    }

    @Post('generate')
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles('admin')
    generate(@Body() dto: GenerateRouteDto) {
        return this.service.generate(dto.coordinates);
    }

    @Post()
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles('admin')
    create(@Body() dto: CreateRouteDto) {
        return this.service.create(dto.lineId, dto.coordinates);
    }

    @Patch(':id')
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles('admin')
    update(@Param('id') id: number, @Body() dto: UpdateRouteDto) {
        return this.service.update(id, dto.coordinates);
    }

    @Delete(':id')
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles('admin')
    remove(@Param('id') id: number) {
        return this.service.remove(id);
    }

    @Get(':lineId')
    findByLineId(@Param('lineId') lineId: number) {
        return this.service.findByLineId(lineId);
    }
}
