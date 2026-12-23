import { LineCategory } from '../lines.entity';

export class UpdateLineDto {
    number?: string;
    lat_name?: string;
    cyr_name?: string;
    hex_color?: string;
    direction?: string;
    category?: LineCategory;
    operator?: string;
}
