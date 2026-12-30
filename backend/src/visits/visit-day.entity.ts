import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('visit_days')
export class VisitDay {
    @PrimaryColumn({ type: 'char', length: 10 })
    day: string;

    @Column({ default: 0 })
    visitors: number;

    @Column({ default: 0 })
    new_visitors: number;
}
