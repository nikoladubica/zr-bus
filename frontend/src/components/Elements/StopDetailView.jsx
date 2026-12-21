import { useState, useEffect, useMemo } from 'react';
import { NavLink } from 'react-router';
import useStore from '../../store/client/useStore';
import useLanguage from '../../hooks/useLanguage';
import { nextDepartureMinutes, countdownLabel } from '../../utils/countdown';
import { useReminders, LEAD_MIN } from '../../hooks/useReminders';

const todayDayType = () => {
    const d = new Date().getDay(); // 0=Sun,6=Sat
    if (d === 0) return 'sunday';
    if (d === 6) return 'saturday';
    return 'workday';
};

// Parses "Bagljaš – Centar": direction A → last segment, direction B → first segment
const destLabel = (name, direction) => {
    if (!name) return '';
    const parts = name.split(/\s*[–—-]\s*/);
    if (parts.length < 2) return name;
    return direction === 'A' ? parts[parts.length - 1].trim() : parts[0].trim();
};

const StopDetailView = () => {
    const { t, name } = useLanguage();

    const selectedStopId = useStore((s) => s.selectedStopId);
    const activeLine = useStore((s) => s.activeLine);
    const allLinesLocations = useStore((s) => s.allLinesLocations);
    const departures = useStore((s) => s.departures);
    const favourites = useStore((s) => s.favourites);
    const toggleFavourite = useStore((s) => s.toggleFavourite);
    const clearSelectedStop = useStore((s) => s.clearSelectedStop);

    const [now, setNow] = useState(() => new Date());
    const [activeTab, setActiveTab] = useState(todayDayType);

    useEffect(() => {
        const id = setInterval(() => setNow(new Date()), 60_000);
        return () => clearInterval(id);
    }, []);

    // Reset tab to today when a new stop is selected
    useEffect(() => {
        setActiveTab(todayDayType());
    }, [selectedStopId]);

    // Entries for this stop across all lines, in the same order as the departures array
    const stopEntries = useMemo(
        () => allLinesLocations.filter((e) => e.locations?.id === selectedStopId),
        [allLinesLocations, selectedStopId],
    );

    // Stop location object (for name display)
    const stopLocation = stopEntries[0]?.locations ?? null;

    // Group entries by line id, merging their departures; active line sorts first
    const lineGroups = useMemo(() => {
        const grouped = {};
        stopEntries.forEach((entry, i) => {
            const lineId = entry.lines?.id;
            if (!lineId) return;
            if (!grouped[lineId]) {
                grouped[lineId] = { line: entry.lines, allDepartures: [] };
            }
            grouped[lineId].allDepartures.push(...(departures[i] || []));
        });
        return Object.values(grouped).sort((a, b) => {
            if (a.line.id === activeLine) return -1;
            if (b.line.id === activeLine) return 1;
            return 0;
        });
    }, [stopEntries, departures, activeLine]);

    // Determine which day-type tabs have data
    const availableTabs = useMemo(() => {
        const all = lineGroups.flatMap((g) => g.allDepartures);
        const hasDayType = all.some((d) => d.day_type);
        if (!hasDayType) return null; // null = degrade to showing all without tabs
        const types = new Set(all.map((d) => d.day_type));
        return ['workday', 'saturday', 'sunday'].filter((type) => types.has(type));
    }, [lineGroups]);

    const { schedule, cancel, isScheduled, permDenied } = useReminders();

    const isFav = favourites.includes(selectedStopId);
    const stopName = name(stopLocation);

    return (
        <div className="flex flex-col h-full">
            {/* Header */}
            <div className="flex items-center gap-2 p-2 px-4 shrink-0 border-b dark:border-white/10 border-black/10">
                <button
                    onClick={clearSelectedStop}
                    className="w-8 h-8 flex items-center justify-center rounded-xl dark:hover:bg-white/10 hover:bg-black/5 transition-colors dark:text-white/60 text-gray-500 shrink-0"
                    aria-label={t('common.back')}
                >
                    ←
                </button>
                <p className="font-semibold text-sm flex-1 truncate dark:text-white text-gray-900">
                    {stopName}
                </p>
                <button
                    onClick={() => toggleFavourite(selectedStopId)}
                    className="text-lg leading-none shrink-0 transition-colors"
                    aria-label={isFav ? t('common.removeFavourite') : t('common.addFavourite')}
                >
                    <span className={isFav ? 'text-yellow-400' : 'dark:text-white/20 text-gray-300'}>★</span>
                </button>
            </div>

            {permDenied && (
                <p className="text-xs text-amber-500/80 px-4 py-2 shrink-0">
                    {t('stop.notifBlocked')}
                </p>
            )}

            {/* Day-type tabs */}
            {availableTabs && availableTabs.length > 1 && (
                <div className="flex shrink-0 px-4 pt-3 gap-1">
                    {availableTabs.map((tab) => (
                        <button
                            key={tab}
                            onClick={() => setActiveTab(tab)}
                            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                                    activeTab === tab
                                        ? 'dark:bg-white/15 bg-black/10 dark:text-white text-gray-900'
                                        : 'dark:text-white/40 text-gray-400 dark:hover:bg-white/5 hover:bg-black/5'
                                }`}
                        >
                            {t(`day.${tab}`)}
                        </button>
                    ))}
                </div>
            )}

            {/* Per-line blocks */}
            <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-8 pt-3 flex flex-col gap-8">
                {lineGroups.length === 0 && (
                    <p className="text-sm dark:text-white/40 text-gray-400 py-6 text-center">
                        {t('stop.noData')}
                    </p>
                )}

                {lineGroups.map(({ line, allDepartures }) => {
                    // Filter by active tab (or show all if no tabs)
                    const filtered = availableTabs
                        ? allDepartures.filter((d) => d.day_type === activeTab)
                        : allDepartures;

                    const currentMins = now.getHours() * 60 + now.getMinutes();
                    const upcoming = filtered
                        .map((d) => {
                            const [h, m] = d.departure.split(':').map(Number);
                            return { mins: h * 60 + m, fmt: d.departure.slice(0, 5) };
                        })
                        .filter((d) => d.mins >= currentMins)
                        .sort((a, b) => a.mins - b.mins);

                    const past = filtered
                        .map((d) => {
                            const [h, m] = d.departure.split(':').map(Number);
                            return { mins: h * 60 + m, fmt: d.departure.slice(0, 5) };
                        })
                        .filter((d) => d.mins < currentMins)
                        .sort((a, b) => a.mins - b.mins);

                    const nextDep = upcoming[0] ?? null;
                    const nextMins = nextDep ? nextDep.mins - currentMins : null;
                    const followingDeps = upcoming.slice(1);
                    const lineName = name(line);
                    const dest = destLabel(lineName, line.direction);

                    return (
                        <div key={line.id} className="flex flex-col gap-2">
                            {/* Line header */}
                            <div className="flex items-center gap-2">
                                <div
                                    className="w-6! h-6 min-w-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0"
                                    style={{ backgroundColor: line.hex_color }}
                                >
                                    {line.number}
                                </div>
                                <span className="text-xs dark:text-white/60 text-gray-500">
                                    → {dest}
                                </span>
                            </div>

                            {/* Next departure highlight */}
                            {nextDep ? (
                                <div className="rounded-xl dark:bg-white/5 bg-black/5 dark:border-white/10 border-black/10 border px-3 py-2.5 flex items-baseline gap-2 flex-wrap">
                                    <span className="font-bold dark:text-white text-gray-900">
                                        ▶ {countdownLabel(nextMins, t)}
                                    </span>
                                    <span className="text-xs font-medium dark:text-white/50 text-gray-500">
                                        {nextDep.fmt}
                                    </span>
                                    {followingDeps.length > 0 && (
                                        <span className="text-xs dark:text-white/30 text-gray-400">
                                            {t('common.then')}{' '}
                                            {followingDeps.slice(0, 4).map((d) => d.fmt).join(' · ')}
                                            {followingDeps.length > 4 && ' …'}
                                        </span>
                                    )}
                                    {(() => {
                                        const scheduled = isScheduled(line.id, selectedStopId, nextDep.mins);
                                        return (
                                            <button
                                                onClick={() => {
                                                    if (scheduled) {
                                                        cancel({ lineId: line.id, stopId: selectedStopId, depMins: nextDep.mins });
                                                    } else {
                                                        schedule({
                                                            lineId: line.id,
                                                            stopId: selectedStopId,
                                                            dest,
                                                            depMins: nextDep.mins,
                                                            title: t('stop.reminderTitle', { n: line.number }),
                                                            body: t('stop.reminderBody', { dest, min: LEAD_MIN }),
                                                        });
                                                    }
                                                }}
                                                className={`ml-auto text-xs px-2 py-1 rounded-lg border transition-colors ${
                                                        scheduled
                                                            ? 'dark:bg-white/10 bg-black/8 dark:border-white/20 border-black/15 dark:text-white/80 text-gray-700'
                                                            : 'dark:border-white/10 border-black/10 dark:text-white/40 text-gray-400 dark:hover:bg-white/5 hover:bg-black/5'
                                                    }`}
                                            >
                                                {scheduled
                                                    ? (t('stop.cancelReminder'))
                                                    : (t('stop.remind'))}
                                            </button>
                                        );
                                    })()}
                                </div>
                            ) : (
                                <div className="rounded-xl dark:bg-white/5 bg-black/5 dark:border-white/10 border-black/10 border px-3 py-2 text-xs dark:text-white/30 text-gray-400">
                                    <span className="dark:text-white/30 text-gray-400">
                                        {t('stop.noDepartures')}
                                    </span>
                                </div>
                            )}

                            {/* All day's times */}
                            {filtered.length > 0 && (
                                <div className="flex flex-wrap gap-1">
                                    {[...past, ...upcoming].map((d, idx) => {
                                        const isNext = nextDep && d.fmt === nextDep.fmt && idx === past.length;
                                        return (
                                            <span
                                                key={`${d.fmt}-${idx}`}
                                                className={`text-xs px-2 py-1 rounded-lg border ${
                                                        isNext
                                                            ? 'dark:bg-white/20 bg-black/10 dark:border-white/20 border-black/15 font-semibold dark:text-white text-gray-900'
                                                            : idx < past.length
                                                            ? 'dark:bg-white/3 bg-black/3 dark:border-white/5 border-black/5 dark:text-white/20 text-gray-300'
                                                            : 'dark:bg-white/8 bg-black/5 dark:border-white/10 border-black/10 dark:text-white/70 text-gray-600'
                                                    }`}
                                            >
                                                {d.fmt}
                                            </span>
                                        );
                                    })}
                                </div>
                            )}

                            {/* Timetable link */}
                            <NavLink
                                to={`/red-voznje/${line.id}`}
                                className="text-xs dark:text-white/40 text-gray-400 dark:hover:text-white/70 hover:text-gray-700 transition-colors self-start text-left"
                            >
                                {t('stop.fullTimetable', { n: line.number })}
                            </NavLink>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default StopDetailView;
