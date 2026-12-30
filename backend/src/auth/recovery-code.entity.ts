import { Entity, PrimaryColumn } from 'typeorm';

@Entity('user_recovery_codes')
export class RecoveryCode {
    @PrimaryColumn()
    user_id: number;

    @PrimaryColumn({ type: 'char', length: 64 })
    code_hash: string;
}
