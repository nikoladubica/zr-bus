import { useCallback, useEffect, useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';

import LineLadder from './LineLadder';
import StopDetailView from '../StopDetailView';
import { Eyebrow, Icon, LineBadge, SegmentedControl } from '../../UI';
import { bboxOf } from '../../../utils/mapGeometry';
import { mapView } from '../../../utils/mapView';
import { clockLabel, dayTypeOf, FALLBACK_STOP_ID, minuteOfDay, whenText } from '../../../utils/departures';
import { TRANSFER_RADIUS_M, walkMeters } from '../../../utils/walking';
import useLanguage from '../../../hooks/useLanguage';
import useLineDetail from '../../../hooks/useLineDetail';
import useMapNetwork from '../../../hooks/useMapNetwork';
import useMediaQuery from '../../../hooks/useMediaQuery';
import useNow from '../../../hooks/useNow';
import useTimetable from '../../../hooks/useTimetable';
import useStore from '../../../store/client/useStore';

const averageGap = (times) =>
    times.length >= 2 ? Math.round((times[times.length - 1] - times[0]) / (times.length - 1)) : null;

const LineDetail = ({ number }) => {
    const { t, name } = useLanguage();
    const navigate = useNavigate();
    const [params] = useSearchParams();
    const isDesktop = useMediaQuery('(min-width: 1024px)');
    const now = useNow();
    const nowMin = minuteOfDay(now);
    const detail = useLineDetail(number, 'workday');
    const { routes, colors, stops, stopsById, stationIds } = useMapNetwork();
    const { timetable: todayTimetable } = useTimetable(dayTypeOf(now));

    const selectedStopId = useStore((state) => state.selectedStopId);
    const closeStop = useStore((state) => state.clearSelectedStop);
    const openStop = useStore((state) => state.fetchStopDepartures);
    const openStopPopup = useStore((state) => state.openStopPopup);
    const closeStopPopup = useStore((state) => state.closeStopPopup);
    const flyToStop = useStore((state) => state.flyToStop);

    const variantCount = detail?.variants.length ?? 0;
    const requested = parseInt(params.get('smer'), 10);
    const index = Number.isInteger(requested) && requested >= 0 && requested < variantCount ? requested : 0;
    const variant = detail?.variants[index] ?? null;
    const canonical = detail?.number ?? null;
    const direction = variant ? variant.direction ?? 'A' : 'A';

    const bbox = useMemo(() => {
        if (!canonical) return null;
        const points = routes.features
            .filter((feature) => feature.properties.number === canonical)
            .flatMap((feature) => feature.geometry.coordinates);
        return bboxOf(points);
    }, [routes, canonical]);

    useEffect(() => {
        if (!canonical) return;
        mapView.set({ mode: 'line', selectedLine: canonical, selectedDirection: direction, highlightLine: null, journey: null, walkTo: null });
    }, [canonical, direction]);

    useEffect(() => {
        if (!bbox) return undefined;
        const timer = setTimeout(() => mapView.fit(bbox), 350);
        return () => clearTimeout(timer);
    }, [bbox, canonical]);

    useEffect(
        () => () => {
            mapView.set({ mode: 'network', selectedLine: null, selectedDirection: 'A', highlightLine: null, hoverStop: null });
            closeStopPopup();
            closeStop();
        },
        [closeStop, closeStopPopup],
    );

    const rows = useMemo(() => {
        if (!variant) return [];
        const todayEntries = todayTimetable?.lines?.[variant.id] ?? [];
        return variant.ids
            .map((id, i) => {
                const stop = stopsById.get(id);
                if (!stop) return null;
                const transfers = new Set();
                stops.forEach((other) => {
                    if (other.id === stop.id || walkMeters(stop.location, other.location) <= TRANSFER_RADIUS_M) {
                        other.numbers.forEach((n) => n !== canonical && transfers.add(n));
                    }
                });
                const todayTimes = todayEntries[i]?.[0] === id ? todayEntries[i][1] : [];
                const nextMins = todayTimes.find((mins) => mins >= nowMin);
                return {
                    key: `${id}-${i}`,
                    stop,
                    end: i === 0 || i === variant.ids.length - 1,
                    transfers: [...transfers].sort((a, b) => parseInt(a, 10) - parseInt(b, 10) || a.localeCompare(b)),
                    colors,
                    next: nextMins != null ? whenText(nextMins - nowMin, nextMins, t) : null,
                };
            })
            .filter(Boolean);
    }, [variant, stopsById, stops, canonical, colors, todayTimetable, nowMin, t]);

    const facts = useMemo(() => {
        if (!variant?.series) return null;
        const first = variant.series[0]?.[1] ?? [];
        const centarIds = stationIds(FALLBACK_STOP_ID);
        const centar = variant.series.find(([id, times]) => centarIds.includes(id) && times.length > 0);
        const reference = centar ?? variant.series.find(([, times]) => times.length > 0) ?? variant.series[0];
        return {
            first: first[0] ?? null,
            last: first[first.length - 1] ?? null,
            gap: reference ? averageGap(reference[1]) : null,
            referenceId: reference?.[0] ?? null,
        };
    }, [variant, stationIds]);

    const handleSelect = useCallback(
        (id) => {
            if (isDesktop) openStopPopup(id);
            else {
                openStop(id);
                flyToStop(id);
            }
        },
        [isDesktop, openStopPopup, openStop, flyToStop],
    );

    const handleHover = useCallback((id) => mapView.set({ hoverStop: id }), []);

    const handleDirection = useCallback(
        (value) => navigate(`/linije/${String(number).toLowerCase()}?smer=${value}`, { replace: true }),
        [navigate, number],
    );

    if (selectedStopId != null) return <StopDetailView />;

    const back = (
        <Link to="/linije" className="mb-3 inline-flex items-center gap-1 text-[13.5px] font-bold text-ink-2! no-underline">
            <Icon name="back" size={16} />
            {t('lines.back')}
        </Link>
    );

    if (!detail) {
        return (
            <div className="px-[22px] pt-[22px] pb-7">
                {back}
                <p className="m-0 text-sm text-ink-2">{stops.length ? t('lines.notFound') : t('lines.loading')}</p>
            </div>
        );
    }

    const fromName = variant?.fromId != null ? name(stopsById.get(variant.fromId)?.location) : '';
    const destName = (v) => (v.destId != null ? name(stopsById.get(v.destId)?.location) : '');
    const title = variant?.loop ? `${fromName} ↻` : `${fromName} ↔ ${destName(variant)}`;
    const referenceName = facts?.referenceId != null ? name(stopsById.get(facts.referenceId)?.location) : '';

    return (
        <div className="px-[22px] pt-[22px] pb-7">
            {back}
            <div className="flex items-center gap-3.5">
                <LineBadge number={detail.number} color={detail.color} size="lg" />
                <div className="min-w-0">
                    <h1 className="m-0 text-[21px]! leading-[1.2] font-extrabold tracking-[-0.02em] text-ink">{title}</h1>
                    {variant?.loop && <Eyebrow className="mt-1 text-[10.5px]">{t('lines.loop')}</Eyebrow>}
                </div>
            </div>

            {variantCount > 1 && (
                <SegmentedControl
                    className="mt-3.5"
                    value={index}
                    onChange={handleDirection}
                    options={detail.variants.map((v, i) => ({ value: i, label: `→ ${destName(v)}` }))}
                />
            )}

            <div className="mt-3 grid grid-cols-4 gap-2">
                {[
                    [rows.length, 'lines.stopsLabel'],
                    [facts?.first != null ? clockLabel(facts.first) : null, 'lines.firstDep'],
                    [facts?.last != null ? clockLabel(facts.last) : null, 'lines.lastDep'],
                    [facts?.gap != null ? `~${facts.gap}` : null, 'lines.headwayLabel'],
                ].map(([value, key]) => (
                    <div key={key} className="rounded-[14px] bg-surface-2 px-2.5 py-[11px]">
                        <b className="block text-lg font-extrabold tracking-[-0.02em] text-ink tnum">{value ?? '—'}</b>
                        <span className="block text-[11px] font-semibold leading-[1.25] text-ink-3">{t(key)}</span>
                    </div>
                ))}
            </div>
            <p className="mt-2 mb-0 text-xs font-medium leading-[1.45] text-ink-3">
                {facts?.first == null
                    ? t('lines.noService')
                    : `${t('lines.departFrom', { stop: fromName })} ${t('lines.headwayAt', { stop: referenceName })}`}
                {variant?.loop ? ` ${t('lines.loopNote')}` : ''}
            </p>

            <div className="mt-6 flex items-baseline justify-between">
                <h2 className="m-0 text-base font-extrabold tracking-[-0.01em] text-ink">{t('lines.ladder')}</h2>
                <Eyebrow className="text-[10.5px]">{t('lines.transfer')}</Eyebrow>
            </div>
            <LineLadder color={detail.color} rows={rows} onSelect={handleSelect} onHover={handleHover} />

            {variant && (
                <Link
                    to={`/red-voznje/${variant.id}`}
                    className="mt-5 grid h-11 place-items-center rounded-[13px] bg-surface-2 text-sm font-bold text-ink! no-underline hover:bg-surface-3"
                >
                    {t('lines.fullTimetable')}
                </Link>
            )}
        </div>
    );
};

export default LineDetail;
