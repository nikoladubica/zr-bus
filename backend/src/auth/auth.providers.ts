import { DataSource } from 'typeorm';
import {
    DATA_SOURCE,
    RECOVERY_CODES_REPOSITORY,
    USER_SECURITY_REPOSITORY,
} from 'src/utils/constants';
import { RecoveryCode } from './recovery-code.entity';
import { UserSecurity } from './user-security.entity';

export const authProviders = [
    {
        provide: USER_SECURITY_REPOSITORY,
        useFactory: (ds: DataSource) => ds.getRepository(UserSecurity),
        inject: [DATA_SOURCE],
    },
    {
        provide: RECOVERY_CODES_REPOSITORY,
        useFactory: (ds: DataSource) => ds.getRepository(RecoveryCode),
        inject: [DATA_SOURCE],
    },
];
