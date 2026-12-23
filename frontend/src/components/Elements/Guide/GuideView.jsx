import { useCallback, useEffect, useMemo } from 'react';
import { Link, useLocation } from 'react-router';

import GuideKeyPlaces from './GuideKeyPlaces';
import GuideStationCard from './GuideStationCard';
import StopDetailView from '../StopDetailView';
import { Eyebrow } from '../../UI';
import useKeyPlaces from '../../../hooks/useKeyPlaces';
import useLanguage from '../../../hooks/useLanguage';
import useMediaQuery from '../../../hooks/useMediaQuery';
import useNow from '../../../hooks/useNow';
import useTransit from '../../../hooks/useTransit';
import { mapView } from '../../../utils/mapView';
import { belgradeDayType, belgradeMinuteOfDay } from '../../../utils/planner';
import useStore from '../../../store/client/useStore';

const CENTER_ID = 104;
const SECTIONS = [
    { id: 'kako-se-vozi', label: 'guide.ride' },
    { id: 'kljucna-mesta', label: 'guide.keyPlaces' },
    { id: 'od-stanice-do-centra', label: 'guide.fromStation' },
    { id: 'karte-i-cene', label: 'guide.tickets' },
];

const Section = ({ id, title, children }) => (
    <section id={id} className="mt-7 scroll-mt-4">
        <h2 className="m-0 mb-2.5 text-base font-extrabold tracking-[-0.01em] text-ink">{title}</h2>
        {children}
    </section>
);

const GuideView = () => {
    const { t, name } = useLanguage();
    const { hash } = useLocation();
    const isDesktop = useMediaQuery('(min-width: 1024px)');
    const now = useNow();
    const nowMin = belgradeMinuteOfDay(now);
    const day = belgradeDayType(now);
    const { stops, colors, stationDeparturesAt } = useTransit(day);
    const keyPlaces = useKeyPlaces();
    const planner = useStore((state) => state.getPlanner(day));
    const selectedStopId = useStore((state) => state.selectedStopId);
    const fetchStopDepartures = useStore((state) => state.fetchStopDepartures);
    const openStopPopup = useStore((state) => state.openStopPopup);
    const closeStopPopup = useStore((state) => state.closeStopPopup);
    const flyToStop = useStore((state) => state.flyToStop);
    const closeStop = useStore((state) => state.clearSelectedStop);

    useEffect(() => {
        mapView.set({ mode: 'network', selectedLine: null, journey: null, walkTo: null });
        return () => {
            mapView.set({ highlightLine: null, hoverStop: null });
            closeStopPopup();
            closeStop();
        };
    }, [closeStopPopup, closeStop]);

    useEffect(() => {
        if (!hash || selectedStopId != null) return;
        document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView({ block: 'start' });
    }, [hash, selectedStopId]);

    const hubs = useMemo(() => {
        const sorted = [...stops].sort(
            (a, b) => b.numbers.length - a.numbers.length || a.location.lat_name.localeCompare(b.location.lat_name),
        );
        if (sorted.length < 2) return null;
        const top = sorted.slice(0, 2);
        const all = new Set(stops.flatMap((stop) => stop.numbers));
        const covered = new Set(top.flatMap((stop) => stop.numbers));
        return { top, covered: covered.size, total: all.size };
    }, [stops]);

    const tripTo = useCallback(
        (fromId) => {
            if (!planner) return { state: 'loading' };
            if (!planner.hasService) return { state: 'no_trip' };
            const option = planner.plan(
                { kind: 'stop', locationId: fromId },
                { kind: 'stop', locationId: CENTER_ID },
                { at: nowMin, mode: 'depart', now: nowMin },
            )[0];
            return option ? { state: 'ready', option } : { state: 'no_trip' };
        },
        [planner, nowMin],
    );

    const station = useMemo(() => tripTo(38), [tripTo]);
    const busStation = useMemo(() => tripTo(20), [tripTo]);

    const pickStop = useCallback(
        (id) => {
            if (isDesktop) {
                flyToStop(id);
                openStopPopup(id);
            } else {
                fetchStopDepartures(id);
            }
        },
        [isDesktop, flyToStop, openStopPopup, fetchStopDepartures],
    );

    if (selectedStopId != null) return <StopDetailView />;

    return (
        <div className="px-[22px] pt-[22px] pb-7">
            <Eyebrow>{t('guide.eyebrow')}</Eyebrow>
            <h1 className="mt-2 mb-3 text-[26px]! leading-[1.1] font-extrabold tracking-[-0.03em] text-ink">{t('guide.title')}</h1>

            <nav className="-mx-[22px] flex gap-2 overflow-x-auto px-[22px] pb-1" aria-label={t('nav.guide')}>
                {SECTIONS.map((section) => (
                    <Link
                        key={section.id}
                        to={`/vodic#${section.id}`}
                        className="flex-none rounded-chip bg-surface-2 px-3 py-[7px] text-[13px] font-bold! text-ink! no-underline"
                    >
                        {t(section.label)}
                    </Link>
                ))}
            </nav>

            <Section id="kako-se-vozi" title={t('guide.ride')}>
                <ol className="m-0 grid list-none gap-3 p-0">
                    {[1, 2, 3, 4].map((step) => (
                        <li key={step} className="grid grid-cols-[30px_1fr] items-start gap-3">
                            <span className="grid h-[30px] w-[30px] place-items-center rounded-[10px] bg-ink text-sm font-extrabold text-surface">
                                {step}
                            </span>
                            <span>
                                <b className="mt-1 block text-[14.5px] font-extrabold text-ink">{t(`guide.step${step}`)}</b>
                                <span className="text-[13px] leading-normal text-ink-2">
                                    {step === 4
                                        ? hubs
                                            ? t('guide.hubsText', {
                                                a: name(hubs.top[0].location),
                                                b: name(hubs.top[1].location),
                                                n: hubs.covered,
                                                m: hubs.total,
                                            })
                                            : t('guide.hubsFallback')
                                        : t(`guide.step${step}Text`)}
                                </span>
                            </span>
                        </li>
                    ))}
                </ol>
            </Section>

            <Section id="kljucna-mesta" title={t('guide.keyPlaces')}>
                <GuideKeyPlaces
                    places={keyPlaces}
                    colors={colors}
                    stationDeparturesAt={stationDeparturesAt}
                    nowMin={nowMin}
                    onPick={pickStop}
                />
            </Section>

            <Section id="od-stanice-do-centra" title={t('guide.fromStation')}>
                <div className="grid gap-2.5">
                    <GuideStationCard icon="train" title={t('guide.fromTrain')} fromId={38} toId={CENTER_ID} option={station.option} state={station.state} />
                    <GuideStationCard icon="bus" title={t('guide.fromBus')} fromId={20} toId={CENTER_ID} option={busStation.option} state={busStation.state} />
                </div>
            </Section>

            <Section id="karte-i-cene" title={t('guide.tickets')}>
                <div className="rounded-card border border-dashed border-hair bg-surface-2 p-4">
                    <b className="block text-[14.5px] font-extrabold text-ink">{t('guide.ticketsSoon')}</b>
                    <p className="m-0 mt-1 text-[13px] leading-normal text-ink-2">{t('guide.ticketsText')}</p>
                </div>
            </Section>
        </div>
    );
};

export default GuideView;
