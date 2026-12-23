import { useCallback, useEffect, useMemo } from 'react';
import { Link } from 'react-router';

import StopDetailView from '../StopDetailView';
import { Eyebrow, Icon, LineBadge } from '../../UI';
import { mapView } from '../../../utils/mapView';
import useLanguage from '../../../hooks/useLanguage';
import useLineSummaries from '../../../hooks/useLineSummaries';
import useMapNetwork from '../../../hooks/useMapNetwork';
import useTimetable from '../../../hooks/useTimetable';
import useStore from '../../../store/client/useStore';

const GUIDE_CARDS = [
    { icon: 'bus', title: 'explore.guide1', sub: 'explore.guide1Sub', hash: 'kako-se-vozi' },
    { icon: 'ticket', title: 'explore.guide2', sub: 'explore.guide2Sub', hash: 'karte-i-cene' },
    { icon: 'swap', title: 'explore.guide3', sub: 'explore.guide3Sub', hash: 'od-stanice-do-centra' },
];

const ExploreHome = () => {
    const { t, name, fmtNumber } = useLanguage();
    const { stops, colors } = useMapNetwork();
    const summaries = useLineSummaries();
    const { timetable } = useTimetable('workday');
    const selectedStopId = useStore((state) => state.selectedStopId);
    const highlightLine = useStore((state) => state.mapView.highlightLine);
    const openStopPopup = useStore((state) => state.openStopPopup);
    const closeStopPopup = useStore((state) => state.closeStopPopup);
    const closeStop = useStore((state) => state.clearSelectedStop);

    const hubs = useMemo(
        () =>
            [...stops]
                .sort((a, b) => b.numbers.length - a.numbers.length || a.location.lat_name.localeCompare(b.location.lat_name))
                .slice(0, 4),
        [stops],
    );

    useEffect(() => {
        mapView.set({ mode: 'network', selectedLine: null, journey: null, walkTo: null });
        return () => {
            mapView.set({ highlightLine: null, hoverStop: null });
            closeStopPopup();
            closeStop();
        };
    }, [closeStopPopup, closeStop]);

    const hoverLine = useCallback((number) => mapView.set({ highlightLine: number }), []);
    const hoverStop = useCallback((id) => mapView.set({ hoverStop: id }), []);

    if (selectedStopId != null) return <StopDetailView />;

    return (
        <div className="px-[22px] pt-[22px] pb-7">
            <Eyebrow>{t('explore.eyebrow')}</Eyebrow>
            <h1 className="mt-2 mb-2.5 text-[30px]! leading-[1.08] font-extrabold tracking-[-0.035em] text-ink">
                {t('explore.title', { n: summaries.length })}
            </h1>
            <p className="m-0 text-[14.5px] leading-[1.55] text-ink-2">{t('explore.lead')}</p>

            <div className="mt-[18px] mb-1.5 grid grid-cols-3 gap-2">
                {[
                    [summaries.length, 'explore.statLines'],
                    [stops.length, 'explore.statStops'],
                    [timetable?.departures, 'explore.statDepartures'],
                ].map(([value, key]) => (
                    <div key={key} className="rounded-[14px] bg-surface-2 px-3 py-[11px]">
                        <b className="block text-2xl font-extrabold tracking-[-0.03em] text-ink tnum">
                            {value != null && value > 0 ? fmtNumber(value) : '–'}
                        </b>
                        <span className="block text-xs font-semibold leading-[1.3] text-ink-3">{t(key)}</span>
                    </div>
                ))}
            </div>

            <section className="mt-6">
                <div className="mb-2 flex items-baseline justify-between">
                    <h2 className="m-0 text-base font-extrabold tracking-[-0.01em] text-ink">{t('explore.hubs')}</h2>
                    <Eyebrow className="text-[10.5px]">{t('explore.transfers')}</Eyebrow>
                </div>
                <div className="grid grid-cols-2 gap-2">
                    {hubs.map((stop) => (
                        <button
                            key={stop.id}
                            type="button"
                            onClick={() => openStopPopup(stop.id)}
                            onMouseEnter={() => hoverStop(stop.id)}
                            onMouseLeave={() => hoverStop(null)}
                            onFocus={() => hoverStop(stop.id)}
                            onBlur={() => hoverStop(null)}
                            className="flex flex-col items-start gap-[7px] rounded-[14px] border-0 bg-surface-2 px-3 py-[11px] text-left text-ink cursor-pointer hover:bg-surface-3"
                        >
                            <b className="text-sm font-extrabold tracking-[-0.01em]">{name(stop.location)}</b>
                            <span className="flex flex-wrap gap-[3px]">
                                {stop.numbers.map((number) => (
                                    <LineBadge key={number} number={number} color={colors[number]} size="sm" />
                                ))}
                            </span>
                        </button>
                    ))}
                </div>
            </section>

            <section className="mt-6">
                <div className="mb-2 flex items-baseline justify-between">
                    <h2 className="m-0 text-base font-extrabold tracking-[-0.01em] text-ink">{t('nav.lines')}</h2>
                    <Link to="/linije" className="text-[13px] text-accent! font-bold! no-underline">
                        {t('explore.allLines')}
                    </Link>
                </div>
                <ul className="m-0 list-none p-0">
                    {summaries.map((line) => (
                        <li key={line.number}>
                            <Link
                                to={`/linije/${line.number}`}
                                onMouseEnter={() => hoverLine(line.number)}
                                onMouseLeave={() => hoverLine(null)}
                                onFocus={() => hoverLine(line.number)}
                                onBlur={() => hoverLine(null)}
                                className={`-mx-2.5 grid w-[calc(100%+20px)] grid-cols-[auto_1fr_auto] items-center gap-3 rounded-xl px-2.5 py-[9px] text-ink! no-underline hover:bg-surface-2 ${
                                    highlightLine === line.number ? 'bg-surface-2' : ''
                                }`}
                            >
                                <LineBadge number={line.number} color={line.color} />
                                <span className="min-w-0 text-sm font-bold leading-[1.3]">
                                    {line.from && line.to ? (
                                        <span className="block truncate">{name(line.from)} ↔ {name(line.to)}</span>
                                    ) : (
                                        <span className="block">{t('map.line')} {line.number}</span>
                                    )}
                                    <small className="block text-xs font-semibold text-ink-3 tnum">
                                        {t('explore.lineMeta', { n: line.stopCount })}
                                        {line.headway ? ` · ${t('explore.headway', { n: line.headway })}` : ''}
                                    </small>
                                </span>
                                <Icon name="chev" size={18} className="text-ink-3" />
                            </Link>
                        </li>
                    ))}
                </ul>
            </section>

            <section className="mt-6">
                <div className="mb-2 flex items-baseline justify-between">
                    <h2 className="m-0 text-base font-extrabold tracking-[-0.01em] text-ink">{t('explore.firstTime')}</h2>
                    <Link to="/vodic" className="text-[13px] text-accent! font-bold! no-underline">
                        {t('explore.guideLink')}
                    </Link>
                </div>
                <div className="grid gap-2">
                    {GUIDE_CARDS.map((card) => (
                        <Link
                            key={card.hash}
                            to={`/vodic#${card.hash}`}
                            className="grid grid-cols-[auto_1fr_auto] items-center gap-3 rounded-[14px] border border-hair p-3 text-ink! no-underline hover:bg-surface-2"
                        >
                            <span className="grid h-[38px] w-[38px] place-items-center rounded-[11px] bg-accent-soft text-accent">
                                <Icon name={card.icon} size={20} />
                            </span>
                            <span className="min-w-0">
                                <b className="block text-sm font-extrabold">{t(card.title)}</b>
                                <span className="block text-[12.5px] font-medium text-ink-3">{t(card.sub)}</span>
                            </span>
                            <Icon name="chev" size={18} className="text-ink-3" />
                        </Link>
                    ))}
                </div>
            </section>
        </div>
    );
};

export default ExploreHome;
