import { useMemo } from 'react';
import { useNavigate } from 'react-router';

import { Card, IconButton, LineBadge } from '../../UI';
import WhenLabel from '../Blizu/WhenLabel';
import useLanguage from '../../../hooks/useLanguage';
import useNow from '../../../hooks/useNow';
import useTransit from '../../../hooks/useTransit';
import { dayTypeOf, minuteOfDay } from '../../../utils/departures';
import useStore from '../../../store/client/useStore';

const NEXT_COUNT = 2;

const SavedStops = () => {
    const { t, name } = useLanguage();
    const navigate = useNavigate();
    const now = useNow();
    const nowMin = minuteOfDay(now);
    const day = dayTypeOf(now);
    const { ready, stopsById, colors, timetable, departuresAt } = useTransit(day);

    const favourites = useStore((state) => state.favourites);
    const toggleFavourite = useStore((state) => state.toggleFavourite);
    const openStop = useStore((state) => state.fetchStopDepartures);

    const items = useMemo(
        () =>
            favourites
                .map((id) => stopsById.get(id))
                .filter(Boolean)
                .map((stop) => ({ stop, next: ready ? departuresAt(stop.id, nowMin).slice(0, NEXT_COUNT) : [] })),
        [favourites, stopsById, ready, departuresAt, nowMin],
    );

    const open = (id) => {
        openStop(id);
        navigate('/');
    };

    const emptyTimetable = ready && timetable?.departures === 0;

    return (
        <section aria-labelledby="saved-stops-title" className="mt-6">
            <h2 id="saved-stops-title" className="m-0 mx-0.5 mb-2 text-base font-extrabold tracking-[-0.01em] text-ink">
                {t('saved.stops')}
            </h2>
            {items.length === 0 ? (
                <Card className="text-sm font-semibold text-ink-2">{t('saved.stopsEmpty')}</Card>
            ) : (
                <ul className="m-0 p-0 list-none flex flex-col gap-2">
                    {items.map(({ stop, next }) => (
                        <li key={stop.id} className="flex items-center gap-2 rounded-card bg-surface-2 pl-3.5 pr-2 py-2.5">
                            <button
                                type="button"
                                onClick={() => open(stop.id)}
                                className="flex flex-1 min-w-0 flex-col gap-1.5 p-0 border-0 bg-transparent text-left cursor-pointer"
                            >
                                <span className="truncate text-[15px] font-extrabold text-ink">{name(stop.location)}</span>
                                {next.length > 0 ? (
                                    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                        {next.map((departure) => (
                                            <span key={`${departure.lineId}-${departure.mins}`} className="flex items-center gap-1.5">
                                                <LineBadge number={departure.number} color={colors[departure.number]} size="sm" />
                                                <WhenLabel until={departure.until} mins={departure.mins} className="text-sm" />
                                            </span>
                                        ))}
                                    </span>
                                ) : (
                                    <span className="text-[13px] font-medium text-ink-3">
                                        {emptyTimetable ? t('home.weekendMissing') : t('home.noMoreToday')}
                                    </span>
                                )}
                            </button>
                            <IconButton
                                icon="star"
                                label={t('common.removeFavourite')}
                                active
                                onClick={() => toggleFavourite(stop.id)}
                            />
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
};

export default SavedStops;
