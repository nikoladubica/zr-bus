import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('visit_days')
export class VisitDay {
    @PrimaryColumn({ type: 'char', length: 10 })
    day: string;

    @Column({ default: 0 })
    visitors: number;

    @Column({ default: 0 })
    new_visitors: number;

    @Column({ default: 0 })
    time_seconds: number;

    @Column({ default: 0 })
    visits_under_30s: number;

    @Column({ default: 0 })
    visits_under_2m: number;

    @Column({ default: 0 })
    visits_under_10m: number;

    @Column({ default: 0 })
    visits_longer: number;
}
