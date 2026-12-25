import { CITY_CENTER, isInCityArea } from '../../utils/cityArea';

const DEMO_KEY = 'zrbus_demo_location';
const PROMPT_SEEN_KEY = 'zrbus_location_prompt_seen';
const LOCATE_ZOOM = 15;
const PICK_ZOOM = 13.5;
const NOWHERE = { lat: null, lng: null };
const GEO_ERRORS = { 1: 'geo.denied', 2: 'geo.unavailable', 3: 'geo.timeout' };

// Session storage: a demo location must not surprise someone who later opens the app in the city.
const session = typeof sessionStorage !== 'undefined' ? sessionStorage : { getItem: () => null, setItem: () => {}, removeItem: () => {} };

const loadDemoLocation = () => {
    try {
        const parsed = JSON.parse(session.getItem(DEMO_KEY));
        return isInCityArea(parsed?.lat, parsed?.lng) ? { lat: parsed.lat, lng: parsed.lng } : null;
    } catch {
        return null;
    }
};

const createLocationSlice = (set, get) => ({
    // Always inside the city area; a position elsewhere only sets `locationOutside`.
    currentLocation: NOWHERE,
    locationOutside: false,
    // Translation key, or null.
    geoError: null,
    demoLocation: null,
    demoPicking: false,
    locationPrompt: false,

    setCurrentLocation: (lat, lng) => {
        const inside = isInCityArea(lat, lng);
        set({ currentLocation: inside ? { lat, lng } : NOWHERE, locationOutside: !inside, geoError: null });
    },

    openLocationPrompt: () => {
        session.setItem(PROMPT_SEEN_KEY, '1');
        set({ locationPrompt: true });
    },
    closeLocationPrompt: () => set({ locationPrompt: false }),

    // On mobile the sheet is lowered so the map can be tapped, then put back.
    startDemoPicking: () => {
        const { demoPicking, sheetSnap, currentLocation } = get();
        set({
            demoPicking: demoPicking || { sheetSnap },
            locationPrompt: false,
            sheetSnap: 'peek',
            mapCenter: currentLocation.lat != null ? { ...currentLocation } : { ...CITY_CENTER },
            mapZoom: PICK_ZOOM,
        });
    },
    stopDemoPicking: () => {
        const { demoPicking } = get();
        if (demoPicking) set({ demoPicking: false, sheetSnap: demoPicking.sheetSnap });
    },

    setDemoLocation: (lat, lng) => {
        if (!isInCityArea(lat, lng)) return;
        session.setItem(DEMO_KEY, JSON.stringify({ lat, lng }));
        get().stopDemoPicking();
        set({
            demoLocation: { lat, lng },
            currentLocation: { lat, lng },
            geoError: null,
            locationPrompt: false,
            mapCenter: { lat, lng },
            mapZoom: Math.max(get().mapZoom, LOCATE_ZOOM),
        });
    },
    clearDemoLocation: () => {
        session.removeItem(DEMO_KEY);
        set({ demoLocation: null, currentLocation: NOWHERE });
        get().getCurrentLocation();
    },

    getCurrentLocation: ({ recenter = false } = {}) => {
        const centerOn = ({ lat, lng }) => {
            if (recenter && lat != null) set({ mapCenter: { lat, lng }, mapZoom: LOCATE_ZOOM });
        };

        const demo = get().demoLocation ?? loadDemoLocation();
        if (demo) {
            set({ demoLocation: demo, currentLocation: demo, geoError: null });
            centerOn(demo);
            return;
        }
        if (typeof navigator === 'undefined' || !navigator.geolocation) {
            set({ geoError: 'geo.unavailable' });
            return;
        }
        set({ geoError: null });
        centerOn(get().currentLocation);
        navigator.geolocation.getCurrentPosition(
            ({ coords }) => {
                // The browser's permission prompt can stay open while the visitor picks a demo location.
                if (get().demoLocation) return;
                get().setCurrentLocation(coords.latitude, coords.longitude);
                centerOn(get().currentLocation);
                if (get().locationOutside && !get().demoPicking && (recenter || !session.getItem(PROMPT_SEEN_KEY))) get().openLocationPrompt();
            },
            (err) => {
                if (!get().demoLocation) set({ geoError: GEO_ERRORS[err.code] ?? 'geo.unavailable' });
            },
            { timeout: 10000, maximumAge: 60000 },
        );
    },
    getCurrentLocationWithRecenter: () => get().getCurrentLocation({ recenter: true }),
});

export default createLocationSlice;
