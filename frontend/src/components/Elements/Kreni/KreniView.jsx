import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { useMap } from 'react-map-gl/maplibre';

import { Icon, LineBadge } from '../../UI';
import useAppClock from '../../../hooks/useAppClock';
import useLanguage from '../../../hooks/useLanguage';
import useTimetable from '../../../hooks/useTimetable';
import useWalkTracker from '../../../hooks/useWalkTracker';
import { appNow } from '../../../utils/appClock';
import { clockLabel } from '../../../utils/departures';
import { assess, DEPARTED_AFTER_MIN, LATE_HOLD_MS, nextRunAfter, statusOf } from '../../../utils/kreni';
import { bboxOf } from '../../../utils/mapGeometry';
import { mapView } from '../../../utils/mapView';
import { belgradeDayType, belgradeMinuteOfDay } from '../../../utils/planner';
import useStore from '../../../store/client/useStore';

const FOLLOW_EVERY_MS = 5000;
const VIBRATION = { ok: [60], hurry: [80, 60, 80], arrived: [120], departed: [300] };
const LATE_VIBRATION = [200, 80, 200];
const TONE = { ok: 'text-ok', hurry: 'text-soon', arrived: 'text-ok', departed: 'text-soon', locating: 'text-ink-2' };

const useTick = (intervalMs) => {
    const [now, setNow] = useState(appNow);
    useEffect(() => {
        const timer = setInterval(() => setNow(appNow()), intervalMs);
        return () => clearInterval(timer);
    }, [intervalMs]);
    return now;
};

const KreniView = ({ kreni }) => {
    const { t, name, fmtDistance, fmtNumber } = useLanguage();
    const navigate = useNavigate();
    const location = useLocation();
    const { default: mapRef } = useMap();
    const setKreni = useStore((state) => state.setKreni);
    const openLocationPrompt = useStore((state) => state.openLocationPrompt);
    const isDemo = useStore((state) => state.demoLocation !== null);
    const setMapInsets = useStore((state) => state.setMapInsets);

    const now = useTick(1000);
    const { isDemo: isDemoTime } = useAppClock();
    const day = belgradeDayType(now);
    const nowMin = belgradeMinuteOfDay(now) + now.getSeconds() / 60;
    const { timetable } = useTimetable(day);

    const [depOverride, setDepOverride] = useState(null);
    const [arrived, setArrived] = useState(false);
    const [departed, setDeparted] = useState(false);
    const [lateSince, setLateSince] = useState(null);
    const [lateDismissed, setLateDismissed] = useState(false);
    const [following, setFollowing] = useState(true);
    const [notice, setNotice] = useState(null);
    const [cardHeight, setCardHeight] = useState(0);
    const cardRef = useRef(null);
    const lastFitRef = useRef(0);

    const { stop } = kreni;
    const dep = depOverride ?? kreni.dep;

    const onResume = useCallback(() => {
        setLateSince(null);
        setNotice(t('kreni.resumed'));
    }, [t]);
    const tracker = useWalkTracker({ stop, onResume });
    const { position } = tracker;

    const a = useMemo(
        () => assess({ position, stop, pace: tracker.pace, depMin: dep, nowMin }),
        [position, stop, tracker.pace, dep, nowMin],
    );

    if (!arrived && a?.arrived) setArrived(true);
    if (!departed && nowMin >= dep + DEPARTED_AFTER_MIN) setDeparted(true);

    // With a weak signal the position is old while the clock keeps running, so it says nothing about being late.
    const late = !arrived && !departed && !tracker.weak && Boolean(a?.late);
    if (late && lateSince == null) setLateSince(now.getTime());
    if (!late && lateSince != null) setLateSince(null);
    const mayMiss = late && lateSince != null && now.getTime() - lateSince >= LATE_HOLD_MS;

    let statusKey = 'locating';
    if (arrived) statusKey = 'arrived';
    else if (departed) statusKey = 'departed';
    else if (a) statusKey = statusOf(a.margin);

    const firstStatus = useRef(true);
    useEffect(() => {
        if (firstStatus.current) {
            firstStatus.current = false;
            return;
        }
        navigator.vibrate?.(VIBRATION[statusKey] ?? 0);
    }, [statusKey]);

    const showMayMiss = mayMiss && !lateDismissed;
    useEffect(() => {
        if (showMayMiss) navigator.vibrate?.(LATE_VIBRATION);
    }, [showMayMiss]);

    useEffect(() => {
        if (!notice) return undefined;
        const timer = setTimeout(() => setNotice(null), 4000);
        return () => clearTimeout(timer);
    }, [notice]);

    useEffect(() => {
        mapView.set({
            mode: 'nearby',
            selectedStop: stop.id,
            walkTo: { lat: stop.lat, lng: stop.lng, label: name(stop) },
        });
        mapView.fit(bboxOf([[stop.lng, stop.lat]]));
        return () => {
            if (mapView.get().mode === 'nearby') mapView.reset();
        };
    }, [stop, name]);

    useEffect(() => {
        const node = cardRef.current;
        if (!node || typeof ResizeObserver === 'undefined') return undefined;
        const apply = () => {
            setCardHeight(node.offsetHeight);
            setMapInsets({ top: 24, right: 0, bottom: node.offsetHeight, left: 0 });
        };
        apply();
        const observer = new ResizeObserver(apply);
        observer.observe(node);
        return () => observer.disconnect();
    }, [setMapInsets]);

    useEffect(() => {
        const map = mapRef?.getMap();
        if (!map) return undefined;
        const stopFollowing = () => setFollowing(false);
        map.on('dragstart', stopFollowing);
        return () => map.off('dragstart', stopFollowing);
    }, [mapRef]);

    const lat = position?.lat;
    const lng = position?.lng;
    useEffect(() => {
        if (!following || lat == null) return;
        const stamp = Date.now();
        if (stamp - lastFitRef.current < FOLLOW_EVERY_MS) return;
        lastFitRef.current = stamp;
        mapView.fit(bboxOf([[lng, lat], [stop.lng, stop.lat]]));
    }, [lat, lng, following, stop]);

    const recenter = () => {
        lastFitRef.current = 0;
        setFollowing(true);
    };

    const leave = () => {
        setKreni(null);
        if (location.key !== 'default') navigate(-1);
        else navigate('/', { replace: true });
    };

    const setDemo = () => {
        leave();
        openLocationPrompt();
    };

    const replan = () => {
        const target = kreni.replan ?? '/planer';
        setKreni(null);
        navigate(target, { replace: true, state: kreni.replan ? null : { focusField: 'to' } });
    };

    const nextFrom = Math.max(dep, Math.floor(nowMin));
    const next = useMemo(
        () => (departed ? nextRunAfter(timetable, { lineId: kreni.lineId, stopId: stop.id, fromIdx: kreni.fromIdx }, nextFrom) : null),
        [departed, timetable, kreni, stop.id, nextFrom],
    );

    const takeNext = () => {
        setDepOverride(next);
        setArrived(false);
        setDeparted(false);
        setLateSince(null);
        setLateDismissed(false);
    };

    const untilDep = Math.max(0, Math.ceil(dep - nowMin));
    let departText = t('kreni.departsNow', { time: clockLabel(dep) });
    if (departed) departText = t('kreni.departedBody', { time: clockLabel(dep) });
    else if (untilDep > 0) departText = t('kreni.departs', { time: clockLabel(dep), n: untilDep });
    let leaveText = t('kreni.leavesNow');
    if (departed) leaveText = departText;
    else if (untilDep > 0) leaveText = t('kreni.leavesIn', { n: untilDep });
    const outside = tracker.permission === 'outside';
    const blocked = outside || tracker.permission === 'denied' || tracker.permission === 'unavailable';
    const destName = kreni.dest ? name(kreni.dest) : '';

    return (
        <div className="fixed inset-0 z-[600] pointer-events-none" role="region" aria-label={t('kreni.mapLabel')}>
            {!following && (
                <button
                    type="button"
                    aria-label={t('kreni.recenter')}
                    onClick={recenter}
                    className="pointer-events-auto absolute right-3.5 w-[46px] h-[46px] p-0 grid place-items-center rounded-[15px] border-0 bg-surface shadow-pop text-accent cursor-pointer"
                    style={{ bottom: cardHeight + 14 }}
                >
                    <Icon name="locate" size={22} />
                </button>
            )}

            <section
                ref={cardRef}
                className="pointer-events-auto absolute inset-x-0 bottom-0 max-h-[56dvh] overflow-y-auto rounded-t-sheet bg-surface shadow-pop px-4 pt-5 pb-[calc(env(safe-area-inset-bottom,0px)+18px)]"
            >
                {blocked ? (
                    <>
                        <h1 className="m-0 text-[26px]! leading-tight font-[850] tracking-[-0.03em] text-bad">
                            {t(outside ? 'kreni.outsideTitle' : 'kreni.deniedTitle')}
                        </h1>
                        <p className="mt-2 mb-0 text-[15px] font-medium text-ink-2">
                            {t(`kreni.${tracker.permission}Body`)}
                        </p>
                        {outside && (
                            <button
                                type="button"
                                onClick={setDemo}
                                className="mt-4 w-full h-[50px] rounded-[15px] border-0 bg-accent text-accent-ink text-base font-extrabold cursor-pointer"
                            >
                                {t('demo.setLong')}
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={leave}
                            className={`w-full h-[50px] rounded-[15px] border-0 text-base font-extrabold cursor-pointer ${
                                outside ? 'mt-2 bg-surface-2 text-ink' : 'mt-4 bg-accent text-accent-ink'
                            }`}
                        >
                            {t('kreni.viewPlan')}
                        </button>
                    </>
                ) : (
                    <>
                        {notice && (
                            <p role="status" className="mt-0 mb-3 rounded-control bg-accent-soft px-3 py-2 text-sm font-bold text-accent">
                                {notice}
                            </p>
                        )}

                        {showMayMiss && (
                            <div className="mb-3 flex items-center gap-2 rounded-control bg-warn-soft pl-3 text-warn">
                                <p role="status" className="m-0 flex-1 py-2 text-sm font-bold">
                                    {t('kreni.mayMiss')}
                                </p>
                                <button
                                    type="button"
                                    aria-label={t('kreni.dismiss')}
                                    onClick={() => setLateDismissed(true)}
                                    className="grid h-11 w-11 flex-none place-items-center rounded-control border-0 bg-transparent p-0 text-warn cursor-pointer"
                                >
                                    <Icon name="x" size={18} />
                                </button>
                            </div>
                        )}

                        <div aria-live="polite" className={`text-[34px] leading-none font-[850] tracking-[-0.04em] ${TONE[statusKey]}`}>
                            {t(`kreni.${statusKey}`)}
                        </div>

                        <div className="mt-3 flex items-center gap-2.5">
                            <LineBadge number={kreni.number} color={kreni.color} size="lg" />
                            <div className="min-w-0 text-[15px] font-bold text-ink tnum">
                                {arrived ? (
                                    <>
                                        <div>{t('kreni.busTo', { line: kreni.number, dest: destName })}</div>
                                        <div className="text-ink-2 font-semibold">{leaveText}</div>
                                    </>
                                ) : (
                                    departText
                                )}
                            </div>
                        </div>

                        {!arrived && a && (
                            <div className="mt-3 flex flex-col gap-1 text-sm font-semibold text-ink-2 tnum">
                                <div className="flex items-center gap-2">
                                    <Icon name="walk" size={16} />
                                    {t('kreni.toStop', {
                                        dist: fmtDistance(Math.round(a.remaining)),
                                        n: Math.max(1, Math.round(a.etaMin)),
                                    })}
                                </div>
                                <div>
                                    {tracker.standing ? t('kreni.standing') : t('kreni.pace', { n: fmtNumber(Math.round(tracker.pace)) })}
                                    {!tracker.measured && !tracker.standing && ` ${t('kreni.paceEstimate')}`}
                                    {statusKey === 'hurry' && Number.isFinite(a.required) && (
                                        <span className="ml-2 text-soon">{t('kreni.needed', { n: fmtNumber(Math.round(a.required)) })}</span>
                                    )}
                                </div>
                            </div>
                        )}

                        {departed && (
                            <div className="mt-4 flex flex-col gap-2">
                                {next != null ? (
                                    <button
                                        type="button"
                                        onClick={takeNext}
                                        className="h-[50px] rounded-[15px] border-0 bg-accent text-accent-ink text-base font-extrabold cursor-pointer"
                                    >
                                        {t('kreni.nextRun', { time: clockLabel(next) })}
                                    </button>
                                ) : (
                                    <p className="m-0 text-sm font-semibold text-ink-2">{t('kreni.noNextRun')}</p>
                                )}
                                <button
                                    type="button"
                                    onClick={replan}
                                    className="h-[50px] rounded-[15px] border-0 bg-surface-2 text-ink text-base font-extrabold cursor-pointer"
                                >
                                    {t('kreni.replan')}
                                </button>
                            </div>
                        )}

                        {tracker.weak && !arrived && (
                            <p role="status" className="mt-3 mb-0 text-sm font-bold text-soon">
                                {t('kreni.weak')}
                            </p>
                        )}

                        <p className="mt-4 mb-0 flex items-start gap-1.5 text-xs font-semibold text-ink-3">
                            <Icon name="lock" size={14} />
                            {t(isDemo ? 'kreni.demoWalk' : 'planner.goNote')}
                        </p>
                        {isDemoTime && (
                            <p className="mt-1.5 mb-0 flex items-start gap-1.5 text-xs font-semibold text-soon">
                                <Icon name="clock" size={14} />
                                {t('clock.notReal')}
                            </p>
                        )}

                        <button
                            type="button"
                            onClick={leave}
                            className="mt-3 w-full h-11 rounded-control border-0 bg-surface-2 text-ink text-[15px] font-extrabold cursor-pointer"
                        >
                            {t('kreni.end')}
                        </button>
                    </>
                )}
            </section>
        </div>
    );
};

const KreniGuard = ({ isDesktop }) => {
    const kreni = useStore((state) => state.kreni);
    const [hadKreni, setHadKreni] = useState(false);
    if (kreni && !hadKreni) setHadKreni(true);
    // Leaving clears `kreni` before the router transition commits; redirecting then would clobber the target route.
    if (!kreni && hadKreni) return null;
    if (isDesktop || !kreni) return <Navigate to="/" replace />;
    return <KreniView kreni={kreni} />;
};

export default KreniGuard;
