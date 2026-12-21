import { useState, useEffect, useRef, useMemo } from 'react';

import useStore from '../../store/client/useStore';
import useLanguage from '../../hooks/useLanguage';
import { normalizeForSearch, getUniqueStops } from '../../utils/helpers';

const SearchView = () => {
    const { t, name } = useLanguage();

    const searchQuery = useStore((s) => s.searchQuery);
    const setSearchQuery = useStore((s) => s.setSearchQuery);
    const closeSearch = useStore((s) => s.closeSearch);
    const data = useStore((s) => s.data);
    const allLinesLocations = useStore((s) => s.allLinesLocations);
    const recentSearches = useStore((s) => s.recentSearches);
    const favourites = useStore((s) => s.favourites);
    const selectStopFromSearch = useStore((s) => s.selectStopFromSearch);
    const selectLineFromSearch = useStore((s) => s.selectLineFromSearch);
    const setSearchMode = useStore((s) => s.setSearchMode);

    const inputRef = useRef(null);
    const [debouncedQuery, setDebouncedQuery] = useState('');

    useEffect(() => {
        const timer = setTimeout(() => inputRef.current?.focus(), 50);
        return () => clearTimeout(timer);
    }, []);

    useEffect(() => {
        const timer = setTimeout(() => setDebouncedQuery(searchQuery), 150);
        return () => clearTimeout(timer);
    }, [searchQuery]);

    const allStops = useMemo(() => getUniqueStops(allLinesLocations), [allLinesLocations]);

    const allLines = useMemo(() => {
        const seen = new Set();
        return (data || [])
            .flatMap((pair) => pair)
            .filter((line) => {
                if (!line?.line_id || seen.has(line.line_id)) return false;
                seen.add(line.line_id);
                return true;
            });
    }, [data]);

    const { stopResults, lineResults } = useMemo(() => {
        const q = normalizeForSearch(debouncedQuery);
        if (!q) return { stopResults: [], lineResults: [] };

        const stopResults = allStops.filter((s) => {
            const lat = normalizeForSearch(s.location?.lat_name);
            const cyr = normalizeForSearch(s.location?.cyr_name);
            return lat.includes(q) || cyr.includes(q);
        }).slice(0, 8);

        const lineResults = allLines.filter((l) => {
            const num = String(l.number || '');
            const lat = normalizeForSearch(l.lat_name);
            const cyr = normalizeForSearch(l.cyr_name);
            return num.includes(debouncedQuery.trim()) || lat.includes(q) || cyr.includes(q);
        }).slice(0, 4);

        return { stopResults, lineResults };
    }, [debouncedQuery, allStops, allLines]);

    const hasResults = stopResults.length > 0 || lineResults.length > 0;
    const hasQuery = debouncedQuery.trim().length > 0;

    const favouriteStops = useMemo(() => {
        if (!favourites.length) return [];
        return allStops.filter((s) => favourites.includes(s.locationId)).slice(0, 5);
    }, [allStops, favourites]);

    const recentStops = useMemo(() => {
        return recentSearches
            .filter((r) => r.type === 'stop')
            .map((r) => allStops.find((s) => s.locationId === r.id))
            .filter(Boolean)
            .slice(0, 3);
    }, [recentSearches, allStops]);

    const recentLines = useMemo(() => {
        return recentSearches
            .filter((r) => r.type === 'line')
            .map((r) => allLines.find((l) => l.line_id === r.id))
            .filter(Boolean)
            .slice(0, 3);
    }, [recentSearches, allLines]);

    const linesForStop = (entries) => {
        const seen = new Set();
        return entries
            .filter((e) => { const k = e?.lines?.number; return k && !seen.has(k) && seen.add(k); })
            .map((e) => ({ number: e.lines.number, color: e.lines.hex_color }));
    };

    const handleKey = (e) => {
        if (e.key === 'Escape') closeSearch();
        if (e.key === 'Enter') {
            if (stopResults.length > 0) {
                const s = stopResults[0];
                selectStopFromSearch(s.locationId, s.location.lat, s.location.lng);
            } else if (lineResults.length > 0) {
                selectLineFromSearch(lineResults[0].line_id);
            }
        }
    };

    return (
        <div className="flex flex-col h-full">
            {/* Tab toggle */}
            <div className="flex shrink-0 p-2 px-3 border-b dark:border-white/10 border-black/10">
                <button
                    onClick={() => setSearchMode('stanica')}
                    className="flex-1 py-2 text-xs font-medium dark:text-white text-gray-900 border-r dark:border-white/10 border-black/10 rounded-none! rounded-l-2xl!"
                >
                    {t('tabs.stop')}
                </button>
                <button
                    onClick={() => setSearchMode('ruta')}
                    className="flex-1 py-2 text-xs font-medium dark:text-white/40 text-gray-400 dark:hover:text-white/60 hover:text-gray-600 transition-colors rounded-none! rounded-r-2xl!"
                >
                    {t('tabs.route')}
                </button>
            </div>
            <div className="flex items-center gap-2 px-3 pt-2 pb-2 shrink-0 border-b dark:border-white/10 border-black/10">
                <span className="text-base dark:text-white/40 text-gray-400 shrink-0">⌕</span>
                <input
                    ref={inputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={handleKey}
                    placeholder={t('home.searchPlaceholder')}
                    className="flex-1 bg-transparent text-sm dark:text-white text-gray-900 placeholder:dark:text-white/30 placeholder:text-gray-400 outline-none"
                    aria-label={t('search.label')}
                    autoComplete="off"
                    spellCheck={false}
                />
                {searchQuery && (
                    <button
                        onClick={() => setSearchQuery('')}
                        className="w-5 h-5 flex items-center justify-center rounded-full dark:bg-white/20 bg-black/10 dark:text-white/60 text-gray-500 text-xs shrink-0"
                        aria-label={t('common.clear')}
                    >
                        ×
                    </button>
                )}
                <button
                    onClick={closeSearch}
                    className="text-sm dark:text-white/50 text-gray-500 dark:hover:text-white/80 hover:text-gray-800 transition-colors shrink-0 pl-1"
                    aria-label={t('search.close')}
                >
                    {t('common.cancel')}
                </button>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain px-3 pt-3 pb-8 flex flex-col gap-4">

                {hasQuery && hasResults && (
                    <>
                        {stopResults.length > 0 && (
                            <div className="flex flex-col gap-1">
                                <p className="text-xs font-medium uppercase tracking-wide dark:text-white/40 text-gray-400">
                                    {t('search.stops')}
                                </p>
                                {stopResults.map((stop) => (
                                    <button
                                        key={stop.locationId}
                                        onClick={() => selectStopFromSearch(stop.locationId, stop.location.lat, stop.location.lng)}
                                        className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl dark:bg-white/5 bg-black/5 dark:border-white/10 border-black/10 border text-left w-full dark:hover:bg-white/10 hover:bg-black/8 transition-colors"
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

                        {lineResults.length > 0 && (
                            <div className="flex flex-col gap-1">
                                <p className="text-xs font-medium uppercase tracking-wide dark:text-white/40 text-gray-400">
                                    {t('search.lines')}
                                </p>
                                {lineResults.map((line) => (
                                    <button
                                        key={line.line_id}
                                        onClick={() => selectLineFromSearch(line.line_id)}
                                        className="flex items-center gap-3 px-3 py-2.5 rounded-xl dark:bg-white/5 bg-black/5 dark:border-white/10 border-black/10 border text-left w-full dark:hover:bg-white/10 hover:bg-black/8 transition-colors"
                                    >
                                        <span
                                            className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0"
                                            style={{ backgroundColor: line.hex_color }}
                                        >
                                            {line.number}
                                        </span>
                                        <span className="text-sm dark:text-white text-gray-900 truncate">
                                            {name(line)}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        )}
                    </>
                )}

                {hasQuery && !hasResults && debouncedQuery === searchQuery && (
                    <div className="py-8 text-center">
                        <p className="text-sm dark:text-white/40 text-gray-400">
                            {t('search.noResults', { q: searchQuery })}
                        </p>
                    </div>
                )}

                {!hasQuery && (
                    <>
                        {(recentStops.length > 0 || recentLines.length > 0) && (
                            <div className="flex flex-col gap-1">
                                <p className="text-xs font-medium uppercase tracking-wide dark:text-white/40 text-gray-400">
                                    {t('search.recent')}
                                </p>
                                {recentStops.map((stop) => (
                                    <button
                                        key={stop.locationId}
                                        onClick={() => selectStopFromSearch(stop.locationId, stop.location.lat, stop.location.lng)}
                                        className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl dark:bg-white/5 bg-black/5 dark:border-white/10 border-black/10 border text-left w-full dark:hover:bg-white/10 hover:bg-black/8 transition-colors"
                                    >
                                        <span className="text-xs dark:text-white/40 text-gray-400 shrink-0">↺</span>
                                        <span className="text-sm dark:text-white text-gray-900 truncate flex-1">
                                            {name(stop.location)}
                                        </span>
                                    </button>
                                ))}
                                {recentLines.map((line) => (
                                    <button
                                        key={line.line_id}
                                        onClick={() => selectLineFromSearch(line.line_id)}
                                        className="flex items-center gap-3 px-3 py-2.5 rounded-xl dark:bg-white/5 bg-black/5 dark:border-white/10 border-black/10 border text-left w-full dark:hover:bg-white/10 hover:bg-black/8 transition-colors"
                                    >
                                        <span className="text-xs dark:text-white/40 text-gray-400 shrink-0">↺</span>
                                        <span
                                            className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold text-white shrink-0"
                                            style={{ backgroundColor: line.hex_color }}
                                        >
                                            {line.number}
                                        </span>
                                        <span className="text-sm dark:text-white text-gray-900 truncate">
                                            {name(line)}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        )}

                        {favouriteStops.length > 0 && (
                            <div className="flex flex-col gap-1">
                                <p className="text-xs font-medium uppercase tracking-wide dark:text-white/40 text-gray-400">
                                    {t('common.favourites')}
                                </p>
                                {favouriteStops.map((stop) => (
                                    <button
                                        key={stop.locationId}
                                        onClick={() => selectStopFromSearch(stop.locationId, stop.location.lat, stop.location.lng)}
                                        className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl dark:bg-white/5 bg-black/5 dark:border-white/10 border-black/10 border text-left w-full dark:hover:bg-white/10 hover:bg-black/8 transition-colors"
                                    >
                                        <span className="text-yellow-400 text-sm shrink-0">★</span>
                                        <span className="text-sm dark:text-white text-gray-900 truncate flex-1 text-left">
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

                        {recentStops.length === 0 && recentLines.length === 0 && favouriteStops.length === 0 && (
                            <p className="text-sm dark:text-white/30 text-gray-400 text-center py-6">
                                {t('search.hint')}
                            </p>
                        )}
                    </>
                )}
            </div>
        </div>
    );
};

export default SearchView;
