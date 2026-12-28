import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';

import { Icon, LineBadge } from '../../UI';
import { addressLabel, addressParam, looksLikeAddress, searchAddresses } from '../../../utils/addresses';
import { normalizeForSearch } from '../../../utils/helpers';
import useAddressIndex from '../../../hooks/useAddressIndex';
import useKeyPlaces from '../../../hooks/useKeyPlaces';
import useLanguage from '../../../hooks/useLanguage';
import useLineSummaries from '../../../hooks/useLineSummaries';
import useMapNetwork from '../../../hooks/useMapNetwork';
import usePlanLink from '../../../hooks/usePlanLink';
import useStore from '../../../store/client/useStore';

const MAX_PER_GROUP = 5;

const TopBarSearch = ({ inputRef }) => {
    const { t, name, lang } = useLanguage();
    const navigate = useNavigate();
    const { planLink, hasStart } = usePlanLink();
    const { stops, colors } = useMapNetwork();
    const summaries = useLineSummaries();
    const places = useKeyPlaces();
    const openStopPopup = useStore((state) => state.openStopPopup);
    const currentLocation = useStore((state) => state.currentLocation);
    const [query, setQuery] = useState('');
    const addresses = useAddressIndex(query.trim().length >= 2);
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(0);
    const wrapRef = useRef(null);

    const items = useMemo(() => {
        const q = normalizeForSearch(query.trim());
        if (!q) return [];
        const stopItems = stops
            .filter(
                (stop) =>
                    normalizeForSearch(stop.location.lat_name).includes(q) ||
                    normalizeForSearch(stop.location.cyr_name).includes(q),
            )
            .slice(0, MAX_PER_GROUP)
            .map((stop) => ({ type: 'stop', key: `stop-${stop.id}`, stop }));
        const lineItems = summaries
            .filter((line) => normalizeForSearch(line.number).startsWith(q) || normalizeForSearch(line.number) === q)
            .slice(0, MAX_PER_GROUP)
            .map((line) => ({ type: 'line', key: `line-${line.number}`, line }));
        const placeItems = places
            .filter(
                (place) =>
                    normalizeForSearch(place.label.lat).includes(q) || normalizeForSearch(place.label.en).includes(q),
            )
            .map((place) => ({ type: 'place', key: `place-${place.id}`, place }));
        const addressItems = searchAddresses(addresses, query, { limit: MAX_PER_GROUP }).map((hit) => ({
            type: 'address',
            key: `addr-${addressParam(hit)}`,
            param: addressParam(hit),
            label: `${hit.approx ? '≈ ' : ''}${addressLabel(hit, lang)}`,
        }));
        return looksLikeAddress(query) || !stopItems.length
            ? [...lineItems, ...placeItems, ...addressItems, ...stopItems]
            : [...lineItems, ...placeItems, ...stopItems, ...addressItems];
    }, [query, stops, summaries, places, addresses, lang]);

    useEffect(() => {
        const onPointerDown = (event) => {
            if (!wrapRef.current?.contains(event.target)) setOpen(false);
        };
        document.addEventListener('pointerdown', onPointerDown);
        return () => document.removeEventListener('pointerdown', onPointerDown);
    }, []);

    const pick = (item) => {
        if (item.type === 'line') navigate(`/linije/${item.line.number}`);
        else if (item.type === 'address') {
            const { to, state } = planLink('to', item.param);
            navigate(to, { state: hasStart || currentLocation?.lat != null ? state : { focusField: 'from' } });
        } else openStopPopup(item.type === 'place' ? item.place.stop.id : item.stop.id);
        setOpen(false);
        setQuery('');
        inputRef.current?.blur();
    };

    const onKeyDown = (event) => {
        if (event.key === 'Escape') {
            setOpen(false);
            inputRef.current?.blur();
        } else if (event.key === 'ArrowDown') {
            event.preventDefault();
            setActive((value) => Math.min(value + 1, items.length - 1));
        } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            setActive((value) => Math.max(value - 1, 0));
        } else if (event.key === 'Enter' && items[active]) {
            event.preventDefault();
            pick(items[active]);
        }
    };

    const showList = open && query.trim().length > 0;

    return (
        <div ref={wrapRef} className="relative flex-1 min-w-0 max-w-[440px] ml-auto">
            <label className="h-11 flex items-center gap-2.5 px-3.5 rounded-[13px] bg-surface-2 text-ink-3 focus-within:bg-surface focus-within:shadow-pop-sm">
                <Icon name="search" size={18} />
                <input
                    ref={inputRef}
                    type="search"
                    role="combobox"
                    aria-expanded={showList}
                    aria-controls="topbar-search-results"
                    value={query}
                    onChange={(event) => {
                        setQuery(event.target.value);
                        setActive(0);
                        setOpen(true);
                    }}
                    onFocus={() => setOpen(true)}
                    onKeyDown={onKeyDown}
                    autoComplete="off"
                    placeholder={t('shell.searchPlaceholder')}
                    aria-label={t('shell.searchPlaceholder')}
                    className="flex-1 min-w-0 p-0 border-0 bg-transparent outline-none text-ink text-[14.5px] font-medium placeholder:text-ink-3"
                />
                <kbd className="px-1.5 py-0.5 rounded-md bg-surface border border-hair text-ink-3 text-[11.5px] font-bold font-[inherit]">
                    /
                </kbd>
            </label>

            {showList && (
                <ul
                    id="topbar-search-results"
                    role="listbox"
                    aria-label={t('search.results')}
                    className="absolute left-0 right-0 top-[52px] z-40 m-0 max-h-[420px] list-none overflow-y-auto rounded-[14px] bg-surface p-1.5 shadow-pop"
                >
                    {items.map((item, index) => (
                        <li key={item.key} role="option" aria-selected={index === active}>
                            <button
                                type="button"
                                onMouseEnter={() => setActive(index)}
                                onClick={() => pick(item)}
                                className={`flex w-full items-center gap-2.5 rounded-[10px] border-0 px-2.5 py-2 text-left text-ink cursor-pointer ${
                                    index === active ? 'bg-surface-2' : 'bg-transparent'
                                }`}
                            >
                                {item.type === 'line' && (
                                    <>
                                        <LineBadge number={item.line.number} color={item.line.color} />
                                        <span className="min-w-0 flex-1 truncate text-sm font-bold">
                                            {item.line.from && item.line.to
                                                ? `${name(item.line.from)} ↔ ${name(item.line.to)}`
                                                : t('search.lineTo', { n: item.line.number })}
                                        </span>
                                        <span className="text-xs font-bold text-ink-3">{t('search.lines')}</span>
                                    </>
                                )}
                                {item.type === 'place' && (
                                    <>
                                        <Icon name={item.place.icon} size={20} className="text-accent" />
                                        <span className="min-w-0 flex-1 truncate text-sm font-bold">{item.place.title}</span>
                                        <span className="text-xs font-bold text-ink-3">{t('search.places')}</span>
                                    </>
                                )}
                                {item.type === 'address' && (
                                    <>
                                        <Icon name="pin" size={20} className="text-accent" />
                                        <span className="min-w-0 flex-1 truncate text-sm font-bold">{item.label}</span>
                                        <span className="text-xs font-bold text-ink-3">{t('search.addresses')}</span>
                                    </>
                                )}
                                {item.type === 'stop' && (
                                    <>
                                        <Icon name="pin" size={20} className="text-ink-3" />
                                        <span className="min-w-0 flex-1 truncate text-sm font-bold">{name(item.stop.location)}</span>
                                        <span className="flex flex-none gap-[3px]">
                                            {item.stop.numbers.slice(0, 4).map((number) => (
                                                <LineBadge key={number} number={number} color={colors[number]} size="sm" />
                                            ))}
                                        </span>
                                    </>
                                )}
                            </button>
                        </li>
                    ))}
                    {items.length === 0 && (
                        <li className="px-3 py-3 text-sm font-semibold text-ink-3">{t('search.noResults', { q: query.trim() })}</li>
                    )}
                </ul>
            )}
        </div>
    );
};

export default TopBarSearch;
