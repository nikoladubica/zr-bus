import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';

import PageHead from '../Elements/PageHead';
import { Eyebrow, Icon, LineBadge, SegmentedControl } from '../UI';
import useLanguage from '../../hooks/useLanguage';
import useHydrated from '../../hooks/useHydrated';
import useNow from '../../hooks/useNow';
import { useSSGData } from '../../context/SSGDataContext.jsx';
import useStore from '../../store/client/useStore';
import { LINES_LOCATIONS, LINES_LOCATIONS_DEPARTURES } from '../../utils/api';
import { belgradeDayType, belgradeMinuteOfDay } from '../../utils/planner';

const DAY_TYPES = ['workday', 'saturday', 'sunday'];

const destLabel = (name, direction) => {
    if (!name) return '';
    const parts = name.split(/\s*[–\u2014-]\s*/);
    if (parts.length < 2) return name;
    return direction === 'A' ? parts[parts.length - 1].trim() : parts[0].trim();
};

const byNumber = (a, b) =>
    parseInt(a[0].number, 10) - parseInt(b[0].number, 10) || String(a[0].number).localeCompare(String(b[0].number));

const toMinutes = (time) => {
    const [h, m] = time.split(':').map(Number);
    return h * 60 + m;
};

const timesForStop = (departures, entryId, tab) =>
    (departures[entryId] || [])
        .filter((d) => d.day_type === tab || d.day_type === 'everyday' || (!d.day_type && tab === 'workday'))
        .map((d) => d.departure?.slice(0, 5))
        .filter(Boolean)
        .sort();

const groupByHour = (times) => {
    const hours = new Map();
    times.forEach((time) => {
        const hour = time.slice(0, 2);
        if (!hours.has(hour)) hours.set(hour, []);
        hours.get(hour).push(time);
    });
    return [...hours.entries()];
};

const SITE_URL = import.meta.env.VITE_SITE_URL ?? 'https://zrbus.ddns.net';

const buildItemListJsonLd = (data, rawLines) => {
    let items;
    if (rawLines?.length > 0) {
        items = rawLines.map((line, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: `Linija ${line?.number} - ${line?.lat_name ?? ''}`,
            url: `${SITE_URL}/red-voznje/${line?.id}`,
        }));
    } else {
        items = data.flatMap((group) => group).map((line, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: `Linija ${line?.number} - ${line?.lat_name ?? ''}`,
            url: `${SITE_URL}/red-voznje/${line?.line_id}`,
        }));
    }
    return {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: 'Autobuske linije Zrenjanin',
        description: 'Red vožnje za sve gradske autobuske linije u Zrenjaninu (NetBus).',
        itemListElement: items,
    };
};

const buildLineJsonLd = (line, stops, siteUrl) => [
    {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'ZR Bus', item: siteUrl },
            { '@type': 'ListItem', position: 2, name: 'Red vožnje', item: `${siteUrl}/red-voznje` },
            {
                '@type': 'ListItem',
                position: 3,
                name: `Linija ${line?.number ?? ''} - ${line?.lat_name ?? ''}`,
                item: `${siteUrl}/red-voznje/${line?.id ?? ''}`,
            },
        ],
    },
    {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: `Stanice - Linija ${line?.number ?? ''}`,
        itemListElement: stops.map((stop, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: stop?.locations?.lat_name ?? stop?.locations?.cyr_name ?? '',
        })),
    },
];

const Timetable = () => {
    const { lineId } = useParams();
    const [params] = useSearchParams();
    const navigate = useNavigate();
    const { t, name } = useLanguage();
    const ssgData = useSSGData();
    const now = useNow();

    const data = useStore((s) => s.data);
    const fetchLines = useStore((s) => s.fetchLines);

    const [stops, setStops] = useState(() => ssgData?.stops ?? []);
    const [departures, setDepartures] = useState(() => ssgData?.departures ?? {});
    const [isLoading, setIsLoading] = useState(false);
    const [tabChoice, setTabChoice] = useState(null);
    const mounted = useHydrated();
    const ssgPending = useRef(true);

    const lineGroups = useMemo(() => [...data].filter((group) => group?.length).sort(byNumber), [data]);

    const requestedId = lineId ? parseInt(lineId, 10) : null;
    const requestedGroup = useMemo(
        () => data.find((group) => group.some((d) => d.line_id === requestedId)),
        [data, requestedId],
    );
    const smer = params.get('smer');
    const activeGroup = requestedGroup ?? (requestedId ? undefined : lineGroups[0]);
    const selectedLineId = useMemo(() => {
        if (requestedId && !activeGroup) return requestedId;
        const byDirection = smer ? activeGroup?.find((d) => d.direction === smer) : null;
        return byDirection?.line_id ?? (requestedId ?? activeGroup?.[0]?.line_id ?? null);
    }, [requestedId, activeGroup, smer]);
    const isBidirectional = activeGroup?.length === 2;

    useEffect(() => {
        if (data.length === 0) fetchLines();
    }, []);

    useEffect(() => {
        if (!selectedLineId) return;
        if (ssgPending.current) {
            ssgPending.current = false;
            if (ssgData?.stops?.length > 0 && String(ssgData.line?.id) === String(selectedLineId)) return;
        }

        let cancelled = false;

        const load = async () => {
            setIsLoading(true);
            setStops([]);
            setDepartures({});

            const resp = await fetch(`${LINES_LOCATIONS}/${selectedLineId}`);
            if (!resp.ok || cancelled) {
                if (!cancelled) setIsLoading(false);
                return;
            }
            const stopsData = await resp.json();
            const sorted = [...stopsData].sort((a, b) => a.stop_number - b.stop_number);
            if (cancelled) return;
            setStops(sorted);

            const depResults = await Promise.all(
                sorted.map((entry) =>
                    fetch(`${LINES_LOCATIONS_DEPARTURES}/${entry.id}`).then((r) => r.json()),
                ),
            );
            if (cancelled) return;
            const depMap = {};
            sorted.forEach((entry, i) => {
                depMap[entry.id] = depResults[i] || [];
            });
            setDepartures(depMap);
            setIsLoading(false);
        };

        load();
        return () => {
            cancelled = true;
        };
    }, [selectedLineId]);

    const today = mounted ? belgradeDayType(now) : 'workday';
    const activeTab = tabChoice ?? today;

    const requestedStop = parseInt(params.get('stanica'), 10);
    const selectedStop =
        stops.find((entry) => entry.id === requestedStop) ?? stops[0] ?? null;

    const stopTimes = useMemo(
        () => (selectedStop ? timesForStop(departures, selectedStop.id, activeTab) : []),
        [selectedStop, departures, activeTab],
    );
    const hourRows = useMemo(() => groupByHour(stopTimes), [stopTimes]);

    const nowMin = belgradeMinuteOfDay(now);
    const nextTime =
        mounted && activeTab === today
            ? stopTimes.find((time) => toMinutes(time) >= nowMin) ?? null
            : null;

    const activeLine = activeGroup?.[0] ?? ssgData?.line ?? null;
    const activeVariant = activeGroup?.find((d) => d.line_id === selectedLineId) ?? activeLine;
    const lineIdForMeta = activeLine?.line_id ?? activeLine?.id ?? lineId;

    const pageTitle = activeLine
        ? `Linija ${activeLine.number} ${activeLine.lat_name ?? ''} - red vožnje i stanice | ZR Bus`
        : 'Red vožnje Zrenjanin - sve autobuske linije | ZR Bus';

    const pageDesc = activeLine
        ? `Red vožnje za liniju ${activeLine.number} u Zrenjaninu - stanice, polasci i smerovi A/B.`
        : 'Red vožnje za sve gradske autobuske linije u Zrenjaninu (NetBus).';

    const canonicalPath = activeLine ? `/red-voznje/${lineIdForMeta}` : '/red-voznje';

    const jsonLd = activeLine
        ? buildLineJsonLd(
            { number: activeLine.number, lat_name: activeLine.lat_name, id: lineIdForMeta },
            stops,
            SITE_URL,
          )
        : (data.length > 0 || ssgData?.lines?.length > 0)
            ? buildItemListJsonLd(data, ssgData?.lines)
            : null;

    const go = (nextLineId, direction, stopId) => {
        const query = new URLSearchParams();
        if (direction) query.set('smer', direction);
        if (stopId) query.set('stanica', stopId);
        const qs = query.toString();
        navigate(`/red-voznje/${nextLineId}${qs ? `?${qs}` : ''}`, { replace: true });
    };

    const handleLine = (group) => {
        if (group.some((d) => d.line_id === selectedLineId)) return;
        go(group[0].line_id, null, null);
    };

    const handleDirection = (id) => {
        const dir = activeGroup.find((d) => d.line_id === id);
        go(activeGroup[0].line_id, dir?.direction, null);
    };

    const handleStop = (e) => {
        go(activeGroup?.[0]?.line_id ?? lineId, activeVariant?.direction, e.target.value);
    };

    const variantIndex = Math.max(0, activeGroup?.findIndex((d) => d.line_id === selectedLineId) ?? 0);
    const dayOptions = DAY_TYPES.map((type) => ({ value: type, label: t(`day.${type}`) }));
    const color = activeLine?.hex_color;

    return (
        <>
            <PageHead
                title={pageTitle}
                description={pageDesc}
                canonical={canonicalPath}
                jsonLd={jsonLd}
            />

            <Eyebrow>{t('timetable.eyebrow')}</Eyebrow>
            <div className="mt-1 flex items-center gap-3">
                {activeLine && <LineBadge number={activeLine.number} color={color} size="lg" />}
                <h1 className="m-0 min-w-0 text-[26px]! leading-[1.1] font-extrabold tracking-[-0.03em] text-ink">
                    {activeLine ? name(activeVariant ?? activeLine) : t('timetable.title')}
                </h1>
            </div>

            {lineGroups.length > 0 && (
                <section className="mt-5" aria-label={t('timetable.pickLine')}>
                    <Eyebrow className="mb-2">{t('timetable.pickLine')}</Eyebrow>
                    <div className="flex flex-wrap gap-2">
                        {lineGroups.map((group) => {
                            const isActive = group.some((d) => d.line_id === selectedLineId);
                            return (
                                <button
                                    key={group[0].line_id}
                                    type="button"
                                    aria-pressed={isActive}
                                    aria-label={`${t('map.line')} ${group[0].number}`}
                                    onClick={() => handleLine(group)}
                                    className={`cursor-pointer rounded-[11px] border-0 bg-transparent p-[3px] ${
                                        isActive ? 'ring-2 ring-ink' : 'opacity-80 hover:opacity-100'
                                    }`}
                                >
                                    <LineBadge number={group[0].number} color={group[0].hex_color} />
                                </button>
                            );
                        })}
                    </div>
                </section>
            )}

            {isBidirectional && (
                <section className="mt-5" aria-label={t('timetable.direction')}>
                    <Eyebrow className="mb-2">{t('timetable.direction')}</Eyebrow>
                    <SegmentedControl
                        value={selectedLineId}
                        onChange={handleDirection}
                        options={activeGroup.map((dir) => ({
                            value: dir.line_id,
                            label: `→ ${destLabel(name(dir), dir.direction)}`,
                        }))}
                    />
                </section>
            )}

            {(selectedLineId || stops.length > 0) && (
                <section className="mt-5" aria-label={t('timetable.day')}>
                    <Eyebrow className="mb-2">{t('timetable.day')}</Eyebrow>
                    <SegmentedControl value={activeTab} onChange={setTabChoice} options={dayOptions} />
                </section>
            )}

            {isLoading && <p className="py-10 text-center text-sm text-ink-3">{t('common.loading')}</p>}

            {!isLoading && stops.length > 0 && (
                <>
                    <section className="mt-5">
                        <label htmlFor="timetable-stop">
                            <Eyebrow className="mb-2">{t('timetable.stop')}</Eyebrow>
                        </label>
                        <div className="relative">
                            <select
                                id="timetable-stop"
                                value={selectedStop?.id ?? ''}
                                onChange={handleStop}
                                className="h-12 w-full cursor-pointer appearance-none rounded-control border-0 bg-surface-2 pl-3.5 pr-10 text-[15px] font-bold text-ink"
                            >
                                {stops.map((entry, idx) => (
                                    <option key={entry.id} value={entry.id}>
                                        {idx + 1}. {name(entry.locations)}
                                    </option>
                                ))}
                            </select>
                            <Icon name="chevDown" size={18} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-ink-3" />
                        </div>
                    </section>

                    <section className="mt-5">
                        {hourRows.length > 0 ? (
                            <>
                                {nextTime && (
                                    <p className="m-0 mb-2 text-sm font-bold text-accent tnum">
                                        {t('timetable.next', { time: nextTime })}
                                    </p>
                                )}
                                <div className="overflow-hidden rounded-card bg-surface-2">
                                    <div className="grid grid-cols-[56px_1fr] border-b border-hair px-3.5 py-2">
                                        <Eyebrow className="text-[10.5px]">{t('timetable.hourCol')}</Eyebrow>
                                        <Eyebrow className="text-[10.5px]">{t('timetable.minutesCol')}</Eyebrow>
                                    </div>
                                    <ol className="m-0 list-none p-0">
                                        {hourRows.map(([hour, times]) => (
                                            <li
                                                key={hour}
                                                className="grid grid-cols-[56px_1fr] items-baseline border-b border-hair px-3.5 py-2.5 last:border-b-0"
                                            >
                                                <b className="text-lg font-extrabold text-ink tnum">{hour}</b>
                                                <span className="flex flex-wrap gap-x-1 gap-y-1.5">
                                                    {times.map((time) => (
                                                        <span
                                                            key={time}
                                                            className={`rounded-lg px-2 py-0.5 text-[15px] font-bold tnum ${
                                                                time === nextTime
                                                                    ? 'bg-accent text-accent-ink'
                                                                    : 'text-ink-2'
                                                            }`}
                                                        >
                                                            {time.slice(3)}
                                                        </span>
                                                    ))}
                                                </span>
                                            </li>
                                        ))}
                                    </ol>
                                </div>
                            </>
                        ) : (
                            <div className="rounded-card bg-surface-2 px-4 py-6 text-center">
                                <p className="m-0 text-base font-extrabold text-ink">{t('timetable.notEntered')}</p>
                            </div>
                        )}
                        <p className="m-0 mt-2 text-xs font-medium text-ink-3">{t('timetable.source')}</p>
                    </section>

                    {activeLine && (
                        <Link
                            to={`/linije/${String(activeLine.number).toLowerCase()}?smer=${variantIndex}`}
                            className="mt-5 flex h-11 items-center justify-center gap-1.5 rounded-[13px] bg-surface-2 text-sm font-bold text-ink! no-underline hover:bg-surface-3"
                        >
                            {t('timetable.lineDetail', { n: activeLine.number })}
                            <Icon name="chev" size={16} />
                        </Link>
                    )}

                    <details className="mt-6 rounded-card bg-surface-2 px-4 py-3">
                        <summary className="cursor-pointer text-sm font-extrabold text-ink">{t('timetable.allStops')}</summary>
                        <ol className="m-0 mt-3 flex list-none flex-col gap-3 p-0">
                            {stops.map((entry, idx) => {
                                const times = timesForStop(departures, entry.id, activeTab);
                                return (
                                    <li key={entry.id}>
                                        <p className="m-0 text-sm font-bold text-ink">
                                            {idx + 1}. {name(entry.locations)}
                                        </p>
                                        <p className="m-0 mt-0.5 text-[13px] leading-[1.6] text-ink-2 tnum">
                                            {times.length > 0 ? times.join(' · ') : '-'}
                                        </p>
                                    </li>
                                );
                            })}
                        </ol>
                    </details>
                </>
            )}

            {!isLoading && selectedLineId && stops.length === 0 && (
                <p className="py-10 text-center text-sm text-ink-3">{t('timetable.noStops')}</p>
            )}

            {!selectedLineId && !isLoading && (
                <p className="py-10 text-center text-sm text-ink-3">{t('timetable.empty')}</p>
            )}
        </>
    );
};

export default Timetable;
