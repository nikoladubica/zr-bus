import { lazy, Suspense, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';

import ClientOnly from '../Elements/Map/ClientOnly';
import PageHead from '../Elements/PageHead';
import VillageLineCard from '../Elements/Suburban/VillageLineCard';
import { Eyebrow, Icon, SegmentedControl } from '../UI';
import useHydrated from '../../hooks/useHydrated';
import useLanguage from '../../hooks/useLanguage';
import useNow from '../../hooks/useNow';
import { useVillage } from '../../hooks/useSuburban';
import { belgradeDayType } from '../../utils/planner';

const CorridorMap = lazy(() => import('../Elements/Map/CorridorMap'));

const SITE_URL = import.meta.env.VITE_SITE_URL ?? 'https://zrbus.ddns.net';
const DAYS = ['workday', 'saturday', 'sunday'];

const titleFromSlug = (slug) =>
    slug.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

const Village = () => {
    const { mesto } = useParams();
    const { t, name, local } = useLanguage();
    const { village, status } = useVillage(mesto);
    const [activeId, setActiveId] = useState(null);
    const [dayChoice, setDay] = useState(null);
    const hydrated = useHydrated();
    const now = useNow();
    const day = dayChoice ?? (hydrated ? belgradeDayType(now) : 'workday');

    const lines = useMemo(() => village?.lines ?? [], [village]);
    const active = lines.find((line) => line.id === activeId) ?? lines[0] ?? null;
    const main = lines.filter((line) => line.own || line.category !== 'suburban');
    const passing = lines.filter((line) => !line.own && line.category === 'suburban');
    const card = (line) => (
        <VillageLineCard
            key={line.id}
            line={line}
            day={day}
            active={line.id === active?.id}
            onSelect={() => setActiveId(line.id)}
        />
    );

    const mapLines = useMemo(
        () => lines.map((line) => ({ id: line.id, hex_color: line.hex_color, route: line.route })),
        [lines],
    );
    const stopsByLine = useMemo(
        () => Object.fromEntries(lines.map((line) => [line.id, line.stops.map((s) => ({ locations: s.location }))])),
        [lines],
    );

    const label = village?.name ?? titleFromSlug(mesto);
    const canonical = `/prigradski/${mesto}`;
    const jsonLd = village
        ? [
              {
                  '@context': 'https://schema.org',
                  '@type': 'BreadcrumbList',
                  itemListElement: [
                      { '@type': 'ListItem', position: 1, name: 'ZR Bus', item: `${SITE_URL}/` },
                      { '@type': 'ListItem', position: 2, name: 'Prigradski prevoz', item: `${SITE_URL}/prigradski` },
                      { '@type': 'ListItem', position: 3, name: village.name, item: `${SITE_URL}${canonical}` },
                  ],
              },
          ]
        : null;

    return (
        <>
            <PageHead
                title={`Autobus Zrenjanin – ${label}: red vožnje i stajališta | ZR Bus`}
                description={`Prigradski autobus Zrenjanin – ${label}: trasa, stajališta i polasci u oba smera, radnim danom, subotom i nedeljom.`}
                canonical={canonical}
                jsonLd={jsonLd}
            />

            <Link to="/prigradski" className="inline-flex items-center gap-1 text-[13px] font-bold text-ink-2! no-underline hover:text-ink!">
                <Icon name="back" size={16} />
                {t('suburban.back')}
            </Link>
            <Eyebrow className="mt-4">{t('suburban.eyebrow')}</Eyebrow>
            <h1 className="m-0 mt-1 text-[26px]! leading-[1.1] font-extrabold tracking-[-0.03em] text-ink">{local(label)}</h1>

            {status === 'loading' && <p className="m-0 mt-4 text-sm font-semibold text-ink-3">{t('suburban.loading')}</p>}
            {status === 'error' && <p className="m-0 mt-4 text-sm font-semibold text-ink-2">{t('suburban.error')}</p>}
            {status === 'notfound' && <p className="m-0 mt-4 text-sm font-semibold text-ink-2">{t('suburban.notFound')}</p>}

            {village && (
                <>
                    <div
                        role="region"
                        aria-label={t('intercity.mapTitle')}
                        className="relative mt-5 h-60 overflow-hidden rounded-card bg-surface-2 lg:h-80"
                    >
                        <ClientOnly>
                            {() => (
                                <Suspense fallback={null}>
                                    <CorridorMap lines={mapLines} stopsByLine={stopsByLine} activeLineId={active?.id} />
                                </Suspense>
                            )}
                        </ClientOnly>
                    </div>

                    {active && (
                        <ol className="m-0 mt-3 flex list-none flex-wrap items-center gap-x-1.5 gap-y-1 p-0 text-[13px] font-semibold text-ink-2" aria-label={t('suburban.stops')}>
                            {active.stops.map((stop, i) => (
                                <li key={stop.id} className="flex items-center gap-1.5">
                                    {i > 0 && <span aria-hidden="true" className="text-ink-3">›</span>}
                                    <span className={stop.location.city === village.name ? 'font-extrabold text-ink' : ''}>
                                        {name(stop.location)}
                                    </span>
                                </li>
                            ))}
                        </ol>
                    )}

                    <section className="mt-6">
                        <h2 className="m-0 mb-2.5 text-base font-extrabold tracking-[-0.01em] text-ink">{t('suburban.lines')}</h2>
                        <SegmentedControl
                            className="mb-3"
                            value={day}
                            onChange={setDay}
                            options={DAYS.map((type) => ({ value: type, label: t(`day.${type}`) }))}
                        />
                        <div className="flex flex-col gap-2">{main.map(card)}</div>
                        {passing.length > 0 && (
                            <details className="mt-3" open={main.length === 0}>
                                <summary className="cursor-pointer py-1.5 text-sm font-extrabold text-ink">
                                    {t('suburban.passingLines', { n: passing.length })}
                                </summary>
                                <div className="mt-2 flex flex-col gap-2">{passing.map(card)}</div>
                            </details>
                        )}
                        <p className="m-0 mt-3 text-xs font-medium text-ink-3">{t('suburban.source')}</p>
                    </section>
                </>
            )}
        </>
    );
};

export default Village;
