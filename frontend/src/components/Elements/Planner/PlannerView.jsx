import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useNavigationType, useSearchParams } from 'react-router';

import PlaceSuggestions from './PlaceSuggestions';
import PlanForm from './PlanForm';
import QuickDestinations from './QuickDestinations';
import TimePanel from './TimePanel';
import TripCard from './TripCard';
import TripDetail from './TripDetail';
import { Card, Chip, Eyebrow, Icon } from '../../UI';
import useLanguage from '../../../hooks/useLanguage';
import useMapNetwork from '../../../hooks/useMapNetwork';
import useMediaQuery from '../../../hooks/useMediaQuery';
import useNow from '../../../hooks/useNow';
import usePlaceResolver from '../../../hooks/usePlaceResolver';
import useTripPlan from '../../../hooks/useTripPlan';
import { clockLabel } from '../../../utils/departures';
import { mapView } from '../../../utils/mapView';
import { belgradeDayType, belgradeMinuteOfDay } from '../../../utils/planner';
import { clockToMinutes, minutesToClock } from '../../../utils/plannerUrl';
import { buildJourney } from '../../../utils/tripJourney';
import { ACCESS_RADIUS_M, walkDistances } from '../../../utils/walking';
import useStore from '../../../store/client/useStore';

const HINT_RADIUS_M = 5000;

// Nearest stop on foot (along streets when the walking graph is loaded), for the no-access check and its hint.
const nearestStop = (place, stops, walker) => {
    if (place.kind === 'stop') return { id: place.locationId, m: 0 };
    const targets = stops.map((stop) => ({ id: stop.id, lat: stop.location.lat, lng: stop.location.lng }));
    let best = null;
    walkDistances(walker, place, targets, HINT_RADIUS_M).forEach((m, id) => {
        if (!best || m < best.m) best = { id, m };
    });
    return best;
};

const PlannerView = () => {
    const { t, name, fmtDistance } = useLanguage();
    const navigate = useNavigate();
    const location = useLocation();
    const navigationType = useNavigationType();
    const [params, setParams] = useSearchParams();
    const isDesktop = useMediaQuery('(min-width: 1024px)');
    const now = useNow();
    const nowMin = belgradeMinuteOfDay(now);
    const day = belgradeDayType(now);
    const { stops, stopsById, routes } = useMapNetwork();

    const currentLocation = useStore((state) => state.currentLocation);
    const geoError = useStore((state) => state.geoError);
    const locationOutside = useStore((state) => state.locationOutside);
    const getCurrentLocation = useStore((state) => state.getCurrentLocation);
    const startDemoPicking = useStore((state) => state.startDemoPicking);
    const snapSheetTo = useStore((state) => state.snapSheetTo);
    const fetchStopDepartures = useStore((state) => state.fetchStopDepartures);
    const rememberPlan = useStore((state) => state.rememberPlan);
    const timetable = useStore((state) => state.timetables[day]) ?? null;
    const walkGraph = useStore((state) => state.walkGraph);

    const fromParam = params.get('from') ?? 'me';
    const toParam = params.get('to');
    const resolve = usePlaceResolver([fromParam, toParam]);
    const at = clockToMinutes(params.get('at'));
    const mode = params.get('mode') === 'arr' ? 'arrive' : 'depart';
    const planAt = mode === 'arrive' ? (at ?? Math.ceil((nowMin + 40) / 30) * 30) : at;

    const from = useMemo(() => resolve(fromParam), [resolve, fromParam]);
    const to = useMemo(() => (toParam ? resolve(toParam) : null), [resolve, toParam]);

    const [field, setField] = useState(() => location.state?.focusField ?? null);
    const [query, setQuery] = useState('');
    const [timeOpen, setTimeOpen] = useState(false);
    const [notice, setNotice] = useState(null);
    const planKey = [fromParam, toParam, at, mode].join('|');
    const [selection, setSelection] = useState({ key: planKey, pick: null, open: false });
    const current = selection.key === planKey ? selection : { key: planKey, pick: null, open: false };

    const [seenKey, setSeenKey] = useState(location.key);
    if (seenKey !== location.key) {
        setSeenKey(location.key);
        if (location.state?.focusField) {
            setField(location.state.focusField);
            setQuery('');
        } else if (location.state?.pickedField) {
            setField(null);
            setQuery('');
        }
    }

    // Going back or reloading keeps the history state, but nothing was picked then.
    const picked =
        location.state?.pickedField && navigationType !== 'POP'
            ? { field: location.state.pickedField, key: location.key }
            : null;

    useEffect(() => {
        const save = () => rememberPlan(location.search);
        save();
        return save;
    }, [location.search, rememberPlan]);

    useEffect(() => {
        if (!notice) return undefined;
        const timer = setTimeout(() => setNotice(null), 4000);
        return () => clearTimeout(timer);
    }, [notice]);

    const needsLocation = (from?.kind === 'me' && from.pending) || (to?.kind === 'me' && to.pending);
    useEffect(() => {
        if (needsLocation && currentLocation?.lat == null) getCurrentLocation();
    }, [needsLocation, currentLocation?.lat, getCurrentLocation]);

    const update = useCallback(
        (patch) => {
            setParams(
                (prev) => {
                    const next = new URLSearchParams(prev);
                    Object.entries(patch).forEach(([key, value]) => {
                        if (value == null || value === '') next.delete(key);
                        else next.set(key, value);
                    });
                    return next;
                },
                { state: null },
            );
        },
        [setParams],
    );

    const { planner, options, reason, state, retry } = useTripPlan({ from, to, at: planAt, mode, nowMin, day });

    const samePlace = !!from && !!to && from.param === to.param;
    const { sel, pickLost } = useMemo(() => {
        const pick = current.pick;
        if (!pick || !options.length) return { sel: 0, pickLost: false };
        const exact = options.findIndex((item) => item.key === pick.key && item.leave === pick.leave);
        if (exact !== -1) return { sel: exact, pickLost: false };
        const sameRoute = options.findIndex((item) => item.key === pick.key && item.leave >= pick.leave);
        return sameRoute !== -1 ? { sel: sameRoute, pickLost: false } : { sel: 0, pickLost: true };
    }, [current.pick, options]);
    const option = options[sel] ?? null;

    const { blocked, nearest } = useMemo(() => {
        if (!from || !to || samePlace) return { blocked: null };
        if (from.missing || to.missing) return { blocked: 'addressMissing' };
        if ((from.pending && from.kind === 'me') || (to.pending && to.kind === 'me')) return { blocked: 'location' };
        if (from.pending || to.pending) return { blocked: 'resolving' };
        if (!stops.length) return { blocked: null };
        const fromStop = nearestStop(from, stops, walkGraph);
        if (!fromStop || fromStop.m > ACCESS_RADIUS_M) return { blocked: 'noAccessFrom', nearest: fromStop };
        const toStop = nearestStop(to, stops, walkGraph);
        if (!toStop || toStop.m > ACCESS_RADIUS_M) return { blocked: 'noAccessTo', nearest: toStop };
        return { blocked: null };
    }, [from, to, samePlace, stops, walkGraph]);

    const routeByLine = useMemo(() => {
        const map = new Map();
        routes.features.forEach((feature) => {
            const id = Number(feature.properties.lineId);
            if (!map.has(id)) map.set(id, feature.geometry);
        });
        return map;
    }, [routes]);

    const journey = useMemo(
        () => (option && from && to ? buildJourney({ option, from, to, stopsById, routes: routeByLine, walker: walkGraph }) : null),
        [option, from, to, stopsById, routeByLine, walkGraph],
    );

    useEffect(() => {
        if (journey) mapView.set({ mode: 'journey', journey, selectedStop: null, walkTo: null });
    }, [journey]);

    const tripSig = journey ? `${from.param}|${to.param}|${option.key}|${option.walkOnly ? 'walk' : option.leave}` : null;
    useEffect(() => {
        if (!tripSig) return undefined;
        const timer = setTimeout(() => mapView.fit('journey'), 450);
        return () => clearTimeout(timer);
    }, [tripSig]);

    useEffect(
        () => () => {
            if (mapView.get().mode === 'journey') mapView.reset();
        },
        [],
    );

    useEffect(() => {
        if (!journey && mapView.get().mode === 'journey') mapView.reset();
    }, [journey]);

    const nameOf = useCallback((id) => {
        const loc = stopsById.get(id)?.location;
        return loc ? name(loc) : '';
    }, [stopsById, name]);

    const pick = (param) => {
        update({ [field === 'from' ? 'from' : 'to']: param });
        setField(null);
        setQuery('');
    };

    const openField = (next) => {
        setField(next);
        setQuery('');
        setTimeOpen(false);
    };

    const swap = () => {
        if (!to) return;
        update({ from: toParam, to: fromParam });
    };

    const setMode = (next) => {
        if (next === 'arrive') update({ mode: 'arr', at: minutesToClock(at ?? Math.ceil((nowMin + 40) / 30) * 30) });
        else update({ mode: null });
    };

    const setAt = (mins) => {
        update({ at: mins == null ? null : minutesToClock(mins) });
        if (mins == null || mode === 'depart') setTimeOpen(false);
    };

    const showDepartures = (stopId) => {
        fetchStopDepartures(stopId);
        navigate('/');
    };

    const selectOption = (index) => {
        const item = options[index];
        setSelection({ key: planKey, pick: item ? { key: item.key, leave: item.leave } : null, open: !isDesktop });
        if (!isDesktop) snapSheetTo('half');
        mapView.fit('journey');
    };

    const timeLabel =
        mode === 'arrive'
            ? t('planner.timeArrive', { time: clockLabel(planAt) })
            : at == null
              ? t('planner.timeNow')
              : t('planner.timeDepart', { time: clockLabel(at) });

    const message = (text, action) => (
        <Card className="mt-4 text-[15px] font-bold text-ink">
            {text}
            {action}
        </Card>
    );

    const locationMissing = locationOutside || geoError;
    const locationMessage = () =>
        message(
            t(locationOutside ? 'planner.locationOutside' : 'planner.locationNeeded'),
            <div className="mt-3 flex flex-wrap gap-2">
                <Chip accent onClick={() => openField('from')}>{t('planner.pickStart')}</Chip>
                {!locationOutside && <Chip onClick={getCurrentLocation}>{t('planner.allowLocation')}</Chip>}
                <Chip onClick={startDemoPicking}>{t('demo.setLong')}</Chip>
            </div>,
        );

    const renderBody = () => {
        if (!to) {
            return (
                <>
                    {from?.kind === 'me' && from.pending && !locationMissing && <p className="mt-4 mb-0 text-sm font-semibold text-ink-3">{t('home.locPending')}</p>}
                    {from?.kind === 'me' && from.pending && locationMissing && locationMessage()}
                    <QuickDestinations from={from} planner={planner} nowMin={nowMin} onPick={(param) => update({ to: param })} />
                    <p className="mt-5 mb-0 flex items-start gap-2 rounded-[14px] bg-surface-2 p-3 text-[13px] font-semibold text-ink-2">
                        <Icon name="pin" size={18} />
                        {t('planner.tip')}
                    </p>
                </>
            );
        }
        if (!from) return message(t('planner.pickStart'));
        if (samePlace) return message(t('planner.samePlace'));
        if (state === 'error') {
            return message(
                t('home.loadError'),
                <div className="mt-3"><Chip accent onClick={retry}>{t('home.locRetry')}</Chip></div>,
            );
        }
        if (state === 'loading' || blocked === 'resolving' || !stops.length) return <p className="mt-4 mb-0 text-sm font-semibold text-ink-3">{t('planner.loading')}</p>;
        if (state === 'no_service') return message(day === 'workday' ? t('home.noTimetableToday') : t('home.weekendMissing'));
        if (blocked === 'location') {
            return locationMissing
                ? locationMessage()
                : <p className="mt-4 mb-0 text-sm font-semibold text-ink-3">{t('home.locPending')}</p>;
        }
        if (blocked) {
            return message(
                t(`planner.${blocked}`),
                nearest && (
                    <p className="mt-2 mb-0 text-sm font-semibold text-ink-3">
                        {t('planner.nearestStopHint', { name: nameOf(nearest.id), dist: fmtDistance(nearest.m) })}
                    </p>
                ),
            );
        }
        if (!options.length) {
            if (reason?.reason === 'later') return message(t('planner.noRouteLater', { time: clockLabel(reason.leave) }));
            return message(t(reason?.reason === 'ended' ? 'planner.noRouteEnded' : 'planner.noRoute'));
        }

        if (!isDesktop && current.open && option && !pickLost) {
            return (
                <TripDetail
                    option={option}
                    from={from}
                    to={to}
                    nowMin={nowMin}
                    isDesktop={false}
                    timetable={timetable}
                    stopsById={stopsById}
                    nameOf={nameOf}
                    onBack={() => setSelection({ ...current, open: false })}
                    onNotice={setNotice}
                />
            );
        }

        return (
            <>
                <div className="mt-4 flex items-center justify-between gap-2">
                    <h2 className="m-0 text-[17px]! font-extrabold text-ink">{t('planner.options', { n: options.length })}</h2>
                    <Chip className="text-xs!">
                        <Icon name="clock" size={14} />
                        {t('planner.timetableChip')}
                    </Chip>
                </div>
                {options.map((item, index) => (
                    <div key={`${item.key}-${item.leave}`}>
                        <TripCard
                            option={item}
                            planner={planner}
                            mode={mode}
                            nowMin={nowMin}
                            selected={index === sel}
                            onSelect={() => selectOption(index)}
                            nameOf={nameOf}
                        />
                        {isDesktop && index === sel && (
                            <TripDetail
                                option={item}
                                from={from}
                                to={to}
                                nowMin={nowMin}
                                isDesktop
                                timetable={timetable}
                                stopsById={stopsById}
                                nameOf={nameOf}
                                onNotice={setNotice}
                            />
                        )}
                    </div>
                ))}
            </>
        );
    };

    return (
        <div
            className={isDesktop ? 'px-[22px] pt-[22px] pb-7' : 'px-4 pt-0.5 pb-8'}
            onKeyDown={(event) => {
                if (event.key !== 'Escape' || !timeOpen) return;
                event.preventDefault();
                setTimeOpen(false);
            }}
        >
            {isDesktop && <Eyebrow>{t('planner.eyebrow')}</Eyebrow>}
            <h1
                className={`mb-3.5 leading-[1.1] font-extrabold text-ink ${
                    isDesktop ? 'mt-2 text-[26px]! tracking-[-0.03em]' : 'mt-0 text-[25px]! tracking-[-0.025em]'
                }`}
            >
                {to ? t('planner.headingHow') : t('planner.headingWhere')}
            </h1>
            <PlanForm
                from={from}
                to={to}
                field={field}
                picked={picked}
                query={query}
                timeLabel={timeLabel}
                timeOpen={timeOpen}
                onQuery={setQuery}
                onField={(next) => (next ? openField(next) : (setField(null), setQuery('')))}
                onSwap={swap}
                onTime={() => {
                    setTimeOpen((open) => !open);
                    setField(null);
                }}
            />
            {timeOpen && !field && (
                <TimePanel mode={mode} at={mode === 'arrive' ? planAt : at} nowMin={nowMin} dayLabel={t(`day.${day}`)} onMode={setMode} onAt={setAt} />
            )}
            {notice && (
                <p role="status" className="mt-3 mb-0 rounded-[12px] bg-ink px-3.5 py-2.5 text-[13px] font-bold text-surface">
                    {notice}
                </p>
            )}
            {field ? (
                <PlaceSuggestions field={field} query={query} onPick={pick} onDepartures={showDepartures} />
            ) : (
                renderBody()
            )}
        </div>
    );
};

export default PlannerView;
