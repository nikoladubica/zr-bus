import { Controller, Get, Header, Param } from '@nestjs/common';
import { SuburbanService } from './suburban.service';

// Villages around Zrenjanin and the lines that serve them (suburban + city lines 10/12).
@Controller('suburban')
export class SuburbanController {
    constructor(private readonly service: SuburbanService) {}

    @Get()
    @Header('Cache-Control', 'public, max-age=600')
    list() {
        return this.service.listVillages();
    }

    @Get(':slug')
    @Header('Cache-Control', 'public, max-age=600')
    village(@Param('slug') slug: string) {
        return this.service.getVillage(slug);
    }
}
