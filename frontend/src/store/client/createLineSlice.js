import { LINES_ROUTES, LINES_LOCATIONS, TIMETABLE } from '../../utils/api';
import { position } from '../../utils/enums';
import { createPlanner } from '../../utils/planner';

const safeLocalStorage = typeof localStorage !== 'undefined' ? localStorage : { getItem: () => null, setItem: () => {}, removeItem: () => {} };

const loadFavourites = () => {
    try {
        const parsed = JSON.parse(safeLocalStorage.getItem('favourites'));
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
};

export const DEFAULT_MAP_VIEW = {
    mode: 'network',
    highlightLine: null,
    selectedLine: null,
    selectedDirection: 'A',
    selectedStop: null,
    hoverStop: null,
    journey: null,
    walkTo: null,
};

const timetableRequests = new Map();
let plannerCache = { timetable: null, locations: null, planner: null };

const createLineSlice = (set, get) => ({
    activeLine: 1,
    line: null,
    data: [],
    linesLocations: [],
    selectedStopId: null,
    stopPopup: null,
    isLoading: false,
    error: null,
    geoError: null,
    currentLocation: {
        lat: null,
        lng: null,
    },
    mapCenter: position || { lat: null, lng: null },
    mapZoom: 13,
    mapIs3d: false,
    sheetSnap: 'peek',
    mapInsets: { top: 0, right: 0, bottom: 0, left: 0 },
    mapView: DEFAULT_MAP_VIEW,
    mapFit: null,
    kreni: null,
    timetables: {},
    timetableStatus: {},
    allLinesLocations: [],
    favourites: loadFavourites(),

    setCurrentLocation: (lat, lng) => set({ currentLocation: { lat, lng }, geoError: null }),

    setKreni: (kreni) => set({ kreni }),

    setMapInsets: (insets) => {
        const current = get().mapInsets;
        if (['top', 'right', 'bottom', 'left'].every((side) => current[side] === insets[side])) return;
        set({ mapInsets: insets });
    },

    fetchTimetable: (day) => {
        const status = get().timetableStatus[day];
        if (status === 'ready') return Promise.resolve();
        if (timetableRequests.has(day)) return timetableRequests.get(day);
        set((state) => ({ timetableStatus: { ...state.timetableStatus, [day]: 'loading' } }));
        const request = (async () => {
            try {
                const response = await fetch(`${TIMETABLE}?day=${day}`);
                if (!response.ok) throw new Error(response.status);
                const data = await response.json();
                set((state) => ({
                    timetables: { ...state.timetables, [day]: data },
                    timetableStatus: { ...state.timetableStatus, [day]: 'ready' },
                }));
            } catch {
                set((state) => ({ timetableStatus: { ...state.timetableStatus, [day]: 'error' } }));
            } finally {
                timetableRequests.delete(day);
            }
        })();
        timetableRequests.set(day, request);
        return request;
    },

    getPlanner: (day) => {
        const { timetables, allLinesLocations } = get();
        const timetable = timetables[day];
        if (!timetable || !allLinesLocations.length) return null;
        if (plannerCache.timetable === timetable && plannerCache.locations === allLinesLocations) return plannerCache.planner;

        const stops = new Map();
        const lines = new Map();
        allLinesLocations.forEach((entry) => {
            const location = entry?.locations;
            if (location?.id != null && !stops.has(location.id)) {
                stops.set(location.id, { id: location.id, lat: location.lat, lng: location.lng });
            }
            const line = entry?.lines;
            if (line?.id != null && !lines.has(line.id)) {
                lines.set(line.id, { id: line.id, number: line.number, color: line.hex_color });
            }
        });
        const planner = createPlanner({ timetable, stops: [...stops.values()], lines: [...lines.values()] });
        plannerCache = { timetable, locations: allLinesLocations, planner };
        return planner;
    },

    setMapView: (patch) => {
        const current = get().mapView;
        if (Object.keys(patch).every((key) => current[key] === patch[key])) return;
        set({ mapView: { ...current, ...patch } });
    },

    resetMapView: () => set({ mapView: DEFAULT_MAP_VIEW }),

    requestMapFit: (target) => set({ mapFit: { target, seq: (get().mapFit?.seq ?? 0) + 1 } }),

    setMapIs3d: (value) => {
        if (get().mapIs3d !== value) set({ mapIs3d: value });
    },

    addFavourite: (locationId) => {
        set((state) => {
            if (state.favourites.includes(locationId)) return {};
            const next = [...state.favourites, locationId];
            safeLocalStorage.setItem('favourites', JSON.stringify(next));
            return { favourites: next };
        });
    },
    removeFavourite: (locationId) => {
        set((state) => {
            const next = state.favourites.filter((id) => id !== locationId);
            safeLocalStorage.setItem('favourites', JSON.stringify(next));
            return { favourites: next };
        });
    },
    toggleFavourite: (locationId) => {
        const { addFavourite, removeFavourite, isFavourite } = get();
        isFavourite(locationId) ? removeFavourite(locationId) : addFavourite(locationId);
    },
    isFavourite: (locationId) => get().favourites.includes(locationId),

    snapSheetTo: (snap) => set({ sheetSnap: snap }),
    updateActiveLine: (newId) => set({ activeLine: newId }),
    resetActiveLine: () => set({ activeLine: 1 }),

    fetchAllLinesLocations: async () => {
        try {
            const response = await fetch(LINES_LOCATIONS);
            if (!response.ok) throw new Error(response.status);
            const data = await response.json();
            const cityData = data.filter((e) => (e.lines?.category ?? 'city') === 'city');
            set({ allLinesLocations: cityData });
        } catch {
            // Silent failure — home sheet degrades gracefully
        }
    },

    fetchLines: async () => {
        set({ isLoading: true, error: null });
        try {
            const response = await fetch(LINES_ROUTES);
            if (!response.ok) throw new Error(response.status);
            const structured = await response.json();

            const mapped = structured.map((item, index) => {
                if (item?.line?.direction !== null) {
                    if (item?.line?.direction === 'A') {
                        return [
                            {
                                id: item?.id,
                                line_id: item?.line?.id,
                                number: item?.line?.number,
                                direction: item?.line?.direction,
                                hex_color: item?.line?.hex_color,
                                lat_name: item?.line?.lat_name,
                                cyr_name: item?.line?.cyr_name,
                                category: item?.line?.category,
                                route: item?.route,
                            },
                            {
                                id: structured?.[index + 1]?.id,
                                line_id: structured?.[index + 1]?.line?.id,
                                number: structured?.[index + 1]?.line?.number,
                                direction: structured?.[index + 1]?.line?.direction,
                                hex_color: structured?.[index + 1]?.line?.hex_color,
                                lat_name: structured?.[index + 1]?.line?.lat_name,
                                cyr_name: structured?.[index + 1]?.line?.cyr_name,
                                category: structured?.[index + 1]?.line?.category,
                                route: structured?.[index + 1]?.route,
                            },
                        ];
                    }
                } else {
                    return [
                        {
                            id: item?.id,
                            line_id: item?.line?.id,
                            number: item?.line?.number,
                            direction: item?.line?.direction,
                            hex_color: item?.line?.hex_color,
                            lat_name: item?.line?.lat_name,
                            cyr_name: item?.line?.cyr_name,
                            category: item?.line?.category,
                            route: item?.route,
                        },
                    ];
                }
            });

            const cityOnly = mapped.filter((element) => {
                if (!element) return false;
                return (element[0]?.category ?? 'city') === 'city';
            });
            set({ data: cityOnly, isLoading: false });
        } catch {
            set({ error: 'Nije moguće učitati linije. Proverite konekciju.', isLoading: false });
        }
    },
    fetchStopDepartures: (locationId) => {
        const { sheetSnap } = get();
        set({ selectedStopId: locationId, sheetSnap: sheetSnap === 'peek' ? 'half' : sheetSnap });
    },
    clearSelectedStop: () => set({ selectedStopId: null }),

    openStopPopup: (locationId) => {
        const location = get().allLinesLocations.find((entry) => entry?.locations?.id === locationId)?.locations;
        if (!location) return;
        get().setMapView({ selectedStop: locationId });
        set({
            stopPopup: locationId,
            mapCenter: { lat: Number(location.lat), lng: Number(location.lng) },
            mapZoom: Math.max(get().mapZoom, 16),
        });
    },
    flyToStop: (locationId) => {
        const location = get().allLinesLocations.find((entry) => entry?.locations?.id === locationId)?.locations;
        if (!location) return;
        set({
            mapCenter: { lat: Number(location.lat), lng: Number(location.lng) },
            mapZoom: Math.max(get().mapZoom, 16),
        });
    },
    closeStopPopup: () => {
        if (get().stopPopup == null) return;
        get().setMapView({ selectedStop: null });
        set({ stopPopup: null });
    },

    fetchLinesLocations: async (lineId) => {
        const fullUrl = `${LINES_LOCATIONS}/${lineId}`;
        set({ isLoading: true, error: null });
        try {
            const response = await fetch(fullUrl);
            if (!response.ok) throw new Error(response.status);
            const printable = await response.json();

            set({ linesLocations: printable, isLoading: false });
        } catch {
            set({ error: 'Nije moguće učitati stanice. Proverite konekciju.', isLoading: false });
        }
    },
    filterLineById: (id) => {
        const { data, fetchLinesLocations } = get();

        if (data?.length > 0) {
            const flatData = data.flatMap((it) => it);
            const filtered = flatData.find(
                (item) => parseInt(item?.line_id) === parseInt(id),
            );

            set({ activeLine: id, line: filtered || null });

            fetchLinesLocations(filtered?.line_id);
        }
    },
    getCurrentLocation: () => {
        if (typeof navigator === 'undefined' || !navigator.geolocation) {
            set({ geoError: 'Lokacija nije dostupna.' });
            return;
        }
        set({ geoError: null });
        navigator.geolocation.getCurrentPosition(
            (position) => {
                set({
                    currentLocation: {
                        lat: position?.coords?.latitude || null,
                        lng: position?.coords?.longitude || null,
                    },
                    geoError: null,
                });
            },
            (err) => {
                const messages = {
                    1: 'Lokacija nije dozvoljena.',
                    2: 'Lokacija nije dostupna.',
                    3: 'Istek vremena za lokaciju.',
                };
                set({ geoError: messages[err.code] ?? 'Greška pri određivanju lokacije.' });
            },
            { timeout: 10000, maximumAge: 60000 },
        );
    },
    getCurrentLocationWithRecenter: () => {
        const { currentLocation, getCurrentLocation } = get();

        getCurrentLocation();
        set({
            mapCenter: { ...currentLocation },
            mapZoom: 15,
        });
    },
});

export default createLineSlice;
