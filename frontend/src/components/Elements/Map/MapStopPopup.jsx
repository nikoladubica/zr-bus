import { useCallback, useEffect, useMemo } from 'react';
import { Popup } from 'react-map-gl/maplibre';
import { Link, useLocation, useNavigate } from 'react-router';

import WhenLabel from '../Blizu/WhenLabel';
import { canShowStop } from '../Shell/shellRoutes';
import { Icon, LineBadge } from '../../UI';
import { BOARD_WINDOW_MIN, dayTypeOf, groupDepartures, minuteOfDay } from '../../../utils/departures';
import { walkMeters, walkMinutes } from '../../../utils/walking';
import useLanguage from '../../../hooks/useLanguage';
import useNow from '../../../hooks/useNow';
import usePlanLink from '../../../hooks/usePlanLink';
import useTransit from '../../../hooks/useTransit';
import useStore from '../../../store/client/useStore';

const action =
    'grid h-9 place-items-center rounded-[11px] bg-surface-2 text-ink! text-[13px] font-bold! no-underline';

const MapStopPopup = () => {
    const { t, name, fmtDistance } = useLanguage();
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const { planLink } = usePlanLink();
    const now = useNow();
    const nowMin = minuteOfDay(now);
    const day = dayTypeOf(now);
    const stopId = useStore((state) => state.stopPopup);
    const closeStopPopup = useStore((state) => state.closeStopPopup);
    const openStop = useStore((state) => state.fetchStopDepartures);
    const currentLocation = useStore((state) => state.currentLocation);
    const { stopsById, colors, ready, timetable, departuresAt } = useTransit(day);

    const stop = stopId != null ? stopsById.get(stopId) : null;

    const groups = useMemo(
        () => (ready && stop ? groupDepartures(departuresAt(stop.id, nowMin)).slice(0, 3) : []),
        [ready, stop, departuresAt, nowMin],
    );

    useEffect(() => {
        if (stopId == null) return undefined;
        const onKeyDown = (event) => {
            if (event.key === 'Escape') closeStopPopup();
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [stopId, closeStopPopup]);

    const showAll = useCallback(() => {
        openStop(stopId);
        closeStopPopup();
        // These screens clear the selected stop when they unmount, so leaving one would lose it.
        if (!canShowStop(pathname)) navigate('/');
    }, [openStop, stopId, closeStopPopup, navigate, pathname]);

    if (!stop) return null;

    const hasLocation = currentLocation?.lat != null && currentLocation?.lng != null;
    const meters = hasLocation ? walkMeters({ lat: currentLocation.lat, lng: currentLocation.lng }, stop.location) : null;
    const timetableEmpty = ready && timetable?.departures === 0;
    const destName = (id) => name(stopsById.get(id)?.location);

    return (
        <Popup
            longitude={Number(stop.location.lng)}
            latitude={Number(stop.location.lat)}
            anchor="bottom"
            offset={14}
            maxWidth="none"
            closeButton={false}
            closeOnClick={false}
            className="zr-popup"
        >
            <div className="flex items-start justify-between gap-2">
                <b className="text-[17px] font-extrabold leading-tight tracking-[-0.02em]">{name(stop.location)}</b>
                <button
                    type="button"
                    aria-label={t('popup.close')}
                    onClick={closeStopPopup}
                    className="flex-none grid h-7 w-7 place-items-center rounded-lg border-0 bg-surface-2 p-0 text-ink-2 cursor-pointer"
                >
                    <Icon name="x" size={15} />
                </button>
            </div>
            <div className="mt-1.5 mb-1 flex flex-wrap gap-[3px]">
                {stop.numbers.map((number) => (
                    <LineBadge key={number} number={number} color={colors[number]} size="sm" />
                ))}
            </div>
            {meters != null && (
                <div className="flex items-center gap-1.5 text-[12.5px] font-medium text-ink-2 tnum">
                    <Icon name="walk" size={14} />
                    {t('home.walk', { n: walkMinutes(meters) })} · {fmtDistance(meters)}
                </div>
            )}
            <div className="mt-1">
                {groups.map((group) => {
                    const first = group.times[0];
                    return (
                        <div key={group.key} className="grid grid-cols-[auto_1fr_auto] items-center gap-2.5 py-[7px]">
                            <LineBadge number={group.number} color={group.color} size="sm" />
                            <span className="min-w-0 truncate text-sm font-bold">{destName(group.destId)}</span>
                            <WhenLabel until={first.until} mins={first.mins} className="text-[15px]" />
                        </div>
                    );
                })}
                {ready && groups.length === 0 && (
                    <p className="mt-2 mb-0 text-[12.5px] font-medium text-ink-3">
                        {timetableEmpty
                            ? day === 'workday' ? t('home.noTimetableToday') : t('home.weekendMissing')
                            : t('home.noRowsSoon', { n: BOARD_WINDOW_MIN })}
                    </p>
                )}
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                <Link {...planLink('from', `stop:${stop.id}`)} onClick={closeStopPopup} className={action}>{t('stop.from')}</Link>
                <Link {...planLink('to', `stop:${stop.id}`)} onClick={closeStopPopup} className={action}>{t('stop.to')}</Link>
            </div>
            <Link
                {...planLink('to', `stop:${stop.id}`)}
                onClick={closeStopPopup}
                className="mt-1.5 grid h-9 place-items-center rounded-[11px] bg-accent text-accent-ink! text-[13px] font-bold! no-underline"
            >
                {t('popup.howToGet')}
            </Link>
            <button
                type="button"
                onClick={showAll}
                className="mt-2 w-full border-0 bg-transparent p-0 text-center text-[12.5px] font-bold text-accent cursor-pointer"
            >
                {t('popup.allDepartures')}
            </button>
        </Popup>
    );
};

export default MapStopPopup;
