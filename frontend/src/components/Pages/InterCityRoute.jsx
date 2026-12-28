import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';

import ClientOnly from '../Elements/Map/ClientOnly';
import PageHead from '../Elements/PageHead';
import { Eyebrow, Icon, LineBadge, SegmentedControl } from '../UI';
import useHydrated from '../../hooks/useHydrated';
import useLanguage from '../../hooks/useLanguage';
import useNow from '../../hooks/useNow';
import { useSSGData } from '../../context/SSGDataContext.jsx';
import { API_URL } from '../../utils/api';
import { belgradeDayType } from '../../utils/planner';

const CorridorMap = lazy(() => import('../Elements/Map/CorridorMap'));

const SITE_URL = import.meta.env.VITE_SITE_URL ?? 'https://zrbus.ddns.net';

const CORRIDORS = {
    'novi-sad-zrenjanin': {
        from: 'novi-sad', to: 'zrenjanin',
        title: 'Autobus Novi Sad - Zrenjanin: red vožnje i cene | ZR Bus',
        description: 'Red vožnje autobusa Novi Sad – Zrenjanin: polasci, prevoznik i cena karte.',
        canonical: '/autobus/novi-sad-zrenjanin',
        fromLabel: 'Novi Sad', toLabel: 'Zrenjanin',
    },
    'zrenjanin-novi-sad': {
        from: 'zrenjanin', to: 'novi-sad',
        title: 'Autobus Zrenjanin - Novi Sad: red vožnje i cene | ZR Bus',
        description: 'Red vožnje autobusa Zrenjanin – Novi Sad: polasci, prevoznik i cena karte.',
        canonical: '/autobus/zrenjanin-novi-sad',
        fromLabel: 'Zrenjanin', toLabel: 'Novi Sad',
        defaultDirection: 'B',
    },
    'beograd-zrenjanin': {
        from: 'beograd', to: 'zrenjanin',
        title: 'Autobus Beograd - Zrenjanin: red vožnje i cene | ZR Bus',
        description: 'Red vožnje autobusa Beograd – Zrenjanin: polasci, prevoznik i cena karte.',
        canonical: '/autobus/beograd-zrenjanin',
        fromLabel: 'Beograd', toLabel: 'Zrenjanin',
    },
    'kikinda-zrenjanin': {
        from: 'kikinda', to: 'zrenjanin',
        title: 'Autobus Kikinda - Zrenjanin: red vožnje i cene | ZR Bus',
        description: 'Red vožnje autobusa Kikinda – Zrenjanin: polasci, prevoznik i cena karte.',
        canonical: '/autobus/kikinda-zrenjanin',
        fromLabel: 'Kikinda', toLabel: 'Zrenjanin',
    },
};

const destLabel = (name, direction) => {
    if (!name) return '';
    const parts = name.split(/\s*[–\u2014-]\s*/);
    if (parts.length < 2) return name;
    return direction === 'A' ? parts[parts.length - 1].trim() : parts[0].trim();
};

async function fetchCorridorData(apiUrl, from, to) {
    const res = await fetch(`${apiUrl}/lines/intercity?from=${from}&to=${to}`);
    if (!res.ok) return null;
    const lines = await res.json();
    if (!lines.length) return { lines: [], stopsByLine: {}, departuresByEntry: {} };

    const stopsByLine = {};
    const departuresByEntry = {};

    await Promise.all(lines.map(async (line) => {
        const stopsRes = await fetch(`${apiUrl}/lines-locations/${line.id}`);
        if (!stopsRes.ok) return;
        const stops = await stopsRes.json();
        const sorted = [...stops].sort((a, b) => a.stop_number - b.stop_number);
        stopsByLine[line.id] = sorted;

        await Promise.all(sorted.map(async (entry) => {
            const depRes = await fetch(`${apiUrl}/lines-locations-departures/${entry.id}`);
            if (!depRes.ok) return;
            departuresByEntry[entry.id] = await depRes.json();
        }));
    }));

    return { lines, stopsByLine, departuresByEntry };
}

const InterCityRoute = ({ corridor }) => {
    const config = CORRIDORS[corridor];
    const { t, name, local } = useLanguage();
    const ssgData = useSSGData();

    const [lines, setLines] = useState(() => ssgData?.lines ?? []);
    const [stopsByLine, setStopsByLine] = useState(() => ssgData?.stopsByLine ?? {});
    const [departuresByEntry, setDeparturesByEntry] = useState(() => ssgData?.departuresByEntry ?? {});
    const [activeLineId, setActiveLineId] = useState(null);
    const [tabChoice, setActiveTab] = useState(null);
    const hydrated = useHydrated();
    const now = useNow();
    const activeTab = tabChoice ?? (hydrated ? belgradeDayType(now) : 'workday');

    useEffect(() => {
        if (ssgData?.lines) return;
        fetchCorridorData(API_URL, config.from, config.to).then((result) => {
            if (!result) return;
            setLines(result.lines);
            setStopsByLine(result.stopsByLine);
            setDeparturesByEntry(result.departuresByEntry);
        });
    }, [corridor]);

    useEffect(() => {
        if (lines.length > 0 && !activeLineId) {
            const preferred = config.defaultDirection ?? 'A';
            const dir = lines.find((l) => l.direction === preferred) ?? lines[0];
            setActiveLineId(dir.id);
        }
    }, [lines, activeLineId, config]);

    const jsonLd = useMemo(() => lines.length ? [
        {
            '@context': 'https://schema.org',
            '@type': 'BusTrip',
            name: `Autobus ${config.fromLabel} – ${config.toLabel}`,
            ...(lines[0]?.operator ? {
                provider: { '@type': 'Organization', name: lines[0].operator },
            } : {}),
            departureBusStop: {
                '@type': 'BusStation',
                name: `Autobuska stanica ${config.fromLabel}`,
                address: { '@type': 'PostalAddress', addressLocality: config.fromLabel },
            },
            arrivalBusStop: {
                '@type': 'BusStation',
                name: `Autobuska stanica ${config.toLabel}`,
                address: { '@type': 'PostalAddress', addressLocality: config.toLabel },
            },
        },
        {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'ZR Bus', item: `${SITE_URL}/` },
                { '@type': 'ListItem', position: 2, name: 'Autobusi', item: `${SITE_URL}/autobus` },
                { '@type': 'ListItem', position: 3, name: `${config.fromLabel} – ${config.toLabel}`, item: `${SITE_URL}${config.canonical}` },
            ],
        },
    ] : null, [lines, config]);

    const activeLine = lines.find((l) => l.id === activeLineId) ?? lines[0];
    const stops = activeLine ? (stopsByLine[activeLine.id] ?? []) : [];

    const availableTabs = useMemo(() => {
        const all = Object.values(departuresByEntry).flat();
        const types = new Set(all.map((d) => d?.day_type).filter(Boolean));
        return ['workday', 'saturday', 'sunday', 'everyday'].filter((type) => types.has(type));
    }, [departuresByEntry]);

    const tab = availableTabs.includes(activeTab) || availableTabs.length === 0 ? activeTab : availableTabs[0];

    const otherRoutes = Object.entries(CORRIDORS).filter(([key]) => key !== corridor);

    return (
        <>
            <PageHead
                title={config.title}
                description={config.description}
                canonical={config.canonical}
                jsonLd={jsonLd}
            />

            <Eyebrow>{t('intercity.eyebrow')}</Eyebrow>
            <h1 className="m-0 mt-1 text-[26px]! leading-[1.1] font-extrabold tracking-[-0.03em] text-ink">
                {local(config.fromLabel)} – {local(config.toLabel)}
            </h1>
            {activeLine && (
                <div className="mt-3 flex items-center gap-2.5 text-sm font-bold text-ink-2">
                    {activeLine.number != null && (
                        <LineBadge number={activeLine.number} color={activeLine.hex_color ?? undefined} />
                    )}
                    {activeLine.operator && (
                        <span>
                            <span className="text-ink-3">{t('intercity.operator')}: </span>
                            {activeLine.operator}
                        </span>
                    )}
                </div>
            )}

            <div
                role="region"
                aria-label={t('intercity.mapTitle')}
                className="relative mt-5 h-60 overflow-hidden rounded-card bg-surface-2 lg:h-80"
            >
                <ClientOnly>
                    {() => (
                        <Suspense fallback={null}>
                            <CorridorMap lines={lines} stopsByLine={stopsByLine} activeLineId={activeLineId} />
                        </Suspense>
                    )}
                </ClientOnly>
            </div>

            {lines.length >= 2 && (
                <SegmentedControl
                    className="mt-4"
                    value={activeLine?.id}
                    onChange={setActiveLineId}
                    options={lines.map((dir) => ({
                        value: dir.id,
                        label: `→ ${destLabel(name(dir), dir.direction)}`,
                    }))}
                />
            )}

            {availableTabs.length > 1 && (
                <SegmentedControl
                    className="mt-3"
                    value={tab}
                    onChange={setActiveTab}
                    options={availableTabs.map((type) => ({ value: type, label: t(`day.${type}`) }))}
                />
            )}

            <section className="mt-6">
                <h2 className="m-0 mb-2.5 text-base font-extrabold tracking-[-0.01em] text-ink">{t('intercity.stops')}</h2>
                {lines.length === 0 ? (
                    <p className="rounded-card bg-surface-2 px-4 py-6 text-center text-sm font-bold text-ink-2">
                        {t('intercity.noData')}
                    </p>
                ) : (
                    <ol className="m-0 flex list-none flex-col gap-2 p-0">
                        {stops.map((entry, idx) => {
                            const deps = (departuresByEntry[entry.id] ?? [])
                                .filter((d) => d.day_type === tab || d.day_type === 'everyday')
                                .map((d) => d.departure?.slice(0, 5))
                                .filter(Boolean)
                                .sort();
                            return (
                                <li key={entry.id} className="rounded-card bg-surface-2 px-3.5 py-3">
                                    <p className="m-0 flex items-baseline gap-2 text-[15px] font-bold text-ink">
                                        <span className="w-5 flex-none text-right text-xs font-bold text-ink-3 tnum">{idx + 1}</span>
                                        {name(entry.locations)}
                                    </p>
                                    {deps.length > 0 ? (
                                        <div className="mt-2 flex flex-wrap gap-1.5 pl-7">
                                            {deps.map((time, i) => (
                                                <span
                                                    key={`${time}-${i}`}
                                                    className="rounded-lg bg-surface px-2 py-0.5 text-[13.5px] font-bold text-ink-2 tnum"
                                                >
                                                    {time}
                                                </span>
                                            ))}
                                        </div>
                                    ) : (
                                        <p className="m-0 mt-1 pl-7 text-[13px] text-ink-3">-</p>
                                    )}
                                </li>
                            );
                        })}
                    </ol>
                )}
                <p className="m-0 mt-2 text-xs font-medium text-ink-3">{t('timetable.source')}</p>
            </section>

            <Link
                to="/planer"
                className="mt-6 flex h-[50px] items-center justify-center gap-2 rounded-[15px] bg-accent text-[15px] font-extrabold text-accent-ink! no-underline"
            >
                <Icon name="route" size={19} />
                {t('intercity.cta')}
            </Link>

            <section className="mt-8">
                <h2 className="m-0 mb-1 text-base font-extrabold tracking-[-0.01em] text-ink">{t('intercity.otherRoutes')}</h2>
                <ul className="m-0 list-none p-0">
                    {otherRoutes.map(([key, other]) => (
                        <li key={key}>
                            <Link
                                to={other.canonical}
                                className="-mx-2.5 flex items-center justify-between rounded-xl px-2.5 py-[9px] text-sm font-bold text-ink! no-underline hover:bg-surface-2"
                            >
                                {local(other.fromLabel)} → {local(other.toLabel)}
                                <Icon name="chev" size={18} className="text-ink-3" />
                            </Link>
                        </li>
                    ))}
                </ul>
            </section>
        </>
    );
};

export default InterCityRoute;
