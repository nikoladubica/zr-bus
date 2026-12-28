import { LINES_ROUTES, LINES_LOCATIONS, TIMETABLE } from '../../utils/api';
import { position } from '../../utils/enums';
import { createPlanner } from '../../utils/planner';
import { loadWalkGraph as fetchWalkGraph } from '../../utils/walkGraph';

const safeLocalStorage = typeof localStorage !== 'undefined' ? localStorage : { getItem: () => null, setItem: () => {}, removeItem: () => {} };

const BUSES_KEY = 'zrbus_buses_shown';

// A request that hangs on a weak connection must fail, or nothing retries it.
const requestTimeout = () => AbortSignal.timeout?.(20000);

const loadFavourites = () => {
    try {
        const parsed = JSON.parse(safeLocalStorage.getItem('favourites'));
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
};

// On unless switched off; visitors who ask for less motion switch it on themselves.
const loadBusesShown = () => {
    const saved = safeLocalStorage.getItem(BUSES_KEY);
    if (saved != null) return saved === '1';
    return typeof window === 'undefined' || !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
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
let plannerCache = { timetable: null, locations: null, walker: null, planner: null };

const createLineSlice = (set, get) => ({
    data: [],
    selectedStopId: null,
    stopPopup: null,
    selectedBusId: null,
    selectedBusLine: null,
    isLoading: false,
    error: false,
    stopsError: false,
    basemapFailed: false,
    // Runs the map's next retry at once; null when nothing is being retried or the visitor closed the notice.
    mapRetry: null,
    mapCenter: position || { lat: null, lng: null },
    mapZoom: 13,
    mapIs3d: false,
    city3d: false,
    busesShown: loadBusesShown(),
    simNoticeSeen: false,
    linesMuted: false,
    stopLabelsHidden: false,
    sheetSnap: 'peek',
    mapInsets: { top: 0, right: 0, bottom: 0, left: 0 },
    mapView: DEFAULT_MAP_VIEW,
    mapFit: null,
    kreni: null,
    lastPlan: null,
    timetables: {},
    timetableStatus: {},
    allLinesLocations: [],
    favourites: loadFavourites(),
    walkGraph: null,
    walkGraphStatus: 'idle',

    setKreni: (kreni) => set({ kreni }),

    rememberPlan: (search) => set({ lastPlan: { search, at: Date.now() } }),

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
                const response = await fetch(`${TIMETABLE}?day=${day}`, { signal: requestTimeout() });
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

    // The planner works without it (estimated walks) if the file fails to load.
    loadWalkGraph: () => {
        if (get().walkGraphStatus !== 'idle') return;
        set({ walkGraphStatus: 'loading' });
        fetchWalkGraph()
            .then((walkGraph) => set({ walkGraph, walkGraphStatus: 'ready' }))
            .catch(() => set({ walkGraphStatus: 'error' }));
    },

    getPlanner: (day) => {
        const { timetables, allLinesLocations, walkGraph } = get();
        const timetable = timetables[day];
        if (!timetable || !allLinesLocations.length) return null;
        if (plannerCache.timetable === timetable && plannerCache.locations === allLinesLocations && plannerCache.walker === walkGraph) {
            return plannerCache.planner;
        }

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
        const planner = createPlanner({ timetable, stops: [...stops.values()], lines: [...lines.values()], walker: walkGraph });
        plannerCache = { timetable, locations: allLinesLocations, walker: walkGraph, planner };
        return planner;
    },

    setMapView: (patch) => {
        const current = get().mapView;
        if (Object.keys(patch).every((key) => current[key] === patch[key])) return;
        set({ mapView: { ...current, ...patch } });
    },

    resetMapView: () => set({ mapView: DEFAULT_MAP_VIEW }),

    requestMapFit: (target) => set({ mapFit: { target, seq: (get().mapFit?.seq ?? 0) + 1 } }),

    toggleBuses: () => {
        const busesShown = !get().busesShown;
        safeLocalStorage.setItem(BUSES_KEY, busesShown ? '1' : '0');
        set({ busesShown, simNoticeSeen: false });
        if (!busesShown) get().selectBus(null);
    },
    setMapRetry: (mapRetry) => set({ mapRetry }),
    setBasemapFailed: (basemapFailed) => set({ basemapFailed }),
    dismissSimNotice: () => set({ simNoticeSeen: true }),

    // Switching the city on or off tilts or flattens the map; tilting the map never switches the city.
    // Its time controls are useless without buses, so it brings them back.
    setCity3d: (value) => {
        if (value && !get().busesShown) get().toggleBuses();
        set({ city3d: value, mapIs3d: value });
    },

    toggleLinesMuted: () => set((state) => ({ linesMuted: !state.linesMuted })),
    toggleStopLabels: () => set((state) => ({ stopLabelsHidden: !state.stopLabelsHidden })),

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

    fetchAllLinesLocations: async () => {
        try {
            const response = await fetch(`${LINES_LOCATIONS}?category=city`, { signal: requestTimeout() });
            if (!response.ok) throw new Error(response.status);
            const data = await response.json();
            const cityData = data.filter((e) => (e.lines?.category ?? 'city') === 'city');
            set({ allLinesLocations: cityData, stopsError: false });
        } catch {
            set({ stopsError: true });
        }
    },

    fetchLines: async () => {
        set({ isLoading: true });
        try {
            const response = await fetch(`${LINES_ROUTES}?category=city`, { signal: requestTimeout() });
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
            set({ data: cityOnly, isLoading: false, error: false });
        } catch {
            set({ error: true, isLoading: false });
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
            selectedBusId: null,
            selectedBusLine: null,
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

    selectBus: (tripId, number = null) => {
        if (get().selectedBusId === tripId) return;
        if (tripId != null) get().closeStopPopup();
        set({ selectedBusId: tripId, selectedBusLine: number });
    },
});

export default createLineSlice;
