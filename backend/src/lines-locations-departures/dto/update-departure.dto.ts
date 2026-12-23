import { DeparturePeriod } from '../lines-locations-departures.entity';

export class UpdateDepartureDto {
    departure?: string;
    day_type?: 'workday' | 'weekend' | 'saturday' | 'sunday' | 'everyday';
    period?: DeparturePeriod;
    note?: string | null;
    operator?: string | null;
}
