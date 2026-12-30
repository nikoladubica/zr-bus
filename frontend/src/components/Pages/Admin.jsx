import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { CircleMarker, MapContainer, Marker, Pane, Polyline, Popup, TileLayer, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { Link, useNavigate } from 'react-router';
import L from 'leaflet';
import '../../admin.css';

import AccountTab from '../Elements/Admin/AccountTab';
import LogsTab from '../Elements/Admin/LogsTab';
import VisitsTab from '../Elements/Admin/VisitsTab';
import ToastContainer, { ToastProvider, useToast } from '../UI/Toast';
import { DEPARTURES_API, LINES_API, LINES_LOCATIONS_API, LINES_ROUTES, LOCATIONS_API, OSM_API, authFetch } from '../../utils/api';
import { position } from '../../utils/enums';
import { getDistance } from '../../utils/helpers';
import {
    OFF_ROUTE_M,
    applyStopReroute,
    chunkWaypoints,
    findStopStubs,
    joinChunks,
    matchStopsToRoute,
    orderedStops,
    planStopReroute,
    routeGuideWaypoints,
    stopsToWaypoints,
} from '../../utils/routeStops';
import { MIN_MOVE_M, finalOrder, fitScore, normalizeRef, parseRelationId, planOsmImport } from '../../utils/osmImport';
import useStore from '../../store/client/useStore';

// ─── shared helpers ────────────────────────────────────────────────────────────

const TABS = ['Linije', 'Stanice', 'Dodela stanica', 'Polasci', 'Rute', 'Posete', 'Dnevnik', 'Nalog'];

const DAY_TYPES = [
    { value: 'workday', label: 'Radni dan' },
    { value: 'saturday', label: 'Subota' },
    { value: 'sunday', label: 'Nedelja' },
];

const winInput = 'win-input';
const winLabel = 'win-label';
const winBtn = 'win-btn';
const winBtnDanger = 'win-btn win-btn-danger';
const winBtnSuccess = 'win-btn win-btn-success';

// ─── Modal wrapper ──────────────────────────────────────────────────────────────

const Modal = ({ title, onClose, children, wide = false }) =>
    createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className={`win-dialog flex flex-col w-full ${wide ? 'max-w-4xl' : 'max-w-lg'} max-h-[90vh]`}>
                <div className="win-titlebar">
                    <span>{title}</span>
                    <button onClick={onClose} className="win-close-btn">✕</button>
                </div>
                <div className="overflow-y-auto p-4 flex flex-col gap-3">
                    {children}
                </div>
            </div>
        </div>,
        document.body
    );

// ─── Map click handler for stop placement ──────────────────────────────────────

const MapClickHandler = ({ onMapClick }) => {
    useMapEvents({ click: (e) => onMapClick(e.latlng.lat, e.latlng.lng) });
    return null;
};

// ─── LINES TAB ─────────────────────────────────────────────────────────────────

const LinesTab = () => {
    const { addToast } = useToast();
    const [lines, setLines] = useState([]);
    const [loading, setLoading] = useState(false);
    const [modalOpen, setModalOpen] = useState(false);
    const [editTarget, setEditTarget] = useState(null);
    const [form, setForm] = useState({ number: '', lat_name: '', cyr_name: '', hex_color: '#ffffff', direction: '' });

    const fetchLines = useCallback(async () => {
        setLoading(true);
        const res = await fetch(LINES_API);
        const data = await res.json();
        setLines(data);
        setLoading(false);
    }, []);

    useEffect(() => { fetchLines(); }, [fetchLines]);

    const openCreate = () => {
        setEditTarget(null);
        setForm({ number: '', lat_name: '', cyr_name: '', hex_color: '#ffffff', direction: '' });
        setModalOpen(true);
    };

    const openEdit = (line) => {
        setEditTarget(line);
        setForm({ number: line.number, lat_name: line.lat_name, cyr_name: line.cyr_name, hex_color: line.hex_color ?? '#ffffff', direction: line.direction ?? '' });
        setModalOpen(true);
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Obrisati ovu liniju?')) return;
        const res = await authFetch(`${LINES_API}/${id}`, { method: 'DELETE' });
        if (res.ok) {
            addToast('Linija obrisana.', 'success');
            fetchLines();
        } else {
            addToast('Greška pri brisanju.', 'error');
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const body = { ...form, direction: form.direction || null };
        const url = editTarget ? `${LINES_API}/${editTarget.id}` : LINES_API;
        const method = editTarget ? 'PATCH' : 'POST';
        const res = await authFetch(url, { method, body: JSON.stringify(body) });
        if (res.ok) {
            addToast('Uspešno sačuvano!', 'success');
            setModalOpen(false);
            fetchLines();
        } else {
            const err = await res.json().catch(() => ({}));
            addToast(`Greška: ${err.message ?? res.status}`, 'error');
        }
    };

    const setField = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

    return (
        <>
            <div className="flex items-center justify-between mb-2">
                <span style={{ fontFamily: "Tahoma, 'MS Sans Serif', sans-serif", fontSize: 11 }}>{lines.length} linija</span>
                <button className={winBtn} onClick={openCreate}>+ Dodaj liniju</button>
            </div>

            {loading ? (
                <p style={{ fontFamily: "Tahoma, 'MS Sans Serif', sans-serif", fontSize: 11 }}>Učitavanje...</p>
            ) : (
                <div className="overflow-x-auto">
                    <table className="win-table">
                        <thead>
                            <tr>
                                <th>Br.</th>
                                <th>Latinični</th>
                                <th>Ćirilični</th>
                                <th>Boja</th>
                                <th>Smer</th>
                                <th></th>
                            </tr>
                        </thead>
                        <tbody>
                            {lines.map((l) => (
                                <tr key={l.id}>
                                    <td style={{ fontFamily: 'monospace' }}>{l.number}</td>
                                    <td>{l.lat_name}</td>
                                    <td>{l.cyr_name}</td>
                                    <td>
                                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                            <span style={{ width: 14, height: 14, borderRadius: 2, border: '1px solid #808080', backgroundColor: l.hex_color, display: 'inline-block' }} />
                                            <span style={{ fontFamily: 'monospace', fontSize: 10 }}>{l.hex_color}</span>
                                        </span>
                                    </td>
                                    <td>{l.direction ?? '-'}</td>
                                    <td>
                                        <span style={{ display: 'flex', gap: 2, justifyContent: 'flex-end' }}>
                                            <button className={winBtn} onClick={() => openEdit(l)}>Izmeni</button>
                                            <button className={winBtnDanger} onClick={() => handleDelete(l.id)}>Obriši</button>
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {modalOpen && (
                <Modal title={editTarget ? 'Izmeni liniju' : 'Nova linija'} onClose={() => setModalOpen(false)}>
                    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
                        <div>
                            <label className={winLabel}>Broj linije</label>
                            <input className={winInput} value={form.number} onChange={setField('number')} placeholder="npr. 4" required />
                        </div>
                        <div>
                            <label className={winLabel}>Latinični naziv</label>
                            <input className={winInput} value={form.lat_name} onChange={setField('lat_name')} placeholder="Centar - Šangaj" required />
                        </div>
                        <div>
                            <label className={winLabel}>Ćirilični naziv</label>
                            <input className={winInput} value={form.cyr_name} onChange={setField('cyr_name')} placeholder="Центар - Шангај" required />
                        </div>
                        <div>
                            <label className={winLabel}>Boja</label>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                <input type="color" style={{ height: 24, width: 40, cursor: 'pointer', border: '1px solid #808080', padding: 1 }} value={form.hex_color} onChange={setField('hex_color')} />
                                <input className={winInput} style={{ flex: 1 }} value={form.hex_color} onChange={setField('hex_color')} placeholder="#ffffff" />
                            </div>
                        </div>
                        <div>
                            <label className={winLabel}>Smer (opciono)</label>
                            <select className={winInput} value={form.direction} onChange={setField('direction')}>
                                <option value="">Bez smera</option>
                                <option value="A">A</option>
                                <option value="B">B</option>
                            </select>
                        </div>
                        <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end', paddingTop: 4 }}>
                            <button type="button" className={winBtn} onClick={() => setModalOpen(false)}>Otkaži</button>
                            <button type="submit" className={winBtnSuccess}>Sačuvaj</button>
                        </div>
                    </form>
                </Modal>
            )}
        </>
    );
};

// ─── ROUTES THROUGH STOPS (shared) ─────────────────────────────────────────────

const STOP_COLOR = '#2255cc';
const STOP_OFF_COLOR = '#e67e22';
const STOP_STUB_COLOR = '#c0392b';

const fmtMeters = (m) => (m == null ? '-' : `${Math.round(m)} m`);

// Road-following path through waypoints, via the backend's OpenRouteService proxy.
const generatePath = async (waypoints) => {
    const paths = [];
    for (const chunk of chunkWaypoints(waypoints)) {
        const res = await authFetch(`${LINES_ROUTES}/generate`, { method: 'POST', body: JSON.stringify({ coordinates: chunk }) });
        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            throw new Error(err.message ?? `HTTP ${res.status}`);
        }
        const data = await res.json();
        paths.push(data.route.coordinates);
    }
    return joinChunks(paths);
};

// Route legs one after another (a leg ends where the bus turns around) and join them.
const generateLegs = async (legs) => {
    const paths = [];
    for (const leg of legs) if (leg.length >= 2) paths.push(await generatePath(leg));
    if (!paths.length) throw new Error('Premalo tačaka za rutu.');
    return joinChunks(paths);
};

// Whole route through every stop. With an existing route, follow its streets (guide points)
// so the router does not pick its own shortcuts between stops.
const generateThroughStops = (stops, guideCoords) =>
    generateLegs(guideCoords?.length >= 2 ? routeGuideWaypoints(guideCoords, stops) : [stopsToWaypoints(stops)]);

// Re-route only the part of the route around the given stop positions (indexes into
// `stops`), keeping the rest of the hand-tuned geometry.
const rerouteAtStops = async (coords, stops, indexes) => {
    if (!indexes.length) throw new Error('Stanica nije na ovoj liniji.');
    let current = coords;
    const warnings = [];
    for (const index of indexes) {
        const plan = planStopReroute(current, stops, index);
        if (!plan) throw new Error('Ne mogu da odredim deo rute oko stanice.');
        if (plan.anchorOffset > OFF_ROUTE_M) {
            warnings.push(`susedne stanice su ${fmtMeters(plan.anchorOffset)} od stare rute`);
        }
        current = applyStopReroute(current, plan, await generateLegs(plan.legs));
    }
    return { coords: current, warnings };
};

const stopIndexes = (stops, locationId) =>
    stops.map((s, i) => (s.id === locationId ? i : -1)).filter((i) => i >= 0);

const StopMarkers = ({ stops, matches, stubs, onReroute, busyIndex }) => (
    <Pane name="admin-stops" style={{ zIndex: 640 }}>
        {stops.map((s, i) => {
            if (s.lat == null || s.lng == null) return null;
            const dist = matches?.[i]?.dist;
            const off = dist != null && dist > OFF_ROUTE_M;
            const stub = stubs?.includes(i);
            const status = stub ? ' - ruta ulazi i vraća se (slepi krak)' : off ? ' - van rute' : '';
            return (
                <CircleMarker
                    key={s.assignmentId ?? i}
                    center={[s.lat, s.lng]}
                    radius={7}
                    bubblingMouseEvents={false}
                    pathOptions={{ color: stub ? STOP_STUB_COLOR : off ? STOP_OFF_COLOR : STOP_COLOR, weight: 3, fillColor: '#ffffff', fillOpacity: 1 }}
                >
                    <Tooltip direction="top" offset={[0, -6]}>
                        {i + 1}. {s.lat_name}{dist != null ? ` · ${fmtMeters(dist)} od rute` : ''}{status}
                    </Tooltip>
                    {onReroute && (
                        <Popup>
                            <div style={{ fontSize: 11, fontFamily: "Tahoma, 'MS Sans Serif', sans-serif" }}>
                                <b>{i + 1}. {s.lat_name}</b>
                                <div>{dist != null ? `${fmtMeters(dist)} od rute${status}` : 'Nema rute za poređenje'}</div>
                                <button
                                    type="button"
                                    className={winBtn}
                                    style={{ marginTop: 6 }}
                                    disabled={busyIndex != null}
                                    onClick={() => onReroute(i)}
                                    title="Zameni samo deo rute između prethodne i sledeće stanice putanjom kroz ovu stanicu"
                                >
                                    {busyIndex === i ? 'Generišem…' : '🧭 Provedi rutu kroz ovu stanicu'}
                                </button>
                            </div>
                        </Popup>
                    )}
                </CircleMarker>
            );
        })}
    </Pane>
);

const STATUS_LABEL = {
    idle: '-',
    working: 'Generišem…',
    ready: '✓ spremno',
    saved: '✓ sačuvano',
    noroute: 'nema rutu',
};

// After a stop moves: list every line through it and regenerate their routes.
const StopRoutesModal = ({ stop, onClose }) => {
    const { addToast } = useToast();
    const [items, setItems] = useState(null);
    const [mode, setMode] = useState('local'); // 'local' | 'full'
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const all = await fetch(LINES_LOCATIONS_API).then((r) => r.json());
                const lineMap = new Map();
                for (const row of all) {
                    if (row.locations?.id === stop.id && row.lines) lineMap.set(row.lines.id, row.lines);
                }
                const lines = [...lineMap.values()].sort((a, b) =>
                    String(a.number).localeCompare(String(b.number), undefined, { numeric: true })
                    || String(a.direction ?? '').localeCompare(String(b.direction ?? '')));

                const loaded = await Promise.all(lines.map(async (line) => {
                    const [routes, ll] = await Promise.all([
                        fetch(`${LINES_ROUTES}/${line.id}`).then((r) => r.json()).catch(() => []),
                        fetch(`${LINES_LOCATIONS_API}/${line.id}`).then((r) => r.json()).catch(() => []),
                    ]);
                    const stops = orderedStops(ll);
                    const list = Array.isArray(routes) ? routes : [];
                    if (!list.length) {
                        return [{ key: `${line.id}-none`, line, route: null, stops, dist: null, checked: false, status: 'noroute' }];
                    }
                    return list.map((route) => {
                        const matches = matchStopsToRoute(route.route?.coordinates, stops);
                        const dists = stopIndexes(stops, stop.id).map((i) => matches[i]?.dist).filter((d) => d != null);
                        const dist = dists.length ? Math.max(...dists) : null;
                        return {
                            key: `${line.id}-${route.id}`,
                            line,
                            route,
                            stops,
                            dist,
                            checked: dist != null && dist > OFF_ROUTE_M,
                            status: 'idle',
                        };
                    });
                }));
                if (!cancelled) setItems(loaded.flat());
            } catch {
                if (!cancelled) {
                    setItems([]);
                    addToast('Greška pri učitavanju linija.', 'error');
                }
            }
        })();
        return () => { cancelled = true; };
    }, [stop.id, addToast]);

    const patch = (key, changes) => setItems((list) => list.map((it) => (it.key === key ? { ...it, ...changes } : it)));

    const changeMode = (next) => {
        setMode(next);
        setItems((list) => list.map((it) => (it.status === 'ready' || it.status === 'error'
            ? { ...it, status: 'idle', result: null, warnings: null, error: null }
            : it)));
    };

    const handleGenerate = async () => {
        setBusy(true);
        for (const it of items.filter((i) => i.checked && i.route && i.status !== 'saved')) {
            patch(it.key, { status: 'working', error: null, warnings: null });
            try {
                const old = it.route.route?.coordinates ?? [];
                const res = mode === 'local'
                    ? await rerouteAtStops(old, it.stops, stopIndexes(it.stops, stop.id))
                    : { coords: await generateThroughStops(it.stops, old), warnings: [] };
                const stubbed = findStopStubs(res.coords, it.stops).some((i) => it.stops[i].id === stop.id);
                const warnings = stubbed ? [...res.warnings, 'ruta ulazi do stanice i vraća se - proveri ulice'] : res.warnings;
                patch(it.key, { status: 'ready', result: res.coords, warnings });
            } catch (e) {
                patch(it.key, { status: 'error', error: e.message });
            }
        }
        setBusy(false);
    };

    const handleSave = async () => {
        setBusy(true);
        let saved = 0;
        for (const it of items.filter((i) => i.checked && i.status === 'ready')) {
            try {
                const res = await authFetch(`${LINES_ROUTES}/${it.route.id}`, {
                    method: 'PATCH',
                    body: JSON.stringify({ coordinates: it.result }),
                });
                if (!res.ok) {
                    const err = await res.json().catch(() => ({}));
                    throw new Error(err.message ?? `HTTP ${res.status}`);
                }
                saved++;
                patch(it.key, { status: 'saved' });
            } catch (e) {
                patch(it.key, { status: 'error', error: e.message });
            }
        }
        setBusy(false);
        if (saved) addToast(`Sačuvano ruta: ${saved}.`, 'success');
    };

    const checkedCount = items?.filter((i) => i.checked && i.route && i.status !== 'saved').length ?? 0;
    const readyCount = items?.filter((i) => i.checked && i.status === 'ready').length ?? 0;
    const lineLabel = (l) => `${l.number}${l.direction ? ` (${l.direction})` : ''} – ${l.lat_name}`;

    return (
        <Modal title={`Rute kroz stanicu: ${stop.lat_name}`} onClose={onClose}>
            {items === null ? (
                <p style={{ fontSize: 11, margin: 0 }}>Učitavanje linija…</p>
            ) : items.length === 0 ? (
                <p style={{ fontSize: 11, margin: 0 }}>Nijedna linija ne prolazi kroz ovu stanicu.</p>
            ) : (
                <>
                    <p style={{ fontSize: 11, margin: 0 }}>
                        Stanica je na {new Set(items.map((i) => i.line.id)).size} linija. Označene su rute koje su
                        od stanice udaljene više od {OFF_ROUTE_M} m.
                    </p>

                    <div className="overflow-x-auto">
                        <table className="win-table">
                            <thead><tr><th></th><th>Linija</th><th>Od rute</th><th>Status</th></tr></thead>
                            <tbody>
                                {items.map((it) => (
                                    <tr key={it.key}>
                                        <td>
                                            <input
                                                type="checkbox"
                                                checked={it.checked}
                                                disabled={busy || !it.route || it.status === 'saved'}
                                                onChange={(e) => patch(it.key, { checked: e.target.checked })}
                                            />
                                        </td>
                                        <td>
                                            <span style={{ display: 'inline-block', width: 8, height: 8, marginRight: 4, background: it.line.hex_color ?? '#888' }} />
                                            {lineLabel(it.line)}
                                        </td>
                                        <td style={{ color: it.dist > OFF_ROUTE_M ? '#b35900' : undefined, fontWeight: it.dist > OFF_ROUTE_M ? 'bold' : undefined }}>
                                            {fmtMeters(it.dist)}
                                        </td>
                                        <td style={{ fontSize: 10 }}>
                                            {it.status === 'error' ? <span style={{ color: '#a00000' }}>Greška: {it.error}</span> : STATUS_LABEL[it.status]}
                                            {it.warnings?.length ? <div style={{ color: '#b35900' }}>⚠ {it.warnings.join('; ')}</div> : null}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    <div style={{ fontSize: 11, display: 'flex', flexDirection: 'column', gap: 4 }}>
                        <label style={{ display: 'flex', gap: 6, alignItems: 'flex-start' }}>
                            <input type="radio" name="reroute-mode" checked={mode === 'local'} disabled={busy} onChange={() => changeMode('local')} />
                            <span><b>Samo deo oko stanice</b> (preporučeno) - menja rutu samo između prethodne i sledeće stanice, ostatak ostaje isti.</span>
                        </label>
                        <label style={{ display: 'flex', gap: 6, alignItems: 'flex-start' }}>
                            <input type="radio" name="reroute-mode" checked={mode === 'full'} disabled={busy} onChange={() => changeMode('full')} />
                            <span><b>Cela ruta kroz sve stanice</b> - pravi rutu iznova kroz sve stanice redom, prateći ulice postojeće rute.</span>
                        </label>
                    </div>

                    <div style={{ height: 260, border: '2px solid #808080', flexShrink: 0 }}>
                        <MapContainer center={[stop.lat, stop.lng]} zoom={15} style={{ height: '100%', width: '100%' }}>
                            <TileLayer url="https://tiles.stadiamaps.com/tiles/alidade_smooth_dark/{z}/{x}/{y}{r}.png" />
                            {items.filter((it) => it.route && it.checked).map((it) => (
                                <Polyline
                                    key={`old-${it.key}`}
                                    positions={(it.route.route?.coordinates ?? []).map(([lng, lat]) => [lat, lng])}
                                    pathOptions={{ color: '#999999', weight: 3, opacity: 0.8, dashArray: '6 6' }}
                                />
                            ))}
                            {items.filter((it) => it.checked && it.result).map((it) => (
                                <Polyline
                                    key={`new-${it.key}`}
                                    positions={it.result.map(([lng, lat]) => [lat, lng])}
                                    pathOptions={{ color: it.line.hex_color ?? DOT_COLOR, weight: 4 }}
                                />
                            ))}
                            <CircleMarker
                                center={[stop.lat, stop.lng]}
                                radius={8}
                                pathOptions={{ color: STOP_OFF_COLOR, weight: 3, fillColor: '#ffffff', fillOpacity: 1 }}
                            >
                                <Tooltip direction="top" offset={[0, -6]}>{stop.lat_name}</Tooltip>
                            </CircleMarker>
                        </MapContainer>
                    </div>
                    <p style={{ fontSize: 10, margin: 0, opacity: 0.75 }}>Isprekidano = stara ruta · puna linija = nova ruta (pregled pre čuvanja).</p>
                </>
            )}

            <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end', paddingTop: 4, flexWrap: 'wrap' }}>
                <button type="button" className={winBtn} onClick={onClose}>Zatvori</button>
                <button type="button" className={winBtn} style={{ fontWeight: 'bold' }} onClick={handleGenerate} disabled={busy || !checkedCount}>
                    {busy ? 'Radim…' : `🧭 Generiši izabrane (${checkedCount})`}
                </button>
                <button type="button" className={winBtnSuccess} onClick={handleSave} disabled={busy || !readyCount}>
                    Sačuvaj ({readyCount})
                </button>
            </div>
        </Modal>
    );
};

// ─── OPENSTREETMAP IMPORT ──────────────────────────────────────────────────────

// Coordinate changes larger than this are not applied by default: probably a different bay.
const OSM_AUTO_MOVE_M = 60;
const OSM_KIND = {
    keep: { label: 'postojeća', color: STOP_COLOR },
    reuse: { label: 'dodaje se (postojeća stanica)', color: '#138d75' },
    new: { label: 'nova stanica', color: '#1e8449' },
};

const FitBounds = ({ coords }) => {
    const map = useMap();
    useEffect(() => {
        if (coords?.length >= 2) map.fitBounds(coords.map(([lng, lat]) => [lat, lng]), { padding: [20, 20] });
    }, [coords, map]);
    return null;
};

const apiCall = async (url, method = 'GET', body) => {
    const res = await authFetch(url, { method, ...(body ? { body: JSON.stringify(body) } : {}) });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message ?? `HTTP ${res.status}`);
    }
    return res.json().catch(() => null);
};

const relationLabel = (r) => `${r.name ?? `${r.ref ?? '?'}: ${r.from ?? '?'} → ${r.to ?? '?'}`} (#${r.id})`;

const OsmImportModal = ({ line, existingRoutes, lineStops, onClose, onImported }) => {
    const { addToast } = useToast();
    const [known, setKnown] = useState({}); // id → summary
    const [details, setDetails] = useState({}); // id → full relation
    const [listError, setListError] = useState(null);
    const [locations, setLocations] = useState([]);
    const [primaryId, setPrimaryId] = useState('');
    const [secondId, setSecondId] = useState('');
    const [manual, setManual] = useState('');
    const [loading, setLoading] = useState('Tražim rute na OpenStreetMap-u…');
    const [coordChoice, setCoordChoice] = useState({}); // row index → bool (overrides default)
    const [removeChoice, setRemoveChoice] = useState({}); // extra line index → bool
    const [departures, setDepartures] = useState({}); // assignment id → count
    const [replaceRoute, setReplaceRoute] = useState(true);
    const [routeTarget, setRouteTarget] = useState(existingRoutes.length ? String(existingRoutes[0].id) : '');
    const [busy, setBusy] = useState(null);

    const fetchDetail = useCallback(async (id) => {
        const rel = await apiCall(`${OSM_API}/relations/${id}`);
        setDetails((d) => ({ ...d, [id]: rel }));
        setKnown((k) => {
            const next = { ...k, [id]: rel };
            for (const sib of rel.siblings ?? []) if (!next[sib.id]) next[sib.id] = sib;
            return next;
        });
        return rel;
    }, []);

    // On open: stations list, OSM routes in the area, and a suggestion by line number + fit.
    useEffect(() => {
        let cancelled = false;
        (async () => {
            fetch(LOCATIONS_API).then((r) => r.json()).then((d) => { if (!cancelled) setLocations(d); }).catch(() => {});
            let list = [];
            try {
                list = await apiCall(`${OSM_API}/relations`);
                if (cancelled) return;
                setKnown((k) => Object.fromEntries([...Object.entries(k), ...list.map((r) => [r.id, r])]));
            } catch (e) {
                if (!cancelled) setListError(e.message);
            }
            const candidates = list.filter((r) => normalizeRef(r.ref) === normalizeRef(line.number)).slice(0, 4);
            if (!candidates.length) { if (!cancelled) setLoading(null); return; }
            if (!cancelled) setLoading('Upoređujem OSM rute sa stanicama linije…');
            const rels = [];
            for (const c of candidates) {
                try { rels.push(await fetchDetail(c.id)); } catch { /* skip unreachable */ }
            }
            const combos = rels.map((r) => [r]);
            if (!line.direction) {
                for (const a of rels) for (const b of rels) if (a.id !== b.id) combos.push([a, b]);
            }
            let best = null;
            for (const combo of combos) {
                const score = fitScore(combo.flatMap((r) => r.stops), lineStops);
                if (!best || score > best.score) best = { combo, score };
            }
            if (cancelled) return;
            if (best) {
                setPrimaryId(String(best.combo[0].id));
                setSecondId(best.combo[1] ? String(best.combo[1].id) : '');
            }
            setLoading(null);
        })();
        return () => { cancelled = true; };
    }, [line, lineStops, fetchDetail]);

    const ensureDetail = async (id) => {
        if (!id || details[id]) return;
        setLoading('Učitavam rutu sa OpenStreetMap-a…');
        try { await fetchDetail(id); } catch (e) { addToast(`Greška: ${e.message}`, 'error'); }
        setLoading(null);
    };

    const choosePrimary = (id) => { setPrimaryId(id); setCoordChoice({}); setRemoveChoice({}); ensureDetail(id); };
    const chooseSecond = (id) => { setSecondId(id); setCoordChoice({}); setRemoveChoice({}); ensureDetail(id); };

    const loadManual = async () => {
        const id = parseRelationId(manual);
        if (!id) { addToast('Unesi ID relacije ili link sa openstreetmap.org/relation/…', 'error'); return; }
        setLoading('Učitavam rutu sa OpenStreetMap-a…');
        try {
            await fetchDetail(id);
            if (!primaryId) setPrimaryId(String(id)); else setSecondId(String(id));
            setCoordChoice({});
            setRemoveChoice({});
            setManual('');
        } catch (e) {
            addToast(`Greška: ${e.message}`, 'error');
        }
        setLoading(null);
    };

    const selected = useMemo(
        () => [primaryId, secondId].filter(Boolean).map((id) => details[id]).filter(Boolean),
        [primaryId, secondId, details],
    );
    const ready = selected.length > 0 && selected.length === [primaryId, secondId].filter(Boolean).length;
    const osmStops = useMemo(() => selected.flatMap((r) => r.stops), [selected]);
    const osmRoute = useMemo(() => joinChunks(selected.map((r) => r.route).filter((r) => r.length)), [selected]);
    const plan = useMemo(() => (ready ? planOsmImport(osmStops, lineStops, locations) : null), [ready, osmStops, lineStops, locations]);
    const fit = useMemo(() => (ready ? fitScore(osmStops, lineStops) : null), [ready, osmStops, lineStops]);
    const gaps = selected.reduce((n, r) => n + (r.gaps ?? 0), 0);

    // Departure counts for line stations OSM does not have (they cannot be removed if > 0).
    useEffect(() => {
        if (!plan) return undefined;
        let cancelled = false;
        (async () => {
            for (const { station } of plan.extras) {
                if (departures[station.assignmentId] != null) continue;
                // Unknown (-1) when the count cannot be read: such a station is never removed.
                const count = await authFetch(`${DEPARTURES_API}/${station.assignmentId}`)
                    .then((r) => (r.ok ? r.json() : null))
                    .then((list) => (Array.isArray(list) ? list.length : -1))
                    .catch(() => -1);
                if (cancelled) return;
                setDepartures((d) => ({ ...d, [station.assignmentId]: count }));
            }
        })();
        return () => { cancelled = true; };
    }, [plan]); // eslint-disable-line react-hooks/exhaustive-deps

    const updatesCoords = (row, k) => {
        if (row.kind === 'new' || row.moveM < MIN_MOVE_M) return false;
        return coordChoice[k] ?? row.moveM <= OSM_AUTO_MOVE_M;
    };
    const removes = (extra) => (departures[extra.station.assignmentId] ?? 1) === 0 && !!removeChoice[extra.index];

    const handleImport = async () => {
        if (!plan) return;
        const { rows, extras } = plan;
        if (!window.confirm(`Uvesti ${rows.length} stanica${replaceRoute ? ' i rutu' : ''} sa OpenStreetMap-a u liniju ${line.number}?`)) return;
        try {
            setBusy('Ažuriram koordinate stanica…');
            const patched = new Set();
            for (const [k, row] of rows.entries()) {
                if (!updatesCoords(row, k)) continue;
                const locId = row.kind === 'keep' ? row.station.id : row.location.id;
                if (patched.has(locId)) continue;
                await apiCall(`${LOCATIONS_API}/${locId}`, 'PATCH', { lat: row.osm.lat, lng: row.osm.lng });
                patched.add(locId);
            }

            setBusy('Dodajem nove stanice…');
            const newLocationId = {};
            for (const [k, row] of rows.entries()) {
                if (row.kind !== 'new') continue;
                const latName = row.osm.latName ?? row.osm.name ?? 'Nova stanica';
                const loc = await apiCall(LOCATIONS_API, 'POST', {
                    lat_name: latName,
                    cyr_name: row.osm.name ?? latName,
                    lat: row.osm.lat,
                    lng: row.osm.lng,
                });
                newLocationId[k] = loc.id;
            }

            setBusy('Uklanjam stanice kojih nema u OSM-u…');
            for (const extra of extras) {
                if (removes(extra)) await apiCall(`${LINES_LOCATIONS_API}/${extra.station.assignmentId}`, 'DELETE');
            }

            setBusy('Slažem redosled stanica…');
            const order = finalOrder(rows, extras, (extra) => !removes(extra));
            const items = [];
            for (const [pos, entry] of order.entries()) {
                let id;
                if (entry.extra) id = entry.extra.station.assignmentId;
                else if (entry.row.kind === 'keep') id = entry.row.station.assignmentId;
                else {
                    const k = rows.indexOf(entry.row);
                    const locationId = entry.row.kind === 'reuse' ? entry.row.location.id : newLocationId[k];
                    const created = await apiCall(LINES_LOCATIONS_API, 'POST', { line_id: line.id, location_id: locationId, stop_number: 1000 + pos });
                    id = created.id;
                }
                items.push({ id, stop_number: pos + 1 });
            }
            await apiCall(`${LINES_LOCATIONS_API}/reorder`, 'PATCH', { items });

            if (replaceRoute && osmRoute.length >= 2) {
                setBusy('Čuvam rutu…');
                if (routeTarget) await apiCall(`${LINES_ROUTES}/${routeTarget}`, 'PATCH', { coordinates: osmRoute });
                else await apiCall(LINES_ROUTES, 'POST', { lineId: line.id, coordinates: osmRoute });
            }
            addToast(`Uvezeno sa OpenStreetMap-a: ${rows.length} stanica${replaceRoute ? ' i ruta' : ''}.`, 'success');
            if (patched.size) addToast(`Pomereno stanica: ${patched.size}. Ako su i na drugim linijama, proveri njihove rute (Stanice → Rute).`, 'success');
            onImported();
            onClose();
        } catch (e) {
            addToast(`Uvoz prekinut: ${e.message}. Deo izmena je možda već sačuvan - proveri liniju.`, 'error');
        }
        setBusy(null);
    };

    const knownList = Object.values(known).sort((a, b) =>
        String(a.ref ?? '').localeCompare(String(b.ref ?? ''), 'sr', { numeric: true }) || String(a.name ?? '').localeCompare(String(b.name ?? ''), 'sr'));
    const sameRef = knownList.filter((r) => normalizeRef(r.ref) === normalizeRef(line.number));
    const otherRef = knownList.filter((r) => normalizeRef(r.ref) !== normalizeRef(line.number));
    const relationOptions = (exclude) => (
        <>
            {sameRef.length > 0 && (
                <optgroup label={`Linija ${line.number}`}>
                    {sameRef.filter((r) => String(r.id) !== exclude).map((r) => <option key={r.id} value={r.id}>{relationLabel(r)}</option>)}
                </optgroup>
            )}
            {otherRef.length > 0 && (
                <optgroup label="Ostale">
                    {otherRef.filter((r) => String(r.id) !== exclude).map((r) => <option key={r.id} value={r.id}>{relationLabel(r)}</option>)}
                </optgroup>
            )}
        </>
    );
    const oldRoutes = existingRoutes.map((r) => (r.route?.coordinates ?? []).map(([lng, lat]) => [lat, lng]));
    const color = line.hex_color ?? DOT_COLOR;

    return (
        <Modal title={`Uvezi iz OpenStreetMap - linija ${line.number}${line.direction ? ` (${line.direction})` : ''}`} onClose={busy ? () => {} : onClose} wide>
            <div style={{ fontSize: 11, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                    <label className={winLabel} style={{ marginBottom: 0 }}>OSM ruta:</label>
                    <select className="win-input" style={{ width: 'auto', flex: 1, minWidth: 260 }} value={primaryId} disabled={!!busy} onChange={(e) => choosePrimary(e.target.value)}>
                        <option value="">- Izaberi -</option>
                        {relationOptions(secondId)}
                    </select>
                </div>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                    <label className={winLabel} style={{ marginBottom: 0 }} title="Za linije koje u bazi idu tamo i nazad: druga OSM ruta se nadovezuje na prvu">+ nastavak:</label>
                    <select className="win-input" style={{ width: 'auto', flex: 1, minWidth: 260 }} value={secondId} disabled={!!busy || !primaryId} onChange={(e) => chooseSecond(e.target.value)}>
                        <option value="">- Bez nastavka -</option>
                        {relationOptions(primaryId)}
                    </select>
                </div>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                    <label className={winLabel} style={{ marginBottom: 0 }}>ili ID / link:</label>
                    <input className={winInput} style={{ flex: 1, minWidth: 200 }} value={manual} disabled={!!busy}
                        onChange={(e) => setManual(e.target.value)} placeholder="https://www.openstreetmap.org/relation/16195885" />
                    <button type="button" className={winBtn} onClick={loadManual} disabled={!!busy || !manual.trim()}>Učitaj</button>
                </div>
                {listError && <div style={{ color: '#a00000' }}>⚠ {listError}</div>}
                {loading && <div>{loading}</div>}

                {plan && (
                    <>
                        <div>
                            Poklapanje sa trenutnim stanicama linije: <b style={{ color: fit < 0.6 ? '#a00000' : undefined }}>{Math.round(fit * 100)}%</b>
                            {fit < 0.6 && ' - OSM ruta se dosta razlikuje; proveri smer i nastavak.'}
                            {gaps > 0 && <span style={{ color: '#a00000' }}> · ⚠ OSM ruta ima {gaps} prekid(a) - putanja može imati skokove.</span>}
                        </div>

                        <div style={{ height: 280, border: '2px solid #808080', flexShrink: 0 }}>
                            <MapContainer center={[position.lat, position.lng]} zoom={13} style={{ height: '100%', width: '100%' }}>
                                <TileLayer url="https://tiles.stadiamaps.com/tiles/alidade_smooth_dark/{z}/{x}/{y}{r}.png" />
                                <FitBounds coords={osmRoute} />
                                {oldRoutes.map((pts, i) => (
                                    <Polyline key={`old-${i}`} positions={pts} pathOptions={{ color: '#999999', weight: 3, opacity: 0.8, dashArray: '6 6' }} />
                                ))}
                                <Polyline positions={osmRoute.map(([lng, lat]) => [lat, lng])} pathOptions={{ color, weight: 4 }} />
                                {plan.extras.map(({ station }) => (
                                    <CircleMarker key={`x-${station.assignmentId}`} center={[station.lat, station.lng]} radius={6}
                                        pathOptions={{ color: STOP_STUB_COLOR, weight: 3, fillColor: '#ffffff', fillOpacity: 1 }}>
                                        <Tooltip>{station.lat_name} - nema je u OSM ruti</Tooltip>
                                    </CircleMarker>
                                ))}
                                {plan.rows.map((row, k) => (
                                    <CircleMarker key={`r-${k}`} center={[row.osm.lat, row.osm.lng]} radius={7}
                                        pathOptions={{ color: OSM_KIND[row.kind].color, weight: 3, fillColor: '#ffffff', fillOpacity: 1 }}>
                                        <Tooltip>{k + 1}. {row.osm.latName} - {OSM_KIND[row.kind].label}</Tooltip>
                                    </CircleMarker>
                                ))}
                            </MapContainer>
                        </div>
                        <div style={{ opacity: 0.75 }}>Isprekidano = trenutna ruta · puna linija = OSM ruta · crveni krugovi = stanice linije kojih nema u OSM-u.</div>

                        <div className="overflow-x-auto" style={{ maxHeight: 260, overflowY: 'auto' }}>
                            <table className="win-table">
                                <thead><tr><th>#</th><th>OSM stanica</th><th>U bazi</th><th>Pomeraj</th><th title="Postavi koordinate stanice na OSM položaj">Koord.</th></tr></thead>
                                <tbody>
                                    {plan.rows.map((row, k) => (
                                        <tr key={k}>
                                            <td>{k + 1}</td>
                                            <td>{row.osm.latName}{row.osm.name && row.osm.name !== row.osm.latName ? <span style={{ opacity: 0.6 }}> · {row.osm.name}</span> : null}</td>
                                            <td style={{ color: OSM_KIND[row.kind].color }}>
                                                {row.kind === 'keep' ? row.station.lat_name : row.kind === 'reuse' ? `${row.location.lat_name} (dodaje se)` : 'nova stanica'}
                                            </td>
                                            <td style={{ color: row.moveM > OSM_AUTO_MOVE_M ? '#b35900' : undefined, fontWeight: row.moveM > OSM_AUTO_MOVE_M ? 'bold' : undefined }}>
                                                {row.kind === 'new' ? '-' : fmtMeters(row.moveM)}
                                            </td>
                                            <td>
                                                {row.kind !== 'new' && row.moveM >= MIN_MOVE_M && (
                                                    <input type="checkbox" checked={updatesCoords(row, k)} disabled={!!busy}
                                                        onChange={(e) => setCoordChoice((c) => ({ ...c, [k]: e.target.checked }))} />
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {plan.extras.length > 0 && (
                            <div>
                                <b>Stanice linije kojih nema u OSM ruti ({plan.extras.length})</b> - ostaju na svom mestu u redosledu ako ih ne ukloniš:
                                <table className="win-table" style={{ marginTop: 4 }}>
                                    <thead><tr><th>Stanica</th><th>Polasci</th><th>Ukloni sa linije</th></tr></thead>
                                    <tbody>
                                        {plan.extras.map((extra) => {
                                            const count = departures[extra.station.assignmentId];
                                            return (
                                                <tr key={extra.station.assignmentId}>
                                                    <td>{extra.index + 1}. {extra.station.lat_name}</td>
                                                    <td>{count == null ? '…' : count < 0 ? '?' : count}</td>
                                                    <td>
                                                        <input type="checkbox" disabled={!!busy || count !== 0} checked={removes(extra)}
                                                            title={count > 0 ? 'Ima polaske - ne može se ukloniti ovde' : count < 0 ? 'Broj polazaka nije učitan' : ''}
                                                            onChange={(e) => setRemoveChoice((c) => ({ ...c, [extra.index]: e.target.checked }))} />
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                            <label style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                                <input type="checkbox" checked={replaceRoute} disabled={!!busy} onChange={(e) => setReplaceRoute(e.target.checked)} />
                                Sačuvaj OSM putanju kao rutu linije ({fmtDistance(pathLength(osmRoute.map(([lng, lat]) => ({ lat, lng }))))})
                            </label>
                            {replaceRoute && (
                                <select className="win-input" style={{ width: 'auto' }} value={routeTarget} disabled={!!busy} onChange={(e) => setRouteTarget(e.target.value)}>
                                    <option value="">- Nova ruta -</option>
                                    {existingRoutes.map((r) => <option key={r.id} value={r.id}>Zameni rutu #{r.id}</option>)}
                                </select>
                            )}
                        </div>
                        <div style={{ opacity: 0.75 }}>
                            Postojeće stanice linije ostaju (sa svojim polascima); nove se dodaju, redosled se slaže po OSM-u.
                            Nove stanice dobijaju naziv iz OSM-a. Podaci © OpenStreetMap contributors (ODbL).
                        </div>
                    </>
                )}
            </div>

            <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end', paddingTop: 4, alignItems: 'center' }}>
                {busy && <span style={{ fontSize: 11, marginRight: 'auto' }}>{busy}</span>}
                <button type="button" className={winBtn} onClick={onClose} disabled={!!busy}>Otkaži</button>
                <button type="button" className={winBtnSuccess} onClick={handleImport} disabled={!!busy || !plan}>🌍 Uvezi</button>
            </div>
        </Modal>
    );
};

// ─── STOPS TAB ─────────────────────────────────────────────────────────────────

const StopsTab = () => {
    const { addToast } = useToast();
    const [stops, setStops] = useState([]);
    const [loading, setLoading] = useState(false);
    const [modalOpen, setModalOpen] = useState(false);
    const [editTarget, setEditTarget] = useState(null);
    const [form, setForm] = useState({ lat_name: '', cyr_name: '', lat: '', lng: '' });
    const [lines, setLines] = useState([]);
    const [filterLineId, setFilterLineId] = useState('');
    const [filteredLocationIds, setFilteredLocationIds] = useState(null);
    const [routesFor, setRoutesFor] = useState(null);

    const fetchStops = useCallback(async () => {
        setLoading(true);
        const res = await fetch(LOCATIONS_API);
        const data = await res.json();
        setStops(data);
        setLoading(false);
    }, []);

    useEffect(() => { fetchStops(); }, [fetchStops]);

    useEffect(() => {
        fetch(LINES_API)
            .then(r => r.json())
            .then(setLines);
    }, []);

    useEffect(() => {
        if (!filterLineId) {
            setFilteredLocationIds(null);
            return;
        }
        fetch(`${LINES_LOCATIONS_API}/${filterLineId}`)
            .then(r => r.json())
            .then(data => {
                const ids = new Set(data.map(item => item.locations?.id));
                setFilteredLocationIds(ids);
            });
    }, [filterLineId]);

    const filteredStops = filteredLocationIds === null
        ? stops
        : stops.filter(s => filteredLocationIds.has(s.id));

    const openCreate = () => {
        setEditTarget(null);
        setForm({ lat_name: '', cyr_name: '', lat: '', lng: '' });
        setModalOpen(true);
    };

    const openEdit = (stop) => {
        setEditTarget(stop);
        setForm({ lat_name: stop.lat_name, cyr_name: stop.cyr_name, lat: stop.lat ?? '', lng: stop.lng ?? '' });
        setModalOpen(true);
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Obrisati ovu stanicu?')) return;
        const res = await authFetch(`${LOCATIONS_API}/${id}`, { method: 'DELETE' });
        if (res.ok) {
            addToast('Stanica obrisana.', 'success');
            fetchStops();
        } else {
            addToast('Greška pri brisanju.', 'error');
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const body = {
            lat_name: form.lat_name,
            cyr_name: form.cyr_name,
            lat: form.lat !== '' ? parseFloat(form.lat) : undefined,
            lng: form.lng !== '' ? parseFloat(form.lng) : undefined,
        };
        const url = editTarget ? `${LOCATIONS_API}/${editTarget.id}` : LOCATIONS_API;
        const method = editTarget ? 'PATCH' : 'POST';
        const res = await authFetch(url, { method, body: JSON.stringify(body) });
        if (res.ok) {
            addToast('Uspešno sačuvano!', 'success');
            setModalOpen(false);
            fetchStops();
            const moved = editTarget
                && body.lat != null && body.lng != null
                && (Number(editTarget.lat) !== body.lat || Number(editTarget.lng) !== body.lng);
            if (moved) setRoutesFor({ ...editTarget, ...body });
        } else {
            const err = await res.json().catch(() => ({}));
            addToast(`Greška: ${err.message ?? res.status}`, 'error');
        }
    };

    const setField = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

    const handleMapClick = useCallback((lat, lng) => {
        setForm((f) => ({ ...f, lat: lat.toFixed(6), lng: lng.toFixed(6) }));
    }, []);

    const markerPos = useMemo(() => {
        const lat = parseFloat(form.lat);
        const lng = parseFloat(form.lng);
        return !isNaN(lat) && !isNaN(lng) ? [lat, lng] : null;
    }, [form.lat, form.lng]);

    return (
        <>
            <div className="flex items-center justify-between mb-2">
                <span style={{ fontFamily: "Tahoma, 'MS Sans Serif', sans-serif", fontSize: 11 }}>
                    {filteredLocationIds !== null ? `${filteredStops.length} / ${stops.length} stanica` : `${stops.length} stanica`}
                </span>
                <button className={winBtn} onClick={openCreate}>+ Dodaj stanicu</button>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                <label className={winLabel} style={{ marginBottom: 0 }}>Filtriraj po liniji:</label>
                <select
                    className="win-input"
                    style={{ width: 'auto' }}
                    value={filterLineId}
                    onChange={e => setFilterLineId(e.target.value)}
                >
                    <option value="">- Sve stanice -</option>
                    {lines.map(l => (
                        <option key={l.id} value={l.id}>{l.number} – {l.lat_name}</option>
                    ))}
                </select>
            </div>

            {loading ? (
                <p style={{ fontFamily: "Tahoma, 'MS Sans Serif', sans-serif", fontSize: 11 }}>Učitavanje...</p>
            ) : (
                <div className="overflow-x-auto">
                    <table className="win-table">
                        <thead>
                            <tr>
                                <th>ID</th>
                                <th>Latinični</th>
                                <th>Ćirilični</th>
                                <th>Lat</th>
                                <th>Lng</th>
                                <th></th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredStops.map((s) => (
                                <tr key={s.id}>
                                    <td style={{ fontFamily: 'monospace', fontSize: 10 }}>{s.id}</td>
                                    <td>{s.lat_name}</td>
                                    <td>{s.cyr_name}</td>
                                    <td style={{ fontFamily: 'monospace', fontSize: 10 }}>{s.lat ?? '-'}</td>
                                    <td style={{ fontFamily: 'monospace', fontSize: 10 }}>{s.lng ?? '-'}</td>
                                    <td>
                                        <span style={{ display: 'flex', gap: 2, justifyContent: 'flex-end' }}>
                                            <button className={winBtn} onClick={() => openEdit(s)}>Izmeni</button>
                                            <button
                                                className={winBtn}
                                                onClick={() => setRoutesFor(s)}
                                                disabled={s.lat == null || s.lng == null}
                                                title="Generiši ponovo rute linija koje prolaze kroz ovu stanicu"
                                            >
                                                Rute
                                            </button>
                                            <button className={winBtnDanger} onClick={() => handleDelete(s.id)}>Obriši</button>
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {modalOpen && (
                <Modal title={editTarget ? 'Izmeni stanicu' : 'Nova stanica'} onClose={() => setModalOpen(false)}>
                    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
                        <div>
                            <label className={winLabel}>Latinični naziv</label>
                            <input className={winInput} value={form.lat_name} onChange={setField('lat_name')} placeholder="Trg slobode" required />
                        </div>
                        <div>
                            <label className={winLabel}>Ćirilični naziv</label>
                            <input className={winInput} value={form.cyr_name} onChange={setField('cyr_name')} placeholder="Трг слободе" required />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className={winLabel}>Geografska širina</label>
                                <input className={winInput} value={form.lat} onChange={setField('lat')} placeholder="45.380324" />
                            </div>
                            <div>
                                <label className={winLabel}>Geografska dužina</label>
                                <input className={winInput} value={form.lng} onChange={setField('lng')} placeholder="20.390627" />
                            </div>
                        </div>
                        <div>
                            <label className={winLabel}>Klikni na mapi za koordinate</label>
                            <div style={{ height: 260, border: '2px solid #808080' }}>
                                <MapContainer
                                    center={markerPos ?? [position.lat, position.lng]}
                                    zoom={14}
                                    style={{ height: '100%', width: '100%' }}
                                    zoomControl={true}
                                >
                                    <TileLayer url="https://tiles.stadiamaps.com/tiles/alidade_smooth_dark/{z}/{x}/{y}{r}.png" />
                                    <MapClickHandler onMapClick={handleMapClick} />
                                    {markerPos && <Marker position={markerPos} />}
                                </MapContainer>
                            </div>
                        </div>
                        <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end', paddingTop: 4 }}>
                            <button type="button" className={winBtn} onClick={() => setModalOpen(false)}>Otkaži</button>
                            <button type="submit" className={winBtnSuccess}>Sačuvaj</button>
                        </div>
                    </form>
                </Modal>
            )}

            {routesFor && <StopRoutesModal stop={routesFor} onClose={() => setRoutesFor(null)} />}
        </>
    );
};

// ─── ASSIGNMENTS TAB ───────────────────────────────────────────────────────────

const AssignmentsTab = () => {
    const { addToast } = useToast();
    const [lines, setLines] = useState([]);
    const [allStops, setAllStops] = useState([]);
    const [selectedLineId, setSelectedLineId] = useState('');
    const [assignments, setAssignments] = useState([]);
    const [loadingAssignments, setLoadingAssignments] = useState(false);
    const [addStopId, setAddStopId] = useState('');

    useEffect(() => {
        fetch(LINES_API).then((r) => r.json()).then(setLines);
        fetch(LOCATIONS_API).then((r) => r.json()).then(setAllStops);
    }, []);

    const fetchAssignments = useCallback(async (lineId) => {
        if (!lineId) { setAssignments([]); return; }
        setLoadingAssignments(true);
        const res = await fetch(`${LINES_LOCATIONS_API}/${lineId}`);
        const data = await res.json();
        const sorted = [...data].sort((a, b) => a.stop_number - b.stop_number);
        setAssignments(sorted);
        setLoadingAssignments(false);
    }, []);

    useEffect(() => { fetchAssignments(selectedLineId); }, [selectedLineId, fetchAssignments]);

    const handleReorder = useCallback(async (index, direction) => {
        const next = [...assignments];
        const swapIndex = index + direction;
        if (swapIndex < 0 || swapIndex >= next.length) return;

        const tmp = next[index].stop_number;
        next[index] = { ...next[index], stop_number: next[swapIndex].stop_number };
        next[swapIndex] = { ...next[swapIndex], stop_number: tmp };
        next.sort((a, b) => a.stop_number - b.stop_number);
        setAssignments(next);

        const items = next.map((a) => ({ id: a.id, stop_number: a.stop_number }));
        const res = await authFetch(`${LINES_LOCATIONS_API}/reorder`, {
            method: 'PATCH',
            body: JSON.stringify({ items }),
        });
        if (!res.ok) {
            addToast('Greška pri reorderovanju.', 'error');
            fetchAssignments(selectedLineId);
        }
    }, [assignments, selectedLineId, fetchAssignments, addToast]);

    const handleRemove = async (id) => {
        if (!window.confirm('Ukloniti stanicu sa linije?')) return;
        const res = await authFetch(`${LINES_LOCATIONS_API}/${id}`, { method: 'DELETE' });
        if (res.ok) {
            addToast('Stanica uklonjena.', 'success');
            fetchAssignments(selectedLineId);
        } else {
            addToast('Greška pri uklanjanju.', 'error');
        }
    };

    const handleAdd = async () => {
        if (!addStopId || !selectedLineId) return;
        const maxStop = assignments.reduce((m, a) => Math.max(m, a.stop_number), 0);
        const res = await authFetch(LINES_LOCATIONS_API, {
            method: 'POST',
            body: JSON.stringify({ line_id: parseInt(selectedLineId), location_id: parseInt(addStopId), stop_number: maxStop + 1 }),
        });
        if (res.ok) {
            addToast('Stanica dodata.', 'success');
            setAddStopId('');
            fetchAssignments(selectedLineId);
        } else {
            addToast('Greška pri dodavanju.', 'error');
        }
    };

    const assignedIds = useMemo(() => new Set(assignments.map((a) => a.locations?.id)), [assignments]);

    return (
        <div className="flex flex-col gap-3">
            <div>
                <label className={winLabel}>Odaberi liniju</label>
                <select className={winInput} value={selectedLineId} onChange={(e) => setSelectedLineId(e.target.value)}>
                    <option value="">- izaberi liniju -</option>
                    {lines.map((l) => (
                        <option key={l.id} value={l.id}>{l.number} - {l.lat_name}</option>
                    ))}
                </select>
            </div>

            {selectedLineId && (
                <>
                    {loadingAssignments ? (
                        <p style={{ fontFamily: "Tahoma, 'MS Sans Serif', sans-serif", fontSize: 11 }}>Učitavanje...</p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="win-table">
                                <thead>
                                    <tr>
                                        <th>Br.</th>
                                        <th>Stanica</th>
                                        <th></th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {assignments.map((a, i) => (
                                        <tr key={a.id}>
                                            <td style={{ fontFamily: 'monospace', fontSize: 10, width: 40 }}>{a.stop_number}</td>
                                            <td>{a.locations?.lat_name}</td>
                                            <td>
                                                <span style={{ display: 'flex', gap: 2, justifyContent: 'flex-end' }}>
                                                    <button className={winBtn} onClick={() => handleReorder(i, -1)} disabled={i === 0}>↑</button>
                                                    <button className={winBtn} onClick={() => handleReorder(i, 1)} disabled={i === assignments.length - 1}>↓</button>
                                                    <button className={winBtnDanger} onClick={() => handleRemove(a.id)}>Ukloni</button>
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}

                    <div className="win-panel" style={{ padding: 6, display: 'flex', gap: 6, alignItems: 'flex-end' }}>
                        <div style={{ flex: 1 }}>
                            <label className={winLabel}>Dodaj stanicu na liniju</label>
                            <select className={winInput} value={addStopId} onChange={(e) => setAddStopId(e.target.value)}>
                                <option value="">- izaberi stanicu -</option>
                                {allStops.filter((s) => !assignedIds.has(s.id)).map((s) => (
                                    <option key={s.id} value={s.id}>{s.lat_name}</option>
                                ))}
                            </select>
                        </div>
                        <button className={winBtnSuccess} onClick={handleAdd}>Dodaj</button>
                    </div>
                </>
            )}
        </div>
    );
};

// ─── DEPARTURES TAB ────────────────────────────────────────────────────────────

const DeparturesTab = () => {
    const { addToast } = useToast();
    const [lines, setLines] = useState([]);
    const [assignments, setAssignments] = useState([]);
    const [departures, setDepartures] = useState([]);
    const [selectedLineId, setSelectedLineId] = useState('');
    const [selectedAssignmentId, setSelectedAssignmentId] = useState('');
    const [dayType, setDayType] = useState('workday');
    const [loading, setLoading] = useState(false);
    const [newTime, setNewTime] = useState('');
    const [bulkText, setBulkText] = useState('');

    useEffect(() => {
        fetch(LINES_API).then((r) => r.json()).then(setLines);
    }, []);

    useEffect(() => {
        if (!selectedLineId) { setAssignments([]); setSelectedAssignmentId(''); return; }
        fetch(`${LINES_LOCATIONS_API}/${selectedLineId}`)
            .then((r) => r.json())
            .then((data) => {
                const sorted = [...data].sort((a, b) => a.stop_number - b.stop_number);
                setAssignments(sorted);
                setSelectedAssignmentId('');
            });
    }, [selectedLineId]);

    const fetchDepartures = useCallback(async () => {
        if (!selectedAssignmentId) { setDepartures([]); return; }
        setLoading(true);
        const res = await fetch(`${DEPARTURES_API}/${selectedAssignmentId}`);
        const data = await res.json();
        const filtered = data.filter((d) => d.day_type === dayType);
        filtered.sort((a, b) => a.departure.localeCompare(b.departure));
        setDepartures(filtered);
        setLoading(false);
    }, [selectedAssignmentId, dayType]);

    useEffect(() => { fetchDepartures(); }, [fetchDepartures]);

    const handleAdd = async () => {
        if (!newTime || !selectedAssignmentId) return;
        const res = await authFetch(DEPARTURES_API, {
            method: 'POST',
            body: JSON.stringify({ lines_locations_id: parseInt(selectedAssignmentId), departure: newTime, day_type: dayType }),
        });
        if (res.ok) {
            addToast('Polazak dodat.', 'success');
            setNewTime('');
            fetchDepartures();
        } else {
            addToast('Greška pri dodavanju.', 'error');
        }
    };

    const handleBulkImport = async () => {
        if (!bulkText.trim() || !selectedAssignmentId) return;
        const departures = bulkText
            .split(/[\n,\s]+/)
            .map((t) => t.trim())
            .filter((t) => /^\d{1,2}:\d{2}$/.test(t));
        if (departures.length === 0) { addToast('Nisu pronađeni ispravni polasci.', 'error'); return; }
        const res = await authFetch(`${DEPARTURES_API}/bulk`, {
            method: 'POST',
            body: JSON.stringify({ lines_locations_id: parseInt(selectedAssignmentId), departures, day_type: dayType }),
        });
        if (res.ok) {
            addToast(`Uvezeno ${departures.length} polazaka.`, 'success');
            setBulkText('');
            fetchDepartures();
        } else {
            addToast('Greška pri uvozu.', 'error');
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Obrisati ovaj polazak?')) return;
        const res = await authFetch(`${DEPARTURES_API}/${id}`, { method: 'DELETE' });
        if (res.ok) {
            addToast('Polazak obrisan.', 'success');
            fetchDepartures();
        } else {
            addToast('Greška pri brisanju.', 'error');
        }
    };

    const handleDeleteAll = async () => {
        if (!selectedAssignmentId) return;
        if (!window.confirm(`Obrisati SVE polaske za ovu stanicu (${DAY_TYPES.find((d) => d.value === dayType)?.label})?`)) return;
        const res = await authFetch(`${DEPARTURES_API}/by-lines-location/${selectedAssignmentId}`, { method: 'DELETE' });
        if (res.ok) {
            addToast('Svi polasci obrisani.', 'success');
            fetchDepartures();
        } else {
            addToast('Greška pri brisanju.', 'error');
        }
    };

    return (
        <div className="flex flex-col gap-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                    <label className={winLabel}>Linija</label>
                    <select className={winInput} value={selectedLineId} onChange={(e) => setSelectedLineId(e.target.value)}>
                        <option value="">- izaberi liniju -</option>
                        {lines.map((l) => (
                            <option key={l.id} value={l.id}>{l.number} - {l.lat_name}</option>
                        ))}
                    </select>
                </div>
                <div>
                    <label className={winLabel}>Stanica</label>
                    <select className={winInput} value={selectedAssignmentId} onChange={(e) => setSelectedAssignmentId(e.target.value)} disabled={!selectedLineId}>
                        <option value="">- izaberi stanicu -</option>
                        {assignments.map((a) => (
                            <option key={a.id} value={a.id}>{a.stop_number}. {a.locations?.lat_name}</option>
                        ))}
                    </select>
                </div>
            </div>

            {selectedAssignmentId && (
                <>
                    <div style={{ display: 'flex', gap: 2 }}>
                        {DAY_TYPES.map((dt) => (
                            <button
                                key={dt.value}
                                className={winBtn}
                                style={dayType === dt.value ? { fontWeight: 'bold', borderTop: '2px solid #808080', borderLeft: '2px solid #808080', borderRight: '2px solid #ffffff', borderBottom: '2px solid #ffffff' } : {}}
                                onClick={() => setDayType(dt.value)}
                            >
                                {dt.label}
                            </button>
                        ))}
                    </div>

                    {loading ? (
                        <p style={{ fontFamily: "Tahoma, 'MS Sans Serif', sans-serif", fontSize: 11 }}>Učitavanje...</p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="win-table">
                                <thead>
                                    <tr>
                                        <th>Vreme</th>
                                        <th></th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {departures.map((d) => (
                                        <tr key={d.id}>
                                            <td style={{ fontFamily: 'monospace' }}>{d.departure}</td>
                                            <td style={{ textAlign: 'right' }}>
                                                <button className={winBtnDanger} onClick={() => handleDelete(d.id)}>Obriši</button>
                                            </td>
                                        </tr>
                                    ))}
                                    {departures.length === 0 && (
                                        <tr>
                                            <td colSpan={2} style={{ textAlign: 'center', padding: '12px 6px', color: '#808080' }}>Nema polazaka za ovaj dan.</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    )}

                    <div className="win-panel" style={{ padding: 6, display: 'flex', gap: 6, alignItems: 'flex-end' }}>
                        <div>
                            <label className={winLabel}>Dodaj polazak</label>
                            <input
                                type="time"
                                className={winInput}
                                value={newTime}
                                onChange={(e) => setNewTime(e.target.value)}
                            />
                        </div>
                        <button className={winBtnSuccess} onClick={handleAdd}>Dodaj</button>
                    </div>

                    <div className="win-panel" style={{ padding: 6, display: 'flex', flexDirection: 'column', gap: 4 }}>
                        <label className={winLabel}>Bulk uvoz (jedno vreme po liniji ili razmakom/zarezom)</label>
                        <textarea
                            className={winInput}
                            style={{ height: 80, resize: 'none' }}
                            value={bulkText}
                            onChange={(e) => setBulkText(e.target.value)}
                            placeholder={'06:00\n06:30\n07:00'}
                        />
                        <div style={{ display: 'flex', gap: 4 }}>
                            <button className={winBtnSuccess} onClick={handleBulkImport}>Uvezi</button>
                        </div>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                        <button className={winBtnDanger} onClick={handleDeleteAll}>
                            Obriši sve polaske za {DAY_TYPES.find((d) => d.value === dayType)?.label}
                        </button>
                    </div>
                </>
            )}
        </div>
    );
};

// ─── Root Admin component ───────────────────────────────────────────────────────

// ─── ROUTES TAB ────────────────────────────────────────────────────────────────

const DOT_COLOR = '#c0392b';
const END_COLOR = '#0a7d2c';
const EXISTING_COLOR = '#2255cc';

const makeDot = (color) =>
    L.divIcon({
        className: 'route-dot',
        html: `<div style="width:12px;height:12px;border-radius:50%;background:${color};border:2px solid #fff;box-shadow:0 0 3px rgba(0,0,0,.7)"></div>`,
        iconSize: [16, 16],
        iconAnchor: [8, 8],
    });
const midDot = makeDot(DOT_COLOR);
const endDot = makeDot(END_COLOR);

const fmtDistance = (m) => (m == null ? '-' : `${(m / 1000).toFixed(2)} km`);

// Straight-line length of a [{lat,lng}] path, in meters.
const pathLength = (pts) => {
    let sum = 0;
    for (let i = 1; i < pts.length; i++) {
        sum += getDistance([pts[i - 1].lat, pts[i - 1].lng], [pts[i].lat, pts[i].lng]);
    }
    return sum;
};

// Approx planar point-to-segment distance (fine at city scale, lat/lng as x/y).
const segmentDistance = (lat, lng, a, b) => {
    const ax = a.lng, ay = a.lat, bx = b.lng, by = b.lat;
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy;
    let t = len2 === 0 ? 0 : ((lng - ax) * dx + (lat - ay) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const cx = ax + t * dx, cy = ay + t * dy;
    return Math.hypot(lng - cx, lat - cy);
};

// Index at which to insert a click that landed on the polyline (splits nearest segment).
const nearestSegmentInsertIndex = (pts, lat, lng) => {
    let best = 1;
    let bestDist = Infinity;
    for (let i = 0; i < pts.length - 1; i++) {
        const d = segmentDistance(lat, lng, pts[i], pts[i + 1]);
        if (d < bestDist) { bestDist = d; best = i + 1; }
    }
    return best;
};

const RoutesTab = () => {
    const { addToast } = useToast();
    const [lines, setLines] = useState([]);
    const [selectedLineId, setSelectedLineId] = useState('');
    const [points, setPoints] = useState([]); // [{ lat, lng }] - straight-line route vertices
    const [mode, setMode] = useState('edit'); // 'edit' | 'delete'
    const [existing, setExisting] = useState([]);
    const [saveTarget, setSaveTarget] = useState('');
    const [snapping, setSnapping] = useState(false);
    const [saving, setSaving] = useState(false);
    const [lineStops, setLineStops] = useState([]);
    const [showStops, setShowStops] = useState(true);
    const [stopBusy, setStopBusy] = useState(null);
    const [followRoute, setFollowRoute] = useState(true);
    const [osmOpen, setOsmOpen] = useState(false);
    const [stopsVersion, setStopsVersion] = useState(0);

    useEffect(() => {
        fetch(LINES_API).then((r) => r.json()).then(setLines).catch(() => {});
    }, []);

    useEffect(() => {
        if (!selectedLineId) return undefined;
        let cancelled = false;
        fetch(`${LINES_LOCATIONS_API}/${selectedLineId}`)
            .then((r) => r.json())
            .then((data) => { if (!cancelled) setLineStops(orderedStops(Array.isArray(data) ? data : [])); })
            .catch(() => { if (!cancelled) setLineStops([]); });
        return () => { cancelled = true; };
    }, [selectedLineId, stopsVersion]);

    const loadExisting = useCallback((lineId) => {
        if (!lineId) { setExisting([]); return; }
        fetch(`${LINES_ROUTES}/${lineId}`)
            .then((r) => r.json())
            .then((data) => setExisting(Array.isArray(data) ? data : []))
            .catch(() => setExisting([]));
    }, []);

    useEffect(() => { loadExisting(selectedLineId); }, [selectedLineId, loadExisting]);

    const resetEditor = () => { setPoints([]); setSaveTarget(''); setMode('edit'); };

    const appendPoint = useCallback((lat, lng) => setPoints((p) => [...p, { lat, lng }]), []);
    const insertPoint = (lat, lng) => setPoints((p) => {
        if (p.length < 2) return [...p, { lat, lng }];
        const idx = nearestSegmentInsertIndex(p, lat, lng);
        const next = p.slice();
        next.splice(idx, 0, { lat, lng });
        return next;
    });
    const movePoint = (i, latlng) => setPoints((p) => p.map((pt, idx) => (idx === i ? { lat: latlng.lat, lng: latlng.lng } : pt)));
    const deletePoint = (i) => setPoints((p) => p.filter((_, idx) => idx !== i));

    const handleMapClick = useCallback((lat, lng) => {
        if (mode === 'edit') appendPoint(lat, lng);
    }, [mode, appendPoint]);

    const reversePoints = () => setPoints((p) => [...p].reverse());

    // Load a route from a GeoJSON file (LineString, Feature or FeatureCollection) into the editor.
    const handleImportGeoJson = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        try {
            const json = JSON.parse(await file.text());
            const geometries = json.type === 'FeatureCollection'
                ? json.features.map((f) => f.geometry)
                : [json.type === 'Feature' ? json.geometry : json];
            const line = geometries.find((g) => g?.type === 'LineString');
            const coords = line?.coordinates?.filter((c) => Number.isFinite(c?.[0]) && Number.isFinite(c?.[1]));
            if (!coords || coords.length < 2) throw new Error('fajl nema LineString sa bar dve tačke');
            if (points.length && !window.confirm('Zameniti trenutne tačke rutom iz fajla?')) return;
            setPoints(coords.map(([lng, lat]) => ({ lat, lng })));
            if (!saveTarget && existing.length === 1) setSaveTarget(String(existing[0].id));
            setMode('edit');
            addToast(`Učitano ${coords.length} tačaka. Proveri pa sačuvaj.`, 'success');
        } catch (err) {
            addToast(`Greška pri uvozu: ${err.message}`, 'error');
        }
    };

    // Load another line's saved route into the editor as new points (e.g. to build the
    // opposite direction: copy from direction A, then reverse, then save as a new route).
    const handleCopyFromLine = async (fromLineId) => {
        if (!fromLineId) return;
        const res = await fetch(`${LINES_ROUTES}/${fromLineId}`);
        const data = await res.json().catch(() => []);
        const routes = Array.isArray(data) ? data : [];
        if (routes.length === 0) { addToast('Ta linija nema sačuvanu rutu.', 'error'); return; }
        const src = routes[0];
        setPoints(src.route?.coordinates?.map(([lng, lat]) => ({ lat, lng })) ?? []);
        setSaveTarget('');
        setMode('edit');
        addToast(routes.length > 1 ? `Učitana prva od ${routes.length} ruta.` : 'Tačke učitane.', 'success');
    };

    // Generate: use the current points as waypoints and replace them with a road-following
    // path from OpenRouteService. Optional - skip it to keep straight lines between points.
    const handleGenerate = async () => {
        if (points.length < 2) { addToast('Dodaj bar dve tačke.', 'error'); return; }
        if (points.length > 50) { addToast('Previše tačaka za generisanje (maks. 50). Prvo pojednostavi.', 'error'); return; }
        setSnapping(true);
        const coordinates = points.map((p) => [p.lng, p.lat]);
        const res = await authFetch(`${LINES_ROUTES}/generate`, { method: 'POST', body: JSON.stringify({ coordinates }) });
        setSnapping(false);
        if (res.ok) {
            const data = await res.json();
            setPoints(data.route.coordinates.map(([lng, lat]) => ({ lat, lng })));
            addToast('Ruta prilagođena putevima.', 'success');
        } else {
            const err = await res.json().catch(() => ({}));
            addToast(`Greška: ${err.message ?? res.status}`, 'error');
        }
    };

    // Route to compare stops against: the editor if it has a path, else the line's only saved route.
    const baseRoute = useMemo(() => {
        if (points.length >= 2) return { coords: points.map((p) => [p.lng, p.lat]), id: saveTarget };
        if (existing.length === 1) return { coords: existing[0].route?.coordinates ?? [], id: String(existing[0].id) };
        return null;
    }, [points, existing, saveTarget]);
    const stopMatches = useMemo(
        () => (baseRoute ? matchStopsToRoute(baseRoute.coords, lineStops) : null),
        [baseRoute, lineStops],
    );
    const offRouteCount = stopMatches?.filter((m) => m && m.dist > OFF_ROUTE_M).length ?? 0;
    const stopStubs = useMemo(
        () => (baseRoute ? findStopStubs(baseRoute.coords, lineStops) : []),
        [baseRoute, lineStops],
    );

    const handleRerouteStop = async (index) => {
        if (!baseRoute) {
            addToast(existing.length ? 'Prvo otvori rutu koju menjaš (Uredi).' : 'Linija nema rutu - koristi „Generiši iz stanica”.', 'error');
            return;
        }
        setStopBusy(index);
        try {
            const { coords, warnings } = await rerouteAtStops(baseRoute.coords, lineStops, [index]);
            setPoints(coords.map(([lng, lat]) => ({ lat, lng })));
            setSaveTarget(baseRoute.id ?? '');
            setMode('edit');
            if (warnings.length) addToast(`Ruta provedena, ali ${warnings[0]} - proveri pre čuvanja.`, 'error');
            else addToast('Ruta provedena kroz stanicu. Proveri pa sačuvaj.', 'success');
        } catch (e) {
            addToast(`Greška: ${e.message}`, 'error');
        }
        setStopBusy(null);
    };

    const handleGenerateFromStops = async () => {
        const stopCount = stopsToWaypoints(lineStops).length;
        if (stopCount < 2) { addToast('Linija nema bar dve stanice sa koordinatama.', 'error'); return; }
        if (points.length && !window.confirm('Zameniti trenutne tačke rutom kroz sve stanice?')) return;
        const guide = followRoute ? baseRoute?.coords : null;
        setSnapping(true);
        try {
            const path = await generateThroughStops(lineStops, guide);
            setPoints(path.map(([lng, lat]) => ({ lat, lng })));
            if (!saveTarget && existing.length === 1) setSaveTarget(String(existing[0].id));
            setMode('edit');
            const stubs = findStopStubs(path, lineStops).length;
            const how = guide ? 'prateći postojeću rutu' : 'najkraćim putem';
            if (stubs) addToast(`Ruta generisana (${how}), ali kod ${stubs} stanica ulazi i vraća se - crveni krugovi.`, 'error');
            else addToast(`Ruta generisana kroz ${stopCount} stanica (${how}). Proveri pa sačuvaj.`, 'success');
        } catch (e) {
            addToast(`Greška: ${e.message}`, 'error');
        }
        setSnapping(false);
    };

    const handleSave = async () => {
        if (!selectedLineId) { addToast('Izaberi liniju.', 'error'); return; }
        if (points.length < 2) { addToast('Ruta mora imati bar dve tačke.', 'error'); return; }
        setSaving(true);
        const coordinates = points.map((p) => [p.lng, p.lat]);
        const res = saveTarget
            ? await authFetch(`${LINES_ROUTES}/${saveTarget}`, { method: 'PATCH', body: JSON.stringify({ coordinates }) })
            : await authFetch(LINES_ROUTES, { method: 'POST', body: JSON.stringify({ lineId: Number(selectedLineId), coordinates }) });
        setSaving(false);
        if (res.ok) {
            addToast(saveTarget ? 'Ruta izmenjena.' : 'Ruta sačuvana.', 'success');
            resetEditor();
            loadExisting(selectedLineId);
        } else {
            const err = await res.json().catch(() => ({}));
            addToast(`Greška: ${err.message ?? res.status}`, 'error');
        }
    };

    const handleEditExisting = (r) => {
        setPoints(r.route?.coordinates?.map(([lng, lat]) => ({ lat, lng })) ?? []);
        setSaveTarget(String(r.id));
        setMode('edit');
    };

    const handleDeleteRoute = async (id) => {
        if (!window.confirm('Obrisati ovu rutu?')) return;
        const res = await authFetch(`${LINES_ROUTES}/${id}`, { method: 'DELETE' });
        if (res.ok) {
            addToast('Ruta obrisana.', 'success');
            if (String(saveTarget) === String(id)) resetEditor();
            loadExisting(selectedLineId);
        } else {
            addToast('Greška pri brisanju.', 'error');
        }
    };

    const linePositions = points.map((p) => [p.lat, p.lng]);
    const referencePositions = useMemo(
        () => existing
            .filter((r) => String(r.id) !== String(saveTarget))
            .map((r) => ({ id: r.id, positions: r.route?.coordinates?.map(([lng, lat]) => [lat, lng]) ?? [] })),
        [existing, saveTarget],
    );
    const lengthM = useMemo(() => pathLength(points), [points]);
    const selectedLine = lines.find((l) => String(l.id) === String(selectedLineId));

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, height: '100%', overflowY: 'auto' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <label className={winLabel} style={{ marginBottom: 0 }}>Linija:</label>
                <select className="win-input" style={{ width: 'auto', flex: 1 }} value={selectedLineId}
                    onChange={(e) => { setSelectedLineId(e.target.value); setLineStops([]); resetEditor(); }}>
                    <option value="">- Izaberi liniju -</option>
                    {lines.map((l) => (
                        <option key={l.id} value={l.id}>{l.number} – {l.lat_name} ({l.direction})</option>
                    ))}
                </select>
            </div>

            {selectedLineId && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <label className={winLabel} style={{ marginBottom: 0 }}>Kopiraj tačke sa linije:</label>
                    <select className="win-input" style={{ width: 'auto', flex: 1 }} value="" onChange={(e) => handleCopyFromLine(e.target.value)}>
                        <option value="">- Izaberi liniju za kopiranje -</option>
                        {lines.filter((l) => String(l.id) !== String(selectedLineId)).map((l) => (
                            <option key={l.id} value={l.id}>{l.number} – {l.lat_name} ({l.direction})</option>
                        ))}
                    </select>
                </div>
            )}

            {selectedLineId && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                    <label style={{ fontSize: 11, display: 'flex', alignItems: 'center', gap: 4 }}>
                        <input type="checkbox" checked={showStops} onChange={(e) => setShowStops(e.target.checked)} />
                        Prikaži stanice ({lineStops.length})
                    </label>
                    <button
                        type="button"
                        className={winBtn}
                        onClick={handleGenerateFromStops}
                        disabled={snapping || lineStops.length < 2}
                        title="Napravi celu rutu po putevima kroz sve stanice linije, redom (OpenRouteService). Zameni trenutne tačke."
                    >
                        🚏 Generiši iz stanica
                    </button>
                    <button
                        type="button"
                        className={winBtn}
                        onClick={() => setOsmOpen(true)}
                        disabled={snapping}
                        title="Uvezi stanice i tačnu putanju ove linije iz OpenStreetMap-a (pregled pre čuvanja)"
                    >
                        🌍 Uvezi iz OpenStreetMap
                    </button>
                    <label
                        style={{ fontSize: 11, display: 'flex', alignItems: 'center', gap: 4 }}
                        title="Ruta ide istim ulicama kao trenutna (nacrtana ili sačuvana); menja se samo oko pomerenih stanica. Isključi za najkraći put između stanica."
                    >
                        <input type="checkbox" checked={followRoute} disabled={!baseRoute} onChange={(e) => setFollowRoute(e.target.checked)} />
                        prati postojeću rutu
                    </label>
                    {offRouteCount > 0 && (
                        <span style={{ fontSize: 11, color: '#b35900', fontWeight: 'bold' }}>
                            ⚠ Van rute (&gt; {OFF_ROUTE_M} m): {offRouteCount} - klikni narandžastu stanicu
                        </span>
                    )}
                    {stopStubs.length > 0 && (
                        <span style={{ fontSize: 11, color: '#a00000', fontWeight: 'bold' }}>
                            ⚠ Slepi krak kod stanica: {stopStubs.map((i) => i + 1).join(', ')} - ruta ulazi do stanice i vraća se
                        </span>
                    )}
                </div>
            )}

            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', alignItems: 'center' }}>
                <button type="button" className={mode === 'edit' ? winBtnSuccess : winBtn} onClick={() => setMode('edit')}>✏️ Uredi</button>
                <button type="button" className={mode === 'delete' ? winBtnDanger : winBtn} onClick={() => setMode('delete')}>🗑 Obriši tačke</button>
                <span style={{ fontSize: 11, marginLeft: 4 }}>{points.length} tačaka · {fmtDistance(lengthM)}</span>
            </div>

            <p style={{ fontSize: 11, margin: 0 }}>
                {mode === 'edit'
                    ? 'Klik na praznu mapu = nova tačka na kraju · klik na liniju = ubaci tačku · prevuci tačku = pomeri.'
                    : 'Klik na tačku = obriši je. (Prevlačenje i dalje pomera tačku.)'}
            </p>
            <p style={{ fontSize: 11, margin: 0, opacity: 0.75 }}>
                Postavi par tačaka pa <b>Generiši rutu</b> da prati puteve - zatim po potrebi doradi tačke.
                Ili je nacrtaj ručno (prave linije) i sačuvaj bez generisanja.
                Krugovi su stanice linije (narandžasti = van rute, crveni = ruta ulazi do stanice i vraća se):
                klik na stanicu = provedi rutu kroz nju. „Generiši iz stanica” prati ulice trenutne rute - nacrtaj
                grubo kojim ulicama ide autobus, pa generiši.
            </p>

            <div style={{ height: 340, border: '2px solid #808080', flexShrink: 0 }}>
                <MapContainer center={[position.lat, position.lng]} zoom={13} style={{ height: '100%', width: '100%' }} zoomControl={true}>
                    <TileLayer url="https://tiles.stadiamaps.com/tiles/alidade_smooth_dark/{z}/{x}/{y}{r}.png" />
                    <MapClickHandler onMapClick={handleMapClick} />
                    {referencePositions.map((r) => (
                        <Polyline key={`ref-${r.id}`} positions={r.positions} pathOptions={{ color: EXISTING_COLOR, opacity: 0.35, weight: 3 }} />
                    ))}
                    {showStops && (
                        <StopMarkers stops={lineStops} matches={stopMatches} stubs={stopStubs} onReroute={handleRerouteStop} busyIndex={stopBusy} />
                    )}
                    {linePositions.length >= 2 && (
                        <Polyline
                            positions={linePositions}
                            pathOptions={{ color: DOT_COLOR, weight: 4 }}
                            eventHandlers={{ click: (e) => { if (mode === 'edit') insertPoint(e.latlng.lat, e.latlng.lng); } }}
                        />
                    )}
                    {points.map((p, i) => (
                        <Marker
                            key={i}
                            position={[p.lat, p.lng]}
                            draggable
                            icon={i === 0 || i === points.length - 1 ? endDot : midDot}
                            eventHandlers={{
                                dragend: (e) => movePoint(i, e.target.getLatLng()),
                                click: () => { if (mode === 'delete') deletePoint(i); },
                            }}
                        />
                    ))}
                </MapContainer>
            </div>

            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', alignItems: 'center' }}>
                <button type="button" className={winBtn} onClick={() => setPoints((p) => p.slice(0, -1))} disabled={!points.length}>Poništi poslednju</button>
                <button type="button" className={winBtn} onClick={reversePoints} disabled={points.length < 2} title="Obrni redosled tačaka (za suprotan smer)">⇄ Obrni tačke</button>
                <label className={winBtn} style={{ cursor: 'pointer' }} title="Učitaj rutu iz GeoJSON fajla u editor (ne čuva se dok ne klikneš Sačuvaj)">
                    📂 Uvezi GeoJSON
                    <input type="file" accept=".geojson,.json,application/geo+json,application/json" onChange={handleImportGeoJson} style={{ display: 'none' }} />
                </label>
                <button type="button" className={winBtnDanger} onClick={() => setPoints([])} disabled={!points.length}>Obriši sve</button>
                <button
                    type="button"
                    className={winBtn}
                    style={{ fontWeight: 'bold' }}
                    onClick={handleGenerate}
                    disabled={snapping || points.length < 2}
                    title="Postavi tačke kao međutačke, pa ih spoji po putevima (OpenRouteService). Zameni trenutne tačke."
                >
                    {snapping ? 'Generišem…' : '🧭 Generiši rutu (prati puteve)'}
                </button>
            </div>

            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', alignItems: 'center' }}>
                <label className={winLabel} style={{ marginBottom: 0 }}>Sačuvaj kao:</label>
                <select className="win-input" style={{ width: 'auto' }} value={saveTarget} onChange={(e) => setSaveTarget(e.target.value)}>
                    <option value="">- Nova ruta -</option>
                    {existing.map((r) => (
                        <option key={r.id} value={r.id}>Zameni rutu #{r.id}</option>
                    ))}
                </select>
                <button type="button" className={winBtnSuccess} onClick={handleSave} disabled={saving || !selectedLineId || points.length < 2}>
                    {saving ? 'Čuvam…' : 'Sačuvaj rutu'}
                </button>
            </div>

            {selectedLineId && (
                <div>
                    <div style={{ fontSize: 11, fontWeight: 'bold', margin: '4px 0' }}>
                        Postojeće rute {selectedLine ? `- ${selectedLine.number}` : ''} ({existing.length})
                    </div>
                    {existing.length === 0 ? (
                        <p style={{ fontSize: 11, margin: 0 }}>Nema sačuvanih ruta za ovu liniju.</p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="win-table">
                                <thead><tr><th>#</th><th>Tačaka</th><th></th></tr></thead>
                                <tbody>
                                    {existing.map((r) => (
                                        <tr key={r.id} style={String(r.id) === String(saveTarget) ? { background: '#fff8b0' } : undefined}>
                                            <td>{r.id}</td>
                                            <td>{r.route?.coordinates?.length ?? 0}</td>
                                            <td style={{ display: 'flex', gap: 4 }}>
                                                <button className={winBtn} onClick={() => handleEditExisting(r)}>Uredi</button>
                                                <button className={winBtnDanger} onClick={() => handleDeleteRoute(r.id)}>Obriši</button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}

            {osmOpen && selectedLine && (
                <OsmImportModal
                    line={selectedLine}
                    existingRoutes={existing}
                    lineStops={lineStops}
                    onClose={() => setOsmOpen(false)}
                    onImported={() => { resetEditor(); loadExisting(selectedLineId); setStopsVersion((v) => v + 1); }}
                />
            )}
        </div>
    );
};

// ─── ADMIN SHELL ─────────────────────────────────────────────────────────────

const AdminInner = () => {
    const logout = useStore((s) => s.logout);
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState(0);

    const handleLogout = () => {
        logout();
        navigate('/prijava', { replace: true });
    };

    const tabContent = useMemo(() => {
        switch (activeTab) {
            case 0: return <LinesTab />;
            case 1: return <StopsTab />;
            case 2: return <AssignmentsTab />;
            case 3: return <DeparturesTab />;
            case 4: return <RoutesTab />;
            case 5: return <VisitsTab />;
            case 6: return <LogsTab />;
            case 7: return <AccountTab />;
            default: return null;
        }
    }, [activeTab]);

    return (
        <div style={{ height: '100vh', width: '100vw', background: '#c0c0c0', fontFamily: "Tahoma, 'MS Sans Serif', sans-serif", display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <ToastContainer />
            <div className="win-titlebar" style={{ padding: '4px 8px', flexShrink: 0 }}>
                <Link to={'/'} className='font-bold! text-white!'>ZR-Bus Admin</Link>
                <div style={{ display: 'flex', gap: 4 }}>
                    <button onClick={() => navigate('/admin/survey')} className="win-btn" style={{ fontSize: 11 }}>
                        Terensko snimanje
                    </button>
                    <button onClick={handleLogout} className="win-btn" style={{ fontSize: 11 }}>
                        Odjava
                    </button>
                </div>
            </div>
            <div style={{ padding: '8px', flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                <div style={{ maxWidth: 720, margin: '0 auto', width: '100%', flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', borderBottom: '2px solid #808080', marginBottom: 0, flexShrink: 0 }}>
                        {TABS.map((tab, i) => (
                            <button
                                key={tab}
                                onClick={() => setActiveTab(i)}
                                className={activeTab === i ? 'win-tab-active' : 'win-tab-inactive'}
                            >
                                {tab}
                            </button>
                        ))}
                    </div>
                    <div className="win-panel" style={{ padding: '8px', position: 'relative', zIndex: 0, flex: 1 }}>
                        {tabContent}
                    </div>
                </div>
            </div>
        </div>
    );
};

const Admin = () => (
    <ToastProvider>
        <AdminInner />
    </ToastProvider>
);

export default Admin;
