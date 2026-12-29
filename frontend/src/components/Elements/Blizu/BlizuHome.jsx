import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';

import DepartureBoard from './DepartureBoard';
import GuideCard from './GuideCard';
import HeroCard from './HeroCard';
import InstallCard from './InstallCard';
import LocationPrompt from './LocationPrompt';
import NearbyStops from './NearbyStops';
import SavedStrip from './SavedStrip';
import StopHeader from './StopHeader';
import StopDetailView from '../StopDetailView';
import { Card } from '../../UI';
import useLanguage from '../../../hooks/useLanguage';
import useNow from '../../../hooks/useNow';
import useTimetable from '../../../hooks/useTimetable';
import useTransit from '../../../hooks/useTransit';
import {
    BOARD_WINDOW_MIN,
    FALLBACK_STOP_ID,
    FAR_AWAY_M,
    clockLabel,
    dayTypeOf,
    firstDepartureOf,
    groupDepartures,
    minuteOfDay,
    nextDayTypeOf,
} from '../../../utils/departures';
import { kreniFromDeparture } from '../../../utils/kreni';
import { bboxOf } from '../../../utils/mapGeometry';
import { placeTargetParam } from '../../../utils/places';
import mapView from '../../../utils/mapView';
import { ACCESS_RADIUS_M, streetMeters, walkDistances, walkMeters, walkMinutes } from '../../../utils/walking';
import useStore from '../../../store/client/useStore';

// Stops within this distance are measured along streets; farther ones keep the estimate.
const STREET_RADIUS_M = 2000;

const Skeleton = () => (
    <div className="mt-3.5 flex flex-col gap-3 animate-pulse" aria-hidden="true">
        <div className="h-[170px] rounded-[22px] bg-surface-2" />
        <div className="h-14 rounded-card bg-surface-2" />
        <div className="h-14 rounded-card bg-surface-2" />
    </div>
);

const BlizuHome = () => {
    const { t, name } = useLanguage();
    const navigate = useNavigate();
    const now = useNow();
    const nowMin = minuteOfDay(now);
    const day = dayTypeOf(now);
    const transit = useTransit(day);
    const { stops, stopsById, colors, ready, status, timetable, retry, hasDepartures, departuresAt, stationDeparturesAt, stationIds } =
        transit;

    const currentLocation = useStore((state) => state.currentLocation);
    const geoError = useStore((state) => state.geoError);
    const getCurrentLocation = useStore((state) => state.getCurrentLocation);
    const locationOutside = useStore((state) => state.locationOutside);
    const startDemoPicking = useStore((state) => state.startDemoPicking);
    const selectedStopId = useStore((state) => state.selectedStopId);
    const openStop = useStore((state) => state.fetchStopDepartures);
    const closeStop = useStore((state) => state.clearSelectedStop);
    const favourites = useStore((state) => state.favourites);
    const toggleFavourite = useStore((state) => state.toggleFavourite);
    const places = useStore((state) => state.places);
    const setKreni = useStore((state) => state.setKreni);
    const walkGraph = useStore((state) => state.walkGraph);
    const loadWalkGraph = useStore((state) => state.loadWalkGraph);

    const [focusedId, setFocusedId] = useState(null);
    const topRef = useRef(null);

    const meLat = currentLocation?.lat;
    const meLng = currentLocation?.lng;
    const me = useMemo(
        () => (meLat != null && meLng != null ? { lat: Number(meLat), lng: Number(meLng) } : null),
        [meLat, meLng],
    );

    useEffect(() => {
        if (me) loadWalkGraph();
    }, [me, loadWalkGraph]);

    const ranked = useMemo(() => {
        if (!me || !ready) return [];
        const withDepartures = stops.filter((stop) => hasDepartures(stop.id));
        const pool = withDepartures.length ? withDepartures : stops;
        const targets = pool.map((stop) => ({ id: stop.id, lat: stop.location.lat, lng: stop.location.lng }));
        const street = walkDistances(walkGraph, me, targets, STREET_RADIUS_M);
        return pool
            .map((stop) => ({ stop, meters: street.get(stop.id) ?? Math.max(walkMeters(me, stop.location), STREET_RADIUS_M) }))
            .sort((a, b) => a.meters - b.meters);
    }, [me, ready, stops, hasDepartures, walkGraph]);

    const metersTo = useCallback(
        (id, location) => ranked.find((entry) => entry.stop.id === id)?.meters ?? streetMeters(walkGraph, me, location),
        [ranked, walkGraph, me],
    );

    let locationState = 'pending';
    if (me) locationState = ranked.length && ranked[0].meters > FAR_AWAY_M ? 'outside' : 'ready';
    else if (locationOutside) locationState = 'outside';
    else if (geoError) locationState = 'denied';
    const usable = locationState === 'ready';

    const autoId = usable ? (ranked[0]?.stop.id ?? null) : null;
    const fallbackId = locationState === 'denied' || locationState === 'outside' ? FALLBACK_STOP_ID : null;
    const stopId = focusedId ?? autoId ?? fallbackId;
    const stop = stopId != null ? (stopsById.get(stopId) ?? null) : null;
    const activeId = selectedStopId ?? stopId;

    const meters = usable && stop ? metersTo(stop.id, stop.location) : null;
    const walk = meters != null ? walkMinutes(meters) : 0;

    const nameOf = useCallback((id) => name(stopsById.get(id)?.location), [name, stopsById]);

    // The fallback is a whole station (Centar), whose platforms are served by different lines.
    const isFallback = stopId != null && stopId === fallbackId;
    const departures = useMemo(() => {
        if (!ready || stopId == null) return [];
        return isFallback ? stationDeparturesAt(stopId, nowMin) : departuresAt(stopId, nowMin);
    }, [ready, stopId, isFallback, departuresAt, stationDeparturesAt, nowMin]);
    const groups = useMemo(() => groupDepartures(departures), [departures]);
    const soonGroups = useMemo(
        () => groups.filter((group) => group.times[0].until <= BOARD_WINDOW_MIN),
        [groups],
    );
    const boardGroups = (soonGroups.length ? soonGroups : groups).slice(0, 6);

    const second = focusedId == null && usable && ranked[1]?.meters <= ACCESS_RADIUS_M ? ranked[1] : null;

    const hero = useMemo(() => {
        if (!ready || !stop) return null;
        const candidates = [{ id: stopId, list: departures, walk, meters }];
        if (second) {
            candidates.push({
                id: second.stop.id,
                list: departuresAt(second.stop.id, nowMin),
                walk: walkMinutes(second.meters),
                meters: second.meters,
            });
        }
        let best = null;
        candidates.forEach((candidate) => {
            const pick = candidate.list.find((departure) => departure.until >= candidate.walk);
            if (pick && (!best || pick.mins < best.departure.mins)) best = { departure: pick, ...candidate };
        });
        return best;
    }, [ready, stop, stopId, departures, walk, meters, second, departuresAt, nowMin]);

    const nearby = useMemo(() => {
        if (!usable) return [];
        const items = [];
        for (const entry of ranked) {
            if (items.length >= 3 || entry.meters > ACCESS_RADIUS_M) break;
            if (entry.stop.id === stopId) continue;
            const nearGroups = groupDepartures(departuresAt(entry.stop.id, nowMin));
            if (!nearGroups.length) continue;
            items.push({
                stop: entry.stop,
                meters: entry.meters,
                walk: walkMinutes(entry.meters),
                groups: nearGroups.slice(0, 2),
            });
        }
        return items;
    }, [usable, ranked, stopId, departuresAt, nowMin]);

    const favouriteStops = useMemo(
        () => favourites.map((id) => stopsById.get(id)).filter(Boolean),
        [favourites, stopsById],
    );

    const timetableEmpty = ready && timetable?.departures === 0;
    const noMoreToday = ready && !timetableEmpty && stop != null && departures.length === 0;
    const tomorrow = useTimetable(noMoreToday ? nextDayTypeOf(now) : null);
    const firstTomorrow = noMoreToday
        ? firstDepartureOf(tomorrow.timetable, isFallback ? stationIds(stopId) : stopId)
        : null;

    const isWeekend = day !== 'workday';

    useEffect(() => {
        const target = activeId != null ? stopsById.get(activeId) : null;
        if (!target) return undefined;
        let walkTo = null;
        if (usable) walkTo = { locationId: activeId, minutes: walkMinutes(metersTo(activeId, target.location)) };
        else if (!me) walkTo = { locationId: activeId };
        mapView.set({ mode: 'nearby', selectedStop: activeId, walkTo });

        const points = [[Number(target.location.lng), Number(target.location.lat)]];
        if (usable) points.push([me.lng, me.lat]);
        // Nobody chose the fallback stop, so show the city instead of zooming in on it.
        const overview = activeId === fallbackId && focusedId == null && selectedStopId == null;
        const timer = setTimeout(() => mapView.fit(overview ? 'core' : bboxOf(points)), 350);
        return () => clearTimeout(timer);
    }, [activeId, fallbackId, focusedId, selectedStopId, usable, me, stopsById, metersTo]);

    useEffect(
        () => () => {
            if (mapView.get().mode === 'nearby') mapView.reset();
            closeStop();
        },
        [closeStop],
    );

    const pickStop = useCallback((id) => {
        setFocusedId(id);
        topRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }, []);

    const openPlace = useCallback(
        (place) => {
            const param = placeTargetParam(place);
            if (param) navigate(`/planer?to=${param}`);
        },
        [navigate],
    );

    const setPlace = useCallback(() => navigate('/sacuvano'), [navigate]);

    const startGo = useCallback(
        (departure) => {
            const kreni = kreniFromDeparture(departure, stopsById);
            if (!kreni) return;
            setKreni(kreni);
            navigate('/kreni');
        },
        [navigate, setKreni, stopsById],
    );

    if (selectedStopId != null) return <StopDetailView />;

    const fromLabel =
        hero && hero.id !== stopId
            ? `${t('home.fromStop', { name: nameOf(hero.id) })} · ${t('home.walk', { n: hero.walk })}`
            : null;

    return (
        <div ref={topRef} className="px-4 pt-0.5 pb-8">
            {locationState !== 'ready' && (
                <LocationPrompt
                    state={locationState}
                    stops={stops}
                    value={focusedId}
                    onPick={pickStop}
                    onRetry={getCurrentLocation}
                    onDemo={startDemoPicking}
                />
            )}

            <InstallCard />

            {status === 'error' && (
                <Card className="flex flex-col gap-3">
                    <p className="m-0 text-[15px] font-bold text-ink">{t('home.loadError')}</p>
                    <button
                        type="button"
                        onClick={retry}
                        className="h-11 border-0 rounded-control bg-accent text-accent-ink font-extrabold text-[15px] cursor-pointer"
                    >
                        {t('home.locRetry')}
                    </button>
                </Card>
            )}

            {status !== 'error' && !ready && stopId != null && <Skeleton />}
            {status !== 'error' && !ready && stopId == null && locationState === 'ready' && <Skeleton />}

            {ready && stop && (
                <>
                    <StopHeader
                        stop={stop}
                        colors={colors}
                        eyebrow={usable && focusedId == null ? t('home.stopEyebrow') : t('home.stopEyebrowPicked')}
                        walk={walk}
                        meters={meters}
                        isFav={favourites.includes(stop.id)}
                        onToggleFav={() => toggleFavourite(stop.id)}
                        onOpen={() => openStop(stop.id)}
                    />

                    {timetableEmpty && (
                        <Card className="mt-3.5 text-[15px] font-bold text-ink">
                            {isWeekend ? t('home.weekendMissing') : t('home.noTimetableToday')}
                        </Card>
                    )}

                    {noMoreToday && (
                        <Card className="mt-3.5">
                            <p className="m-0 text-[15px] font-bold text-ink">{t('home.noMoreToday')}</p>
                            {firstTomorrow != null && (
                                <p className="mt-1 mb-0 text-sm font-medium text-ink-2 tnum">
                                    {t('home.firstTomorrow', { time: clockLabel(firstTomorrow) })}
                                </p>
                            )}
                        </Card>
                    )}

                    {hero && (
                        <HeroCard
                            departure={hero.departure}
                            walk={hero.walk}
                            showLeave={usable}
                            fromLabel={fromLabel}
                            nameOf={nameOf}
                            onGo={startGo}
                        />
                    )}

                    {!hero && departures.length > 0 && (
                        <Card className="mt-3.5 text-sm font-semibold text-ink-2">{t('home.noneCatchable')}</Card>
                    )}

                    {!timetableEmpty && !noMoreToday && (
                        <DepartureBoard
                            groups={boardGroups}
                            soonWindow={soonGroups.length > 0}
                            nameOf={nameOf}
                            onShowAll={() => openStop(stop.id)}
                        />
                    )}

                    <NearbyStops items={nearby} nameOf={nameOf} onPick={pickStop} />
                </>
            )}

            <SavedStrip
                places={places}
                stops={favouriteStops}
                onPickStop={pickStop}
                onOpenPlace={openPlace}
                onSetPlace={setPlace}
            />
            <GuideCard />
        </div>
    );
};

export default BlizuHome;
