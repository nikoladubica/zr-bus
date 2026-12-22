import { LINES_ROUTES, LINES_LOCATIONS, LINES_LOCATIONS_DEPARTURES, TIMETABLE } from '../../utils/api';
import { position } from '../../utils/enums';
import { getClosestStop } from '../../utils/helpers';
import { belgradeDayType, belgradeMinuteOfDay, createPlanner, placeKey } from '../../utils/planner';

const safeLocalStorage = typeof localStorage !== 'undefined' ? localStorage : { getItem: () => null, setItem: () => {}, removeItem: () => {} };

const loadRecentSearches = () => {
    try {
        const parsed = JSON.parse(safeLocalStorage.getItem('recentSearches'));
        return Array.isArray(parsed) ? parsed : [];
    } catch { return []; }
};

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
    journey: null,
    walkTo: null,
};

const timetableRequests = new Map();
let plannerCache = { timetable: null, locations: null, planner: null };
let plannerTimingLogged = false;

const createLineSlice = (set, get) => ({
    activeLine: 1,
    line: null,
    data: [],
    linesLocations: [],
    departures: [],
    selectedStopId: null,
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
    timetables: {},
    timetableStatus: {},
    allLinesLocations: [],
    closestStopInfo: null,
    closestStopDepartures: [],
    favouriteDepartures: {},
    favourites: loadFavourites(),
    isSearchOpen: false,
    searchQuery: '',
    recentSearches: loadRecentSearches(),
    searchMode: 'stanica',
    tripFrom: null,
    tripTo: null,
    tripAt: null,
    tripMode: 'depart',
    tripResults: [],
    tripLoading: false,
    tripError: null,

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

    openSearch: (mode = 'stanica') => set({ isSearchOpen: true, sheetSnap: 'full', searchMode: mode }),
    closeSearch: () => set({ isSearchOpen: false, searchQuery: '' }),
    setSearchQuery: (q) => set({ searchQuery: q }),
    setSearchMode: (mode) => set({ searchMode: mode }),
    setTripFrom: (from) => set({ tripFrom: from, tripResults: [], tripError: null }),
    setTripTo: (to) => set({ tripTo: to, tripResults: [], tripError: null }),
    setTripAt: (at) => set({ tripAt: at, tripResults: [], tripError: null }),
    setTripMode: (mode) => set({ tripMode: mode, tripResults: [], tripError: null }),
    swapTripEndpoints: () => set((s) => ({ tripFrom: s.tripTo, tripTo: s.tripFrom, tripResults: [], tripError: null })),
    clearTrip: () => set({ tripFrom: null, tripTo: null, tripAt: null, tripMode: 'depart', tripResults: [], tripError: null }),

    addRecentSearch: (item) => set((state) => {
        const next = [item, ...state.recentSearches.filter(
            (r) => !(r.type === item.type && r.id === item.id)
        )].slice(0, 5);
        safeLocalStorage.setItem('recentSearches', JSON.stringify(next));
        return { recentSearches: next };
    }),

    selectStopFromSearch: (locationId, lat, lng) => {
        const { fetchStopDepartures, closeSearch, addRecentSearch } = get();
        addRecentSearch({ type: 'stop', id: locationId });
        set({ mapCenter: { lat, lng }, mapZoom: 16 });
        fetchStopDepartures(locationId);
        closeSearch();
    },

    selectLineFromSearch: (lineId) => {
        const { filterLineById, closeSearch, addRecentSearch } = get();
        addRecentSearch({ type: 'line', id: lineId });
        filterLineById(lineId);
        closeSearch();
        set({ sheetSnap: 'peek' });
    },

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

    fetchClosestStopDepartures: async () => {
        const { linesLocations, currentLocation } = get();
        const closest = getClosestStop(linesLocations, currentLocation);
        if (!closest) return;

        set({ closestStopInfo: closest });

        try {
            const results = await Promise.all(
                closest.entries.map((entry) =>
                    fetch(`${LINES_LOCATIONS_DEPARTURES}/${entry.id}`).then((r) => r.json()),
                ),
            );
            set({ closestStopDepartures: results });
        } catch {
            set({ closestStopDepartures: [] });
        }
    },

    fetchFavouriteDepartures: async () => {
        const { allLinesLocations, favourites } = get();
        if (!favourites.length || !allLinesLocations.length) return;

        const results = {};
        await Promise.all(
            favourites.map(async (locationId) => {
                const entries = allLinesLocations.filter((e) => e.locations?.id === locationId);
                if (!entries.length) return;
                try {
                    const deps = await Promise.all(
                        entries.map((e) =>
                            fetch(`${LINES_LOCATIONS_DEPARTURES}/${e.id}`).then((r) => r.json()),
                        ),
                    );
                    results[locationId] = deps;
                } catch {
                    results[locationId] = [];
                }
            }),
        );
        set({ favouriteDepartures: results });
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
    fetchDepartures: async (ids, locationId) => {
        try {
            const results = await Promise.all(
                ids.map((id) => fetch(`${LINES_LOCATIONS_DEPARTURES}/${id}`).then((r) => r.json()))
            );
            set({ departures: results, selectedStopId: locationId });
        } catch {
            set({ departures: [], selectedStopId: locationId });
        }
    },
    fetchStopDepartures: (locationId) => {
        const { sheetSnap } = get();
        set({ selectedStopId: locationId, sheetSnap: sheetSnap === 'peek' ? 'half' : sheetSnap });
    },
    clearSelectedStop: () => set({ selectedStopId: null }),

    planTrip: async () => {
        const { tripFrom, tripTo, tripAt, tripMode } = get();
        if (!tripFrom || !tripTo) return;

        if (placeKey(tripFrom) === placeKey(tripTo)) {
            set({ tripError: 'same_stop', tripLoading: false, tripResults: [] });
            return;
        }

        set({ tripLoading: true, tripError: null, tripResults: [] });

        const day = belgradeDayType();
        await Promise.all([
            get().fetchTimetable(day),
            get().allLinesLocations.length ? null : get().fetchAllLinesLocations(),
        ]);

        const planner = get().getPlanner(day);
        if (!planner) {
            set({ tripError: 'fetch_error', tripLoading: false });
            return;
        }
        if (!planner.hasService) {
            set({ tripError: 'no_service', tripLoading: false });
            return;
        }

        const started = performance.now();
        const results = planner.plan(tripFrom, tripTo, { at: tripAt ?? undefined, mode: tripMode, now: belgradeMinuteOfDay() });
        if (import.meta.env.DEV && !plannerTimingLogged) {
            plannerTimingLogged = true;
            console.info(`planner.plan took ${(performance.now() - started).toFixed(1)} ms`);
        }

        set({ tripResults: results, tripError: results.length ? null : 'no_route', tripLoading: false });
    },

    selectTripItinerary: (option) => {
        const { filterLineById, closeSearch, allLinesLocations } = get();
        const leg = option?.legs?.[0];
        if (!leg) return;
        const board = allLinesLocations.find((entry) => entry?.locations?.id === leg.fromLocationId)?.locations;
        filterLineById(leg.lineId);
        if (board) set({ mapCenter: { lat: Number(board.lat), lng: Number(board.lng) }, mapZoom: 16 });
        closeSearch();
    },
    fetchLinesLocations: async (lineId) => {
        const fullUrl = `${LINES_LOCATIONS}/${lineId}`;
        set({ isLoading: true, error: null });
        try {
            const response = await fetch(fullUrl);
            if (!response.ok) throw new Error(response.status);
            const printable = await response.json();

            set({ linesLocations: printable, isLoading: false });
            const { currentLocation, fetchClosestStopDepartures } = get();
            if (currentLocation?.lat && currentLocation?.lng) {
                fetchClosestStopDepartures();
            }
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
                const { linesLocations, fetchClosestStopDepartures } = get();
                if (linesLocations.length > 0) {
                    fetchClosestStopDepartures();
                }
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
