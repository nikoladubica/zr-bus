import { useMemo, useState } from 'react';

import { Icon, LineBadge } from '../UI';
import useAddressIndex from '../../hooks/useAddressIndex';
import useLanguage from '../../hooks/useLanguage';
import useMapNetwork from '../../hooks/useMapNetwork';
import { addressLabel, addressParam, looksLikeAddress, searchAddresses } from '../../utils/addresses';
import { normalizeForSearch } from '../../utils/helpers';

const MAX_RESULTS = 6;
const MAX_ADDRESSES = 5;

// With onPickAddress it also searches the address register (addresses first once a house number is typed).
const StopPicker = ({ onPick, onPickAddress, autoFocus = false, suggestedIds = [], label }) => {
    const { t, name, lang } = useLanguage();
    const { stops, stopsById, colors } = useMapNetwork();
    const [query, setQuery] = useState('');
    const withAddresses = Boolean(onPickAddress);
    const addresses = useAddressIndex(withAddresses && query.trim().length >= 2);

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

    const addressHits = useMemo(
        () => (withAddresses && query.trim() ? searchAddresses(addresses, query, { limit: MAX_ADDRESSES }) : []),
        [withAddresses, addresses, query],
    );

    const hasQuery = query.trim().length > 0;
    const addressFirst = addressHits.length > 0 && (looksLikeAddress(query) || !results.length);
    const placeholder = label ?? t(withAddresses ? 'saved.searchPlace' : 'saved.searchStop');

    const stopRows = results.map((stop) => (
        <li key={`s${stop.id}`} className="border-b border-hair last:border-b-0">
            <button
                type="button"
                onClick={() => onPick(stop)}
                className="w-full flex items-center justify-between gap-3 px-3 py-2.5 border-0 bg-transparent text-left cursor-pointer"
            >
                <span className="min-w-0 flex items-center gap-2.5">
                    {withAddresses && <Icon name="bus" size={18} className="flex-none text-ink-3" />}
                    <span className="min-w-0 truncate text-[15px] font-bold text-ink">{name(stop.location)}</span>
                </span>
                <span className="flex flex-none gap-[3px]">
                    {stop.numbers.slice(0, 4).map((number) => (
                        <LineBadge key={number} number={number} color={colors[number]} size="sm" />
                    ))}
                </span>
            </button>
        </li>
    ));

    const addressRows = addressHits.map((hit) => (
        <li key={addressParam(hit)} className="border-b border-hair last:border-b-0">
            <button
                type="button"
                onClick={() => onPickAddress(hit)}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 border-0 bg-transparent text-left cursor-pointer"
            >
                <Icon name="pin" size={18} className="flex-none text-ink-3" />
                <span className="min-w-0 truncate text-[15px] font-bold text-ink">
                    {hit.approx ? '≈ ' : ''}
                    {addressLabel(hit, lang)}
                </span>
            </button>
        </li>
    ));

    const empty = !results.length && !addressHits.length;
    const loadingAddresses = withAddresses && !addresses && query.trim().length >= 2;

    return (
        <div className="flex flex-col gap-2">
            <label className="flex items-center gap-2 h-11 px-3 rounded-control border border-hair bg-surface text-ink-2">
                <Icon name="search" size={18} />
                <span className="sr-only">{placeholder}</span>
                <input
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder={placeholder}
                    autoFocus={autoFocus}
                    autoComplete="off"
                    className="flex-1 min-w-0 h-full border-0 bg-transparent text-[15px] font-semibold text-ink outline-none placeholder:text-ink-3"
                />
            </label>
            {(!empty || hasQuery) && (
                <ul className="m-0 p-0 list-none flex flex-col rounded-control bg-surface-2 overflow-hidden">
                    {addressFirst ? [...addressRows, ...stopRows] : [...stopRows, ...addressRows]}
                    {empty && hasQuery && !loadingAddresses && (
                        <li className="px-3 py-3 text-sm font-semibold text-ink-3">
                            {t(withAddresses ? 'saved.noPlaceFound' : 'saved.noStopFound')}
                        </li>
                    )}
                </ul>
            )}
        </div>
    );
};

export default StopPicker;
