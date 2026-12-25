import { useMemo } from 'react';

import { Icon, LineBadge } from '../../UI';
import useAddressIndex from '../../../hooks/useAddressIndex';
import useKeyPlaces from '../../../hooks/useKeyPlaces';
import useLanguage from '../../../hooks/useLanguage';
import useMapNetwork from '../../../hooks/useMapNetwork';
import { addressLabel, addressParam, looksLikeAddress, searchAddresses } from '../../../utils/addresses';
import { normalizeForSearch } from '../../../utils/helpers';
import { placeIcon, placeLabelKey } from '../../../utils/places';
import { ACCESS_RADIUS_M, walkDistances, walkMinutes } from '../../../utils/walking';
import useStore from '../../../store/client/useStore';

const MAX_STOPS = 8;
const MAX_ADDRESSES = 5;
const NEAREST_RADIUS_M = ACCESS_RADIUS_M * 1.5;
const ME_TERMS = ['moja lokacija', 'моја локација', 'my location', 'current location', 'trenutna lokacija'];

const Row = ({ icon, me = false, title, sub, onPick, onDepartures, departuresLabel }) => (
    <div className="flex items-center gap-1 border-b border-hair last:border-b-0">
        <button
            type="button"
            onClick={onPick}
            className="flex-1 min-w-0 flex items-center gap-3 py-2.5 border-0 bg-transparent text-left cursor-pointer"
        >
            <span
                className={`w-9 h-9 flex-none grid place-items-center rounded-[11px] ${
                    me ? 'bg-accent-soft text-accent' : 'bg-surface-2 text-ink-2'
                }`}
            >
                <Icon name={icon} size={19} />
            </span>
            <span className="min-w-0 flex flex-col gap-0.5">
                <b className="truncate text-[15px] font-bold text-ink">{title}</b>
                <span className="truncate text-[13px] font-semibold text-ink-3">{sub}</span>
            </span>
        </button>
        {onDepartures && (
            <button
                type="button"
                onClick={onDepartures}
                className="flex-none h-8 px-2.5 rounded-[10px] border-0 bg-accent-soft text-accent text-[12.5px] font-extrabold cursor-pointer"
            >
                {departuresLabel}
            </button>
        )}
    </div>
);

const PlaceSuggestions = ({ field, query, onPick, onDepartures }) => {
    const { t, name, lang, local } = useLanguage();
    const { stops, colors } = useMapNetwork();
    const places = useStore((state) => state.places);
    const isDemo = useStore((state) => state.demoLocation !== null);
    const walkGraph = useStore((state) => state.walkGraph);
    const keyPlaces = useKeyPlaces();
    const addresses = useAddressIndex(query.trim().length >= 2);
    const stopTargets = useMemo(
        () => stops.map((stop) => ({ id: stop.id, lat: stop.location.lat, lng: stop.location.lng, location: stop.location })),
        [stops],
    );

    const q = normalizeForSearch(query.trim());
    const match = (...texts) => !q || texts.some((text) => normalizeForSearch(text).includes(q));

    const sections = useMemo(() => {
        const out = [];
        if (field === 'from' && match(t('planner.myLocation'), ...ME_TERMS)) {
            out.push({ key: 'me', rows: [{ key: 'me', param: 'me', icon: 'locate', me: true, title: t(isDemo ? 'demo.label' : 'planner.myLocation'), sub: t(isDemo ? 'demo.sub' : 'planner.currentLocation') }] });
        }

        const used = new Set();
        const saved = [];
        places.forEach((place) => {
            const labelKey = placeLabelKey(place);
            const label = labelKey ? t(labelKey) : place.label;
            const stop = place.target.type === 'stop' ? stops.find((item) => item.id === place.target.locationId) : null;
            if (!match(label, stop?.location.lat_name, stop?.location.cyr_name)) return;
            if (place.target.type === 'stop') used.add(place.target.locationId);
            saved.push({
                key: `place-${place.id}`,
                param: `place:${place.id}`,
                icon: placeIcon(place),
                title: label,
                sub: stop ? name(stop.location) : place.target.address ? local(place.target.label) : t('planner.pointOnMap'),
            });
        });
        if (saved.length) out.push({ key: 'saved', title: t('planner.sectionSaved'), rows: saved });

        const key = keyPlaces
            .filter((place) => match(place.label.lat, place.label.en, place.stop.location.lat_name, place.stop.location.cyr_name))
            .map((place) => {
                used.add(place.stopId);
                return { key: `key-${place.id}`, param: `stop:${place.stopId}`, icon: place.icon, title: place.title, sub: name(place.stop.location) };
            });
        if (key.length) out.push({ key: 'key', title: t('planner.sectionKey'), rows: key });

        const addressRows = q
            ? searchAddresses(addresses, query, { limit: MAX_ADDRESSES }).map((hit) => {
                let nearest = null;
                walkDistances(walkGraph, hit, stopTargets, NEAREST_RADIUS_M).forEach((m, id) => {
                    if (!nearest || m < nearest.m) nearest = { id, m };
                });
                const stop = nearest && stopTargets.find((item) => item.id === nearest.id);
                return {
                    key: `addr-${addressParam(hit)}`,
                    param: addressParam(hit),
                    icon: 'pin',
                    title: `${hit.approx ? '≈ ' : ''}${addressLabel(hit, lang)}`,
                    sub: stop ? t('planner.addressNearest', { name: name(stop.location), n: walkMinutes(nearest.m) }) : t('planner.addressNoStop'),
                    score: hit.score,
                };
            })
            : [];
        const addressSection = addressRows.length ? { key: 'addresses', title: t('planner.sectionAddresses'), rows: addressRows } : null;

        if (q) {
            const found = stops
                .filter((stop) => !used.has(stop.id) && match(stop.location.lat_name, stop.location.cyr_name))
                .slice(0, MAX_STOPS)
                .map((stop) => ({
                    key: `stop-${stop.id}`,
                    param: `stop:${stop.id}`,
                    stopId: stop.id,
                    icon: 'bus',
                    title: name(stop.location),
                    sub: (
                        <span className="flex gap-[3px]">
                            {stop.numbers.slice(0, 5).map((number) => (
                                <LineBadge key={number} number={number} color={colors[number]} size="sm" />
                            ))}
                        </span>
                    ),
                }));
            const stopStartsWithQuery = found.some((row) => normalizeForSearch(row.title).startsWith(q));
            const addressFirst = addressSection && (looksLikeAddress(query) || !found.length || (addressRows[0].score <= 1 && !stopStartsWithQuery));
            if (addressFirst) out.push(addressSection);
            if (found.length) out.push({ key: 'stops', title: t('planner.sectionStops'), rows: found });
            if (addressSection && !addressFirst) out.push(addressSection);
        }
        return out;
        // match closes over q only
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [field, q, query, places, stops, stopTargets, keyPlaces, colors, lang, t, name, addresses, walkGraph]);

    if (!sections.length) {
        return <p className="mt-6 text-center text-sm font-semibold text-ink-3">{t('planner.noResults', { q: query })}</p>;
    }

    return (
        <div className="mt-3">
            {sections.map((section) => (
                <div key={section.key} className="mb-2">
                    {section.title && (
                        <div className="pt-2 pb-1 text-[11.5px] font-bold uppercase tracking-[0.09em] text-ink-3">{section.title}</div>
                    )}
                    {section.rows.map((row) => (
                        <Row
                            key={row.key}
                            icon={row.icon}
                            me={row.me}
                            title={row.title}
                            sub={row.sub}
                            onPick={() => onPick(row.param)}
                            onDepartures={row.stopId != null ? () => onDepartures(row.stopId) : null}
                            departuresLabel={t('planner.departures')}
                        />
                    ))}
                </div>
            ))}
        </div>
    );
};

export default PlaceSuggestions;
