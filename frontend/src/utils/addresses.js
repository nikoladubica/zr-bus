import { normalizeForSearch } from './helpers';
import { transliterate } from '../i18n/transliterate';

export const ADDRESSES_URL = '/data/addresses.json';

// Snapshot for useSyncExternalStore: replaced (never mutated) when the file loads or fails.
let state = { index: null, failed: false };
let loading = null;
const listeners = new Set();

const setState = (next) => {
    state = next;
    listeners.forEach((listener) => listener());
};

export const getAddressState = () => state;

export const subscribeAddresses = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};

const clean = (text) => normalizeForSearch(text).replace(/[.,]/g, ' ').replace(/\s+/g, ' ').trim();

// "Kralja Petra Prvog" is also found as "Kralja Petra I".
const ORDINALS = [[/\bprvog\b/g, 'i'], [/\bdrugog\b/g, 'ii'], [/\btreceg\b/g, 'iii']];
const altName = (norm) => {
    const alt = ORDINALS.reduce((text, [word, roman]) => text.replace(word, roman), norm);
    return alt === norm ? null : alt;
};

const numKey = (num) => normalizeForSearch(num).replace(/\s+/g, '');

const numValue = (num) => {
    const match = /^(\d+)/.exec(num);
    return match ? Number(match[1]) : null;
};

const buildIndex = (data) => {
    const places = data.places.map(([lat, cyr], i) => ({ lat, cyr, city: i === 0, norm: clean(lat) }));
    const streets = data.streets.map(([id, lat, cyr, place, nums, coords]) => {
        const houses = nums.split('|');
        const points = [];
        let pLat = 0;
        let pLng = 0;
        for (let i = 0; i < coords.length; i += 2) {
            pLat += coords[i];
            pLng += coords[i + 1];
            points.push([pLat / 1e5, pLng / 1e5]);
        }
        const norm = clean(lat);
        return { id: String(id), lat, cyr, place: places[place], norm, alt: altName(norm), houses, keys: houses.map(numKey), points };
    });
    return { places, streets, byId: new Map(streets.map((street) => [street.id, street])) };
};

export const loadAddresses = () => {
    if (state.index) return Promise.resolve(state.index);
    if (!loading) {
        loading = fetch(ADDRESSES_URL)
            .then((response) => {
                if (!response.ok) throw new Error(`addresses: HTTP ${response.status}`);
                return response.json();
            })
            .then((data) => {
                setState({ index: buildIndex(data), failed: false });
                return state.index;
            })
            .catch((error) => {
                loading = null;
                setState({ index: null, failed: true });
                throw error;
            });
    }
    return loading;
};

const PREFIXES = new Set(['ul', 'ulica', 'br', 'broj']);
const NUMBER = /^(\d+[a-z]{0,2}(\/\d+[a-z]?)?|bb)$/;

// "ul. Pupinova 5, Ečka" -> { street: 'pupinova', number: '5', place }
export const parseAddressQuery = (query, places) => {
    let text = ` ${clean(query)} `;
    let place = null;
    places
        .filter((item) => !item.city)
        .forEach((item) => {
            if (!place && text.includes(` ${item.norm} `)) {
                place = item;
                text = text.replace(` ${item.norm} `, ' ');
            }
        });
    if (!place && text.includes(' zrenjanin ')) text = text.replace(' zrenjanin ', ' ');
    const tokens = text
        .trim()
        .split(' ')
        .filter(Boolean)
        .map((token) => (token === 'bul' ? 'bulevar' : token))
        .filter((token) => !PREFIXES.has(token));
    let number = null;
    if (tokens.length > 1 && NUMBER.test(tokens[tokens.length - 1])) number = tokens.pop();
    return { street: tokens.join(' '), number, place };
};

const scoreName = (norm, text) => {
    if (norm === text) return 0;
    if (norm.startsWith(text)) return 1;
    if (norm.includes(` ${text}`)) return 2;
    if (norm.includes(text)) return 3;
    return null;
};

const streetScore = (street, text) => {
    const main = scoreName(street.norm, text);
    const alt = street.alt ? scoreName(street.alt, text) : null;
    if (main == null) return alt;
    return alt == null ? main : Math.min(main, alt);
};

const pointOf = (street, i) => ({ lat: street.points[i][0], lng: street.points[i][1] });

const houseFor = (street, number) => {
    if (!number) {
        const mid = Math.floor(street.houses.length / 2);
        return { num: null, approx: false, ...pointOf(street, mid) };
    }
    const key = numKey(number);
    const exact = street.keys.indexOf(key);
    if (exact !== -1) return { num: street.houses[exact], approx: false, exact: true, ...pointOf(street, exact) };
    const wanted = numValue(number);
    if (wanted == null) return null;
    let best = -1;
    street.houses.forEach((house, i) => {
        const value = numValue(house);
        if (value == null) return;
        if (best === -1 || Math.abs(value - wanted) < Math.abs(numValue(street.houses[best]) - wanted)) best = i;
    });
    return best === -1 ? null : { num: street.houses[best], approx: true, ...pointOf(street, best) };
};

/**
 * searchAddresses(index, query, { limit }) -> [{ streetId, street, num, approx, lat, lng, score }]
 * num is null for a street-only hit (point = its middle address); approx marks the nearest house number
 * when the typed one does not exist.
 */
export const searchAddresses = (idx, query, { limit = 6 } = {}) => {
    if (!idx) return [];
    const { street: text, number, place } = parseAddressQuery(query, idx.places);
    if (text.length < 2) return [];
    const hits = [];
    idx.streets.forEach((street) => {
        if (place && street.place !== place) return;
        const score = streetScore(street, text);
        if (score == null) return;
        const house = houseFor(street, number);
        if (!house) return;
        hits.push({ streetId: street.id, street, ...house, score: house.exact ? -1 : score + (house.approx ? 4 : 0) });
    });
    hits.sort(
        (a, b) =>
            a.score - b.score ||
            Number(b.street.place.city) - Number(a.street.place.city) ||
            a.street.lat.length - b.street.lat.length ||
            a.street.lat.localeCompare(b.street.lat, 'sr'),
    );
    return hits.slice(0, limit);
};

export const looksLikeAddress = (query) => /\d/.test(query.replace(/^\s*\d+\s*\.?\s*/, ''));

export const addressParam = (hit) => (hit.num ? `addr:${hit.streetId}-${hit.num}` : `addr:${hit.streetId}`);

export const parseAddressParam = (rest) => {
    const match = /^(\d+)(?:-(.+))?$/.exec(rest ?? '');
    return match ? { streetId: match[1], num: match[2] ?? null } : null;
};

export const resolveAddress = (idx, streetId, num) => {
    const street = idx?.byId.get(String(streetId));
    if (!street) return null;
    if (!num) return { streetId: street.id, street, ...houseFor(street, null) };
    const i = street.keys.indexOf(numKey(num));
    return i === -1 ? null : { streetId: street.id, street, num: street.houses[i], approx: false, ...pointOf(street, i) };
};

const cyrNumber = (num) => num.replace(/[^\d/]+/g, (letters) => transliterate(letters));

// "Pupinova 5" in the city, "Pupinova 5, Ečka" in a village; Cyrillic in 'cyr', Latin otherwise.
export const addressLabel = (hit, lang) => {
    const cyr = lang === 'cyr';
    const street = cyr ? hit.street.cyr : hit.street.lat;
    const num = hit.num ? ` ${cyr ? cyrNumber(hit.num) : hit.num}` : '';
    const place = hit.street.place.city ? '' : `, ${cyr ? hit.street.place.cyr : hit.street.place.lat}`;
    return `${street}${num}${place}`;
};
