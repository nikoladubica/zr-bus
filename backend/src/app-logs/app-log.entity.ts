import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

const epochMs = {
    to: (value: number) => value,
    from: (value: string) => Number(value),
};

@Entity('app_logs')
export class AppLog {
    @PrimaryGeneratedColumn()
    id: number;

    @Column({ type: 'bigint', transformer: epochMs })
    created_at: number;

    @Column({ length: 10 })
    level: string;

    @Column({ length: 60 })
    context: string;

    @Column({ length: 1000 })
    message: string;

    @Column({ type: 'text', nullable: true })
    stack: string | null;
}
