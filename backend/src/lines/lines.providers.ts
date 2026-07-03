import { DataSource } from 'typeorm';
import { Lines } from './lines.entity';
import { LinesRoutes } from 'src/lines-routes/lines-routes.entity';
import {
    LINES_REPOSITORY,
    LINES_ROUTES_REPOSITORY,
    DATA_SOURCE,
} from 'src/utils/constants';

export const linesProviders = [
    {
        provide: LINES_REPOSITORY,
        useFactory: (dataSource: DataSource) => dataSource.getRepository(Lines),
        inject: [DATA_SOURCE],
    },
    {
        provide: LINES_ROUTES_REPOSITORY,
        useFactory: (dataSource: DataSource) =>
            dataSource.getRepository(LinesRoutes),
        inject: [DATA_SOURCE],
    },
];
