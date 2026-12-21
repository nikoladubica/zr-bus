import { useState, useMemo } from 'react';

import useStore from '../../store/client/useStore';
import useLanguage from '../../hooks/useLanguage';
import { normalizeForSearch, getUniqueStops } from '../../utils/helpers';

const TripPlannerView = () => {
    const { t, name } = useLanguage();

    const allLinesLocations = useStore((s) => s.allLinesLocations);
    const currentLocation = useStore((s) => s.currentLocation);
    const closeSearch = useStore((s) => s.closeSearch);
    const setSearchMode = useStore((s) => s.setSearchMode);
    const tripFrom = useStore((s) => s.tripFrom);
    const tripTo = useStore((s) => s.tripTo);
    const tripResults = useStore((s) => s.tripResults);
    const tripLoading = useStore((s) => s.tripLoading);
    const tripError = useStore((s) => s.tripError);
    const setTripFrom = useStore((s) => s.setTripFrom);
    const setTripTo = useStore((s) => s.setTripTo);
    const swapTripEndpoints = useStore((s) => s.swapTripEndpoints);
    const planTrip = useStore((s) => s.planTrip);
    const selectTripItinerary = useStore((s) => s.selectTripItinerary);
    const getCurrentLocation = useStore((s) => s.getCurrentLocation);

    const [fromQuery, setFromQuery] = useState(() => {
        if (!tripFrom) return '';
        if (tripFrom.type === 'location') return t('trip.myLocation');
        return name(tripFrom.location);
    });
    const [toQuery, setToQuery] = useState(() => {
        if (!tripTo) return '';
        return name(tripTo.location);
    });
    const [activeField, setActiveField] = useState(null);

    const allStops = useMemo(() => getUniqueStops(allLinesLocations), [allLinesLocations]);

    const filteredFrom = useMemo(() => {
        const q = normalizeForSearch(fromQuery);
        if (!q) return [];
        return allStops.filter((s) => {
            const lat = normalizeForSearch(s.location?.lat_name);
            const cyr = normalizeForSearch(s.location?.cyr_name);
            return lat.includes(q) || cyr.includes(q);
        }).slice(0, 6);
    }, [fromQuery, allStops]);

    const filteredTo = useMemo(() => {
        const q = normalizeForSearch(toQuery);
        if (!q) return [];
        return allStops.filter((s) => {
            const lat = normalizeForSearch(s.location?.lat_name);
            const cyr = normalizeForSearch(s.location?.cyr_name);
            return lat.includes(q) || cyr.includes(q);
        }).slice(0, 6);
    }, [toQuery, allStops]);

    const handleSelectFrom = (stop) => {
        setTripFrom({ type: 'stop', locationId: stop.locationId, location: stop.location });
        setFromQuery(name(stop.location));
        setActiveField(tripTo ? null : 'to');
    };

    const handleSelectTo = (stop) => {
        setTripTo({ type: 'stop', locationId: stop.locationId, location: stop.location });
        setToQuery(name(stop.location));
        setActiveField(null);
    };

    const handleMyLocation = () => {
        if (!currentLocation?.lat) {
            getCurrentLocation();
        }
        setTripFrom({ type: 'location', lat: currentLocation?.lat, lng: currentLocation?.lng });
        setFromQuery(t('trip.myLocation'));
        setActiveField(tripTo ? null : 'to');
    };

    const handleSwap = () => {
        swapTripEndpoints();
        const prevFrom = fromQuery;
        setFromQuery(toQuery);
        setToQuery(prevFrom);
    };

    const canSearch = tripFrom && tripTo && !tripLoading;

    const linesForStop = (entries) => {
        const seen = new Set();
        return entries
            .filter((e) => { const k = e?.lines?.number; return k && !seen.has(k) && seen.add(k); })
            .map((e) => ({ number: e.lines.number, color: e.lines.hex_color }));
    };

    const formatMins = (mins) => {
        if (mins < 60) return t('time.min', { n: mins });
        const h = Math.floor(mins / 60);
        const m = mins % 60;
        return m > 0 ? t('time.hourMin', { h, m }) : t('time.hour', { n: h });
    };

    const showFromDropdown = activeField === 'from' && filteredFrom.length > 0;
    const showToDropdown = activeField === 'to' && filteredTo.length > 0;

    return (
        <div className="flex flex-col h-full">
            {/* Tab toggle */}
            <div className="flex shrink-0 p-2 px-3 border-b dark:border-white/10 border-black/10">
                <button
                    onClick={() => setSearchMode('stanica')}
                    className="flex-1 py-2 text-xs font-medium dark:text-white/40 text-gray-400 dark:hover:text-white/60 hover:text-gray-600 transition-colors border-r dark:border-white/10 border-black/10 rounded-none! rounded-l-2xl!"
                >
                    {t('tabs.stop')}
                </button>
                <button
                    className="flex-1 py-2 text-xs font-medium dark:text-white text-gray-900 rounded-none!"
                >
                    {t('tabs.route')}
                </button>
                <button
                    onClick={closeSearch}
                    className="px-4 text-sm dark:text-white/50 text-gray-500 dark:hover:text-white/80 hover:text-gray-800 transition-colors shrink-0 rounded-none! rounded-r-2xl!"
                >
                    {t('common.cancel')}
                </button>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain px-3 pt-3 pb-8 flex flex-col gap-3">

                {/* From / To inputs */}
                <div className="rounded-xl dark:bg-white/5 bg-black/5 dark:border-white/10 border-black/10 border overflow-hidden">
                    {/* From row */}
                    <div className="flex items-center gap-2 px-3 py-2.5 border-b dark:border-white/5 border-black/5">
                        <span className="text-xs dark:text-white/40 text-gray-400 shrink-0">⊙</span>
                        <input
                            type="text"
                            value={fromQuery}
                            onChange={(e) => { setFromQuery(e.target.value); setActiveField('from'); }}
                            onFocus={() => setActiveField('from')}
                            placeholder={t('trip.fromPlaceholder')}
                            className="flex-1 bg-transparent text-sm dark:text-white text-gray-900 placeholder:dark:text-white/30 placeholder:text-gray-400 outline-none min-w-0"
                            autoComplete="off"
                            spellCheck={false}
                        />
                        {fromQuery ? (
                            <button
                                onClick={() => { setFromQuery(''); setTripFrom(null); setActiveField('from'); }}
                                className="w-4 h-4 flex items-center justify-center rounded-full dark:bg-white/20 bg-black/10 dark:text-white/60 text-gray-500 text-xs shrink-0"
                                aria-label="Obriši"
                            >
                                ×
                            </button>
                        ) : (
                            <button
                                onClick={handleMyLocation}
                                className="text-xs dark:text-white/40 text-gray-400 shrink-0 dark:hover:text-white/70 hover:text-gray-700 transition-colors"
                                aria-label={t('trip.myLocation')}
                            >
                                📍
                            </button>
                        )}
                    </div>

                    {/* Swap button */}
                    <div className="flex items-center justify-center py-0.5 border-b dark:border-white/5 border-black/5">
                        <button
                            onClick={handleSwap}
                            className="w-6 h-6 flex items-center justify-center rounded-full dark:hover:bg-white/10 hover:bg-black/10 transition-colors dark:text-white/40 text-gray-400 dark:hover:text-white/70 hover:text-gray-700 text-sm"
                            aria-label={t('trip.swap')}
                        >
                            ⇅
                        </button>
                    </div>

                    {/* To row */}
                    <div className="flex items-center gap-2 px-3 py-2.5">
                        <span className="text-xs dark:text-white/40 text-gray-400 shrink-0">◎</span>
                        <input
                            type="text"
                            value={toQuery}
                            onChange={(e) => { setToQuery(e.target.value); setActiveField('to'); }}
                            onFocus={() => setActiveField('to')}
                            placeholder={t('trip.toPlaceholder')}
                            className="flex-1 bg-transparent text-sm dark:text-white text-gray-900 placeholder:dark:text-white/30 placeholder:text-gray-400 outline-none min-w-0"
                            autoComplete="off"
                            spellCheck={false}
                        />
                        {toQuery && (
                            <button
                                onClick={() => { setToQuery(''); setTripTo(null); setActiveField('to'); }}
                                className="w-4 h-4 flex items-center justify-center rounded-full dark:bg-white/20 bg-black/10 dark:text-white/60 text-gray-500 text-xs shrink-0"
                                aria-label="Obriši"
                            >
                                ×
                            </button>
                        )}
                    </div>
                </div>

                {/* Autocomplete dropdown */}
                {(showFromDropdown || showToDropdown) && (
                    <div className="flex flex-col gap-1 rounded-xl dark:bg-white/5 bg-black/5 dark:border-white/10 border-black/10 border overflow-hidden">
                        {(showFromDropdown ? filteredFrom : filteredTo).map((stop) => (
                            <button
                                key={stop.locationId}
                                onClick={() => showFromDropdown ? handleSelectFrom(stop) : handleSelectTo(stop)}
                                className="flex items-center justify-between gap-3 px-3 py-2.5 text-left w-full dark:hover:bg-white/10 hover:bg-black/8 transition-colors border-b last:border-b-0 dark:border-white/5 border-black/5"
                            >
                                <span className="text-sm dark:text-white text-gray-900 truncate flex-1">
                                    {name(stop.location)}
                                </span>
                                <div className="flex items-center gap-1.5 shrink-0">
                                    {linesForStop(stop.entries).map((l) => (
                                        <span
                                            key={l.number}
                                            className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold text-white"
                                            style={{ backgroundColor: l.color }}
                                        >
                                            {l.number}
                                        </span>
                                    ))}
                                </div>
                            </button>
                        ))}
                    </div>
                )}

                {/* Search button */}
                <button
                    onClick={planTrip}
                    disabled={!canSearch}
                    className={`w-full py-3 rounded-xl text-sm font-medium transition-colors ${
                            canSearch
                                ? 'dark:bg-white/10 bg-black/10 dark:text-white text-gray-900 dark:hover:bg-white/15 hover:bg-black/15'
                                : 'dark:bg-white/5 bg-black/5 dark:text-white/30 text-gray-400 cursor-not-allowed'
                        }`}
                >
                    {tripLoading
                        ? (t('common.searching'))
                        : (t('trip.search'))}
                </button>

                {/* Loading */}
                {tripLoading && (
                    <div className="py-8 text-center">
                        <p className="text-sm dark:text-white/40 text-gray-400">
                            {t('common.searching')}
                        </p>
                    </div>
                )}

                {/* Error states */}
                {!tripLoading && tripError && (
                    <div className="py-6 text-center">
                        <p className="text-sm dark:text-white/50 text-gray-500">
                            {tripError === 'same_stop' && (t('trip.sameStop'))}
                            {tripError === 'no_route' && (t('trip.noRoute'))}
                            {tripError === 'no_service' && (t('trip.noService'))}
                            {tripError === 'fetch_error' && (t('trip.fetchError'))}
                        </p>
                    </div>
                )}

                {/* Results */}
                {!tripLoading && !tripError && tripResults.length > 0 && (
                    <div className="flex flex-col gap-2">
                        <p className="text-xs font-medium uppercase tracking-wide dark:text-white/40 text-gray-400">
                            {t('trip.results')}
                        </p>
                        {tripResults.map((item, i) => (
                            <div
                                key={i}
                                className="rounded-xl dark:bg-white/5 bg-black/5 dark:border-white/10 border-black/10 border p-3 flex flex-col gap-2"
                            >
                                <div className="flex items-center gap-2">
                                    <span
                                        className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0"
                                        style={{ backgroundColor: item.lineColor }}
                                    >
                                        {item.lineNumber}
                                    </span>
                                    <span className="text-sm font-medium dark:text-white text-gray-900 truncate flex-1">
                                        {name({ lat_name: item.lineLatName, cyr_name: item.lineCyrName })}
                                    </span>
                                </div>

                                <div className="flex items-center gap-1.5 text-xs dark:text-white/60 text-gray-600">
                                    <span className="truncate">
                                        {name({ lat_name: item.boardLatName, cyr_name: item.boardCyrName })}
                                    </span>
                                    <span className="shrink-0 dark:text-white/30 text-gray-400">→</span>
                                    <span className="truncate">
                                        {name({ lat_name: item.alightLatName, cyr_name: item.alightCyrName })}
                                    </span>
                                </div>

                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                        <span className="text-sm font-bold dark:text-white text-gray-900">
                                            {item.boardTime}
                                        </span>
                                        <span className="text-xs dark:text-white/40 text-gray-400">→</span>
                                        <span className="text-sm font-bold dark:text-white text-gray-900">
                                            {item.alightTime}
                                        </span>
                                        <span className="text-xs dark:text-white/40 text-gray-400">
                                            · {formatMins(item.travelMins)} {t('trip.ride')}
                                        </span>
                                    </div>
                                </div>

                                {item.walkToBoard > 0 && (
                                    <p className="text-xs dark:text-white/40 text-gray-400">
                                        {t('time.walkMin', { n: item.walkToBoard })}
                                    </p>
                                )}

                                <button
                                    onClick={() => selectTripItinerary(item)}
                                    className="mt-0.5 w-full py-1.5 rounded-lg text-xs font-medium dark:bg-white/8 bg-black/8 dark:text-white/70 text-gray-600 dark:hover:bg-white/12 hover:bg-black/12 transition-colors"
                                >
                                    {t('trip.showOnMap')}
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

export default TripPlannerView;
