import { Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';

const epochMs = {
    to: (value: number) => value,
    from: (value: string) => Number(value),
};

@Entity('push_reminders')
@Unique(['endpoint_hash', 'tag'])
export class PushReminder {
    @PrimaryGeneratedColumn()
    id: number;

    @Column({ type: 'char', length: 64 })
    endpoint_hash: string;

    @Column({ length: 1024 })
    endpoint: string;

    @Column({ length: 128 })
    p256dh: string;

    @Column({ length: 64 })
    auth: string;

    @Column({ length: 191 })
    tag: string;

    @Column({ length: 120 })
    title: string;

    @Column({ length: 300 })
    body: string;

    @Column({ length: 500 })
    url: string;

    @Column({ type: 'boolean' })
    high_alert: boolean;

    @Column({ type: 'bigint', transformer: epochMs })
    fire_at: number;

    @Column({ type: 'bigint', transformer: epochMs })
    expires_at: number;
}
