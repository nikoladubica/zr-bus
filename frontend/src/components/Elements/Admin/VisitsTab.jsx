import { useState } from 'react';

import VisitsChart from './VisitsChart';
import { dayLabel, durationLabel, visitTimes } from './visitDays';
import useAdminData from '../../../hooks/useAdminData';
import { VISITS_API } from '../../../utils/api';

const RANGES = [7, 30, 90];

const number = new Intl.NumberFormat('sr-Latn-RS');
const percent = new Intl.NumberFormat('sr-Latn-RS', { style: 'percent' });

const Tile = ({ label, value }) => (
    <div style={{ flex: '1 1 140px', background: '#ffffff', border: '1px solid #808080', padding: '6px 10px' }}>
        <div>{label}</div>
        <div style={{ fontSize: 26, fontWeight: 'bold', lineHeight: 1.2 }}>{typeof value === 'number' ? number.format(value) : value}</div>
    </div>
);

const VisitsTab = () => {
    const [range, setRange] = useState(30);
    const { data, error, loading, reload } = useAdminData(`${VISITS_API}?days=${range}`);
    const days = data?.days ?? [];
    const sum = days.reduce((total, { visitors }) => total + visitors, 0);
    const times = visitTimes(days);

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 11, color: '#000000', textAlign: 'left' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <label className="win-label" style={{ marginBottom: 0 }} htmlFor="visit-range">Period:</label>
                <select id="visit-range" className="win-input" style={{ width: 'auto' }} value={range} onChange={(e) => setRange(Number(e.target.value))}>
                    {RANGES.map((n) => <option key={n} value={n}>Poslednjih {n} dana</option>)}
                </select>
                <button type="button" className="win-btn" onClick={reload} disabled={loading}>
                    {loading ? 'Učitavam…' : 'Osveži'}
                </button>
            </div>

            {error && <p role="alert" style={{ margin: 0, color: '#a00000', fontWeight: 'bold' }}>{error}</p>}

            {data && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, opacity: loading ? 0.5 : 1 }}>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <Tile label="Posetilaca danas" value={days[days.length - 1].visitors} />
                        <Tile label={`Poseta za ${days.length} dana`} value={sum} />
                        <Tile
                            label={data.since ? `Uređaja ukupno, od ${dayLabel(data.since)}` : 'Uređaja ukupno'}
                            value={data.total}
                        />
                        <Tile label="Prosečno vreme po posetiocu dnevno" value={durationLabel(times.average)} />
                    </div>

                    <b>Posetioci po danu</b>
                    <VisitsChart key={days.length} days={days} />

                    <b>Koliko traju posete</b>
                    {times.visits > 0 ? (
                        <table className="win-table">
                            <thead><tr><th>Trajanje</th><th>Poseta</th><th>Udeo</th></tr></thead>
                            <tbody>
                                {times.groups.map(({ key, label, visits }) => (
                                    <tr key={key}><td>{label}</td><td>{number.format(visits)}</td><td>{percent.format(visits / times.visits)}</td></tr>
                                ))}
                            </tbody>
                        </table>
                    ) : (
                        <p style={{ margin: 0 }}>Za ovaj period još nema izmerenog vremena.</p>
                    )}
                    <p style={{ margin: 0 }}>
                        Meri se samo dok je aplikacija na ekranu, najviše 30 minuta po poseti. Pauza kraća od 30 minuta ne
                        prekida posetu, pa jedan posetilac može imati više poseta dnevno. Kratka poseta je često dobra: brzo
                        je našao svoj autobus.
                    </p>

                    <p style={{ margin: 0 }}>
                        Svaki uređaj se broji jednom dnevno. Ne čuvaju se ni ime, ni adresa, ni uređaj, pa se ne vidi ko je
                        došao. Prijavljeni administrator i poznati botovi se ne broje. Ko obriše podatke pregledača, broji se
                        kao novi uređaj.
                    </p>

                    <details>
                        <summary style={{ cursor: 'pointer' }}>Prikaži kao tabelu</summary>
                        <table className="win-table" style={{ marginTop: 4 }}>
                            <thead><tr><th>Dan</th><th>Posetilaca</th><th>Novih uređaja</th><th>Prosečno vreme</th></tr></thead>
                            <tbody>
                                {[...days].reverse().map((d) => (
                                    <tr key={d.day}>
                                        <td>{dayLabel(d.day)}</td>
                                        <td>{d.visitors}</td>
                                        <td>{d.new_visitors}</td>
                                        <td>{durationLabel(visitTimes([d]).average)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </details>
                </div>
            )}
        </div>
    );
};

export default VisitsTab;
