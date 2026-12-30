import { useState } from 'react';

import useAdminData from '../../../hooks/useAdminData';
import { LOGS_API } from '../../../utils/api';

const LEVELS = {
    error: { label: 'Greška', color: '#a00000' },
    warn: { label: 'Upozorenje', color: '#8a4500' },
    log: { label: 'Info', color: '#000000' },
};

const timeFormat = new Intl.DateTimeFormat('sr-Latn-RS', {
    timeZone: 'Europe/Belgrade',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
});

const LogsTab = () => {
    const [level, setLevel] = useState('');
    const { data: logs, error, loading, reload } = useAdminData(level ? `${LOGS_API}?level=${level}` : LOGS_API);

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 11, color: '#000000', textAlign: 'left' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <label className="win-label" style={{ marginBottom: 0 }} htmlFor="log-level">Prikaži:</label>
                <select id="log-level" className="win-input" style={{ width: 'auto' }} value={level} onChange={(e) => setLevel(e.target.value)}>
                    <option value="">Sve</option>
                    <option value="error">Greške</option>
                    <option value="warn">Upozorenja</option>
                    <option value="log">Info</option>
                </select>
                <button type="button" className="win-btn" onClick={reload} disabled={loading}>
                    {loading ? 'Učitavam…' : 'Osveži'}
                </button>
                <span>Poslednjih 200 zapisa. Čuvaju se 14 dana.</span>
            </div>

            {error && <p role="alert" style={{ margin: 0, color: '#a00000', fontWeight: 'bold' }}>{error}</p>}
            {logs?.length === 0 && !error && <p style={{ margin: 0 }}>Nema zapisa.</p>}

            {logs?.length > 0 && (
                <div className="overflow-x-auto" style={{ opacity: loading ? 0.5 : 1 }}>
                    <table className="win-table">
                        <thead>
                            <tr><th>Vreme</th><th>Nivo</th><th>Izvor</th><th>Poruka</th></tr>
                        </thead>
                        <tbody>
                            {logs.map((log) => (
                                <tr key={log.id} style={{ verticalAlign: 'top' }}>
                                    <td style={{ whiteSpace: 'nowrap' }}>{timeFormat.format(log.created_at)}</td>
                                    <td style={{ color: LEVELS[log.level]?.color, fontWeight: log.level === 'log' ? 'normal' : 'bold' }}>
                                        {LEVELS[log.level]?.label ?? log.level}
                                    </td>
                                    <td>{log.context}</td>
                                    <td style={{ overflowWrap: 'anywhere', minWidth: 220 }}>
                                        {log.message}
                                        {log.stack && (
                                            <details>
                                                <summary style={{ cursor: 'pointer' }}>Detalji</summary>
                                                <pre style={{ margin: '4px 0 0', whiteSpace: 'pre-wrap', fontSize: 10 }}>{log.stack}</pre>
                                            </details>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
};

export default LogsTab;
