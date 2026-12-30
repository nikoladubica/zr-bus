import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('user_security')
export class UserSecurity {
    @PrimaryColumn()
    user_id: number;

    /** Encrypted, see secret-box.ts. */
    @Column({ type: 'varchar', length: 255, nullable: true })
    totp_secret: string | null;

    @Column({ type: 'boolean', default: false })
    totp_enabled: boolean;

    /** The 30-second step of the last accepted code, so a code works only once. */
    @Column({ type: 'int', unsigned: true, default: 0 })
    totp_last_step: number;

    /** Unix seconds. Older sign-ins are refused. */
    @Column({ type: 'int', unsigned: true, default: 0 })
    tokens_valid_from: number;
}
