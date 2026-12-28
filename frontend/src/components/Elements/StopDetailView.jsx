import { useEffect, useMemo, useRef } from 'react';
import { Link, NavLink } from 'react-router';

import { Card, Icon, IconButton, LineBadge } from '../UI';
import useLanguage from '../../hooks/useLanguage';
import useNow from '../../hooks/useNow';
import { LEAD_MIN, useReminders } from '../../hooks/useReminders';
import usePlanLink from '../../hooks/usePlanLink';
import useTransit from '../../hooks/useTransit';
import {
    clockLabel,
    dayTypeOf,
    firstDepartureOf,
    minuteOfDay,
    nextDayTypeOf,
} from '../../utils/departures';
import useTimetable from '../../hooks/useTimetable';
import { streetMeters, walkMinutes } from '../../utils/walking';
import useStore from '../../store/client/useStore';

const StopDetailView = () => {
    const { t, name, fmtDistance } = useLanguage();
    const { planLink } = usePlanLink();
    const now = useNow();
    const nowMin = minuteOfDay(now);
    const day = dayTypeOf(now);
    const { stopsById, colors, ready, timetable, departuresAt } = useTransit(day);

    const selectedStopId = useStore((state) => state.selectedStopId);
    const currentLocation = useStore((state) => state.currentLocation);
    const walkGraph = useStore((state) => state.walkGraph);
    const favourites = useStore((state) => state.favourites);
    const toggleFavourite = useStore((state) => state.toggleFavourite);
    const clearSelectedStop = useStore((state) => state.clearSelectedStop);
    const { schedule, cancel, isScheduled, permDenied } = useReminders();

    const rootRef = useRef(null);
    const listRef = useRef(null);
    const stop = stopsById.get(selectedStopId) ?? null;
    const nameOf = (id) => name(stopsById.get(id)?.location);

    const groups = useMemo(() => {
        if (!ready || !stop) return [];
        const byKey = new Map();
        departuresAt(selectedStopId, 0).forEach((departure) => {
            const key = `${departure.number}|${departure.destId}`;
            if (!byKey.has(key)) byKey.set(key, { key, ...departure, times: [] });
            byKey.get(key).times.push(departure.mins);
        });
        return [...byKey.values()];
    }, [ready, stop, selectedStopId, departuresAt]);

    const hasRemaining = groups.some((group) => group.times.some((mins) => mins >= nowMin));
    const timetableEmpty = ready && timetable?.departures === 0;
    const noMoreToday = ready && !timetableEmpty && groups.length > 0 && !hasRemaining;
    const tomorrow = useTimetable(noMoreToday ? nextDayTypeOf(now) : null);
    const firstTomorrow = noMoreToday ? firstDepartureOf(tomorrow.timetable, selectedStopId) : null;

    const scrollToNow = () => {
        listRef.current?.querySelectorAll('[data-strip]').forEach((strip) => {
            const next = strip.querySelector('[data-next]');
            strip.scrollLeft = next ? Math.max(0, next.offsetLeft - 8) : strip.scrollWidth;
        });
    };

    useEffect(() => {
        scrollToNow();
    }, [groups]);

    useEffect(() => {
        // The panel around this view stays mounted and keeps the scroll of the list the stop was picked from.
        const panel = rootRef.current?.closest('.overflow-y-auto');
        if (panel) panel.scrollTop = 0;
    }, [selectedStopId]);

    if (!stop) {
        return (
            <div className="p-4">
                <IconButton icon="back" label={t('common.back')} onClick={clearSelectedStop} />
            </div>
        );
    }

    const hasLocation = currentLocation?.lat != null && currentLocation?.lng != null;
    const meters = hasLocation
        ? streetMeters(walkGraph, { lat: currentLocation.lat, lng: currentLocation.lng }, stop.location)
        : null;
    const isFav = favourites.includes(stop.id);
    const isWeekend = day !== 'workday';

    return (
        <div ref={rootRef} className="px-4 pt-0.5 pb-8">
            <div className="flex items-start gap-2">
                <IconButton icon="back" label={t('common.back')} onClick={clearSelectedStop} />
                <div className="min-w-0 flex-1">
                    <h2 className="m-0 text-[24px] leading-[1.15] font-extrabold tracking-[-0.025em] text-ink">
                        {name(stop.location)}
                    </h2>
                    {meters != null && (
                        <div className="mt-1 flex items-center gap-1.5 text-[13.5px] font-medium text-ink-2 tnum">
                            <Icon name="walk" size={16} />
                            {t('home.walk', { n: walkMinutes(meters) })} · {fmtDistance(meters)}
                        </div>
                    )}
                    <div className="mt-1.5 flex flex-wrap gap-[3px]">
                        {stop.numbers.map((number) => (
                            <LineBadge key={number} number={number} color={colors[number]} size="sm" />
                        ))}
                    </div>
                </div>
                <IconButton
                    icon="star"
                    label={isFav ? t('common.removeFavourite') : t('common.addFavourite')}
                    active={isFav}
                    onClick={() => toggleFavourite(stop.id)}
                />
            </div>

            <div className="mt-3.5 grid grid-cols-2 gap-2">
                <Link
                    {...planLink('from', `stop:${stop.id}`)}
                    className="grid h-11 place-items-center rounded-control bg-accent-soft text-accent! font-extrabold! text-[15px] no-underline"
                >
                    {t('stop.from')}
                </Link>
                <Link
                    {...planLink('to', `stop:${stop.id}`)}
                    className="grid h-11 place-items-center rounded-control bg-accent-soft text-accent! font-extrabold! text-[15px] no-underline"
                >
                    {t('stop.to')}
                </Link>
            </div>

            {permDenied && <p className="mt-3 mb-0 text-xs text-soon">{t('stop.notifBlocked')}</p>}

            {timetableEmpty && (
                <Card className="mt-3.5 text-[15px] font-bold text-ink">
                    {isWeekend ? t('home.weekendMissing') : t('home.noTimetableToday')}
                </Card>
            )}

            {ready && !timetableEmpty && groups.length === 0 && (
                <Card className="mt-3.5 text-[15px] font-bold text-ink">{t('stop.noService')}</Card>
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

            {groups.length > 0 && (
                <div className="mt-4 mb-1 flex items-center justify-between">
                    <span className="inline-flex items-center gap-[5px] text-[11.5px] font-bold text-ink-3">
                        <Icon name="clock" size={14} />
                        {t('stop.today')} · {t('home.scheduled')}
                    </span>
                    <button
                        type="button"
                        onClick={scrollToNow}
                        className="px-3 py-1.5 border-0 rounded-[11px] bg-surface-2 text-[13px] font-bold text-ink-2 cursor-pointer"
                    >
                        {t('stop.jumpNow')}
                    </button>
                </div>
            )}

            <div ref={listRef} className="flex flex-col gap-5">
                {groups.map((group) => {
                    const next = group.times.find((mins) => mins >= nowMin);
                    const scheduled = next != null && isScheduled(group.lineId, stop.id, next);
                    return (
                        <section key={group.key} className="flex flex-col gap-2">
                            <div className="flex items-center gap-2.5">
                                <LineBadge number={group.number} color={group.color} />
                                <div className="min-w-0 flex-1">
                                    <div className="truncate text-[15.5px] font-bold text-ink">{nameOf(group.destId)}</div>
                                    {group.viaId != null && (
                                        <small className="block truncate text-xs font-medium text-ink-3">
                                            {t('home.via', { name: nameOf(group.viaId) })}
                                        </small>
                                    )}
                                </div>
                                {next != null && (
                                    <IconButton
                                        icon="bell"
                                        label={t(scheduled ? 'stop.cancelReminder' : 'stop.remind')}
                                        active={scheduled}
                                        disabled={!scheduled && next - nowMin <= LEAD_MIN}
                                        onClick={() =>
                                            scheduled
                                                ? cancel({ lineId: group.lineId, stopId: stop.id, depMins: next })
                                                : schedule({
                                                    lineId: group.lineId,
                                                    stopId: stop.id,
                                                    depMins: next,
                                                    title: t('stop.reminderTitle', { n: group.number }),
                                                    body: t('stop.reminderBody', { dest: nameOf(group.destId), min: LEAD_MIN }),
                                                })
                                        }
                                    />
                                )}
                            </div>
                            <div data-strip className="relative flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">
                                {group.times.map((mins, index) => {
                                    const past = mins < nowMin;
                                    const isNext = mins === next && group.times.indexOf(mins) === index;
                                    return (
                                        <span
                                            key={`${mins}-${index}`}
                                            {...(isNext ? { 'data-next': true } : {})}
                                            className={`flex-none rounded-[10px] px-2.5 py-1.5 text-[13px] font-bold tnum ${
                                                isNext
                                                    ? 'bg-accent text-accent-ink'
                                                    : past
                                                      ? 'bg-surface-2 text-ink-3 opacity-60'
                                                      : 'bg-surface-2 text-ink'
                                            }`}
                                        >
                                            {clockLabel(mins)}
                                        </span>
                                    );
                                })}
                            </div>
                            <NavLink
                                to={`/red-voznje/${group.lineId}`}
                                className="self-start text-xs text-ink-3! font-medium!"
                            >
                                {t('stop.fullTimetable', { n: group.number })}
                            </NavLink>
                        </section>
                    );
                })}
            </div>
        </div>
    );
};

export default StopDetailView;
