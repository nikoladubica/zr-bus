import { DataSource } from 'typeorm';
import { DATA_SOURCE, PUSH_REMINDERS_REPOSITORY } from 'src/utils/constants';
import { PushReminder } from './push-reminder.entity';

export const pushProviders = [
    {
        provide: PUSH_REMINDERS_REPOSITORY,
        useFactory: (ds: DataSource) => ds.getRepository(PushReminder),
        inject: [DATA_SOURCE],
    },
];
