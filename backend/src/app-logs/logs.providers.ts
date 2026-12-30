import { DataSource } from 'typeorm';
import { APP_LOGS_REPOSITORY, DATA_SOURCE } from 'src/utils/constants';
import { AppLog } from './app-log.entity';

export const logsProviders = [
    {
        provide: APP_LOGS_REPOSITORY,
        useFactory: (ds: DataSource) => ds.getRepository(AppLog),
        inject: [DATA_SOURCE],
    },
];
