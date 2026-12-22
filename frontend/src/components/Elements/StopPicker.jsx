import { useMemo, useState } from 'react';

import { Icon, LineBadge } from '../UI';
import useLanguage from '../../hooks/useLanguage';
import useMapNetwork from '../../hooks/useMapNetwork';
import { normalizeForSearch } from '../../utils/helpers';

const MAX_RESULTS = 6;

const StopPicker = ({ onPick, autoFocus = false, suggestedIds = [], label }) => {
    const { t, name } = useLanguage();
    const { stops, stopsById, colors } = useMapNetwork();
    const [query, setQuery] = useState('');

    const results = useMemo(() => {
        const q = normalizeForSearch(query.trim());
        if (!q) return suggestedIds.map((id) => stopsById.get(id)).filter(Boolean).slice(0, MAX_RESULTS);
        return stops
            .filter(
                (stop) =>
                    normalizeForSearch(stop.location.lat_name).includes(q) ||
                    normalizeForSearch(stop.location.cyr_name).includes(q),
            )
            .slice(0, MAX_RESULTS);
    }, [query, stops, stopsById, suggestedIds]);

    const hasQuery = query.trim().length > 0;

    return (
        <div className="flex flex-col gap-2">
            <label className="flex items-center gap-2 h-11 px-3 rounded-control border border-hair bg-surface text-ink-2">
                <Icon name="search" size={18} />
                <span className="sr-only">{label ?? t('saved.searchStop')}</span>
                <input
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder={label ?? t('saved.searchStop')}
                    autoFocus={autoFocus}
                    autoComplete="off"
                    className="flex-1 min-w-0 h-full border-0 bg-transparent text-[15px] font-semibold text-ink outline-none placeholder:text-ink-3"
                />
            </label>
            {(results.length > 0 || hasQuery) && (
                <ul className="m-0 p-0 list-none flex flex-col rounded-control bg-surface-2 overflow-hidden">
                    {results.map((stop) => (
                        <li key={stop.id} className="border-b border-hair last:border-b-0">
                            <button
                                type="button"
                                onClick={() => onPick(stop)}
                                className="w-full flex items-center justify-between gap-3 px-3 py-2.5 border-0 bg-transparent text-left cursor-pointer"
                            >
                                <span className="min-w-0 truncate text-[15px] font-bold text-ink">{name(stop.location)}</span>
                                <span className="flex flex-none gap-[3px]">
                                    {stop.numbers.slice(0, 4).map((number) => (
                                        <LineBadge key={number} number={number} color={colors[number]} size="sm" />
                                    ))}
                                </span>
                            </button>
                        </li>
                    ))}
                    {!results.length && hasQuery && (
                        <li className="px-3 py-3 text-sm font-semibold text-ink-3">{t('saved.noStopFound')}</li>
                    )}
                </ul>
            )}
        </div>
    );
};

export default StopPicker;
