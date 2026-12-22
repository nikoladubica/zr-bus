import { MAX_CUSTOM_PLACES, PLACES_KEY, PLACES_VERSION, sanitizePlaces } from '../../utils/places';

const safeLocalStorage = typeof localStorage !== 'undefined' ? localStorage : { getItem: () => null, setItem: () => {}, removeItem: () => {} };

const loadPlaces = () => {
    try {
        const parsed = JSON.parse(safeLocalStorage.getItem(PLACES_KEY));
        return parsed?.v === PLACES_VERSION ? sanitizePlaces(parsed.places) : [];
    } catch {
        return [];
    }
};

const persist = (places) => {
    try {
        safeLocalStorage.setItem(PLACES_KEY, JSON.stringify({ v: PLACES_VERSION, places }));
    } catch {
        // storage full or blocked: keep the in-memory state
    }
};

const newId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const createPlacesSlice = (set, get) => ({
    places: loadPlaces(),

    setPlace: (input) => {
        const { places } = get();
        const existing = input.id ? places.find((place) => place.id === input.id) : null;
        const kind = existing?.kind ?? input.kind;
        let next;

        if (existing) {
            next = places.map((place) => (place.id === existing.id ? { ...place, ...input, id: place.id, kind: place.kind } : place));
        } else if (kind === 'custom') {
            if (places.filter((place) => place.kind === 'custom').length >= MAX_CUSTOM_PLACES) return false;
            next = [...places, { ...input, id: newId(), kind }];
        } else {
            const current = places.find((place) => place.kind === kind);
            next = current
                ? places.map((place) => (place.id === current.id ? { ...place, ...input, id: current.id, kind } : place))
                : [...places, { ...input, id: newId(), kind }];
        }

        const clean = sanitizePlaces(next);
        persist(clean);
        set({ places: clean });
        return true;
    },

    removePlace: (id) => {
        const next = get().places.filter((place) => place.id !== id);
        persist(next);
        set({ places: next });
    },

    reorderPlaces: (ids) => {
        const { places } = get();
        const byId = new Map(places.map((place) => [place.id, place]));
        const ordered = ids.map((id) => byId.get(id)).filter(Boolean);
        const rest = places.filter((place) => !ids.includes(place.id));
        const next = [...ordered, ...rest];
        persist(next);
        set({ places: next });
    },
});

export default createPlacesSlice;
