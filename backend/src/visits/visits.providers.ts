import { DataSource } from 'typeorm';
import { DATA_SOURCE, VISIT_DAYS_REPOSITORY } from 'src/utils/constants';
import { VisitDay } from './visit-day.entity';

export const visitsProviders = [
    {
        provide: VISIT_DAYS_REPOSITORY,
        useFactory: (ds: DataSource) => ds.getRepository(VisitDay),
        inject: [DATA_SOURCE],
    },
];
