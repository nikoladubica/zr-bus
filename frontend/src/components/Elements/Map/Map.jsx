import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import MapGL, { AttributionControl, Layer, Marker, Source } from 'react-map-gl/maplibre';
import 'maplibre-gl/dist/maplibre-gl.css';

import { getHomeStyle, maplibregl, TILES_BOUNDS } from './mapStyles';
import { getClosestStation } from '../../../utils/helpers';
import { position } from '../../../utils/enums';
import useStore from '../../../store/client/useStore';
import { useScript } from '../../../context/ScriptContext.jsx';
import { useTheme } from '../../../context/ThemeContext.jsx';
import { useRetro } from '../../../context/RetroContext.jsx';

const STOPS_LAYER_ID = 'stops';
const STOP_PITCH = 55;

const Map = () => {
    const { script } = useScript();
    const { theme } = useTheme();
    const { retro } = useRetro();
    const data = useStore((state) => state.data);
    const line = useStore((state) => state.line);
    const linesLocations = useStore((state) => state.linesLocations);
    const currentLocation = useStore((state) => state.currentLocation);
    const mapCenter = useStore((state) => state.mapCenter);
    const mapZoom = useStore((state) => state.mapZoom);
    const fetchLines = useStore((state) => state.fetchLines);
    const filterLineById = useStore((state) => state.filterLineById);
    const getCurrentLocation = useStore((state) => state.getCurrentLocation);
    const selectedStopId = useStore((state) => state.selectedStopId);
    const fetchStopDepartures = useStore((state) => state.fetchStopDepartures);
    const isLoading = useStore((state) => state.isLoading);
    const error = useStore((state) => state.error);
    const geoError = useStore((state) => state.geoError);
    const fetchAllLinesLocations = useStore((state) => state.fetchAllLinesLocations);

    const mapRef = useRef(null);
    const [cursor, setCursor] = useState('');
    const lineColor = line?.hex_color || '#404040';
    const isCyrillic = script === 'cyrillic';
    const hasCenter = mapCenter?.lat != null && mapCenter?.lng != null;

    useEffect(() => {
        fetchLines();
    }, [fetchLines]);

    useEffect(() => {
        getCurrentLocation();
    }, [getCurrentLocation]);

    useEffect(() => {
        filterLineById(1);
    }, [data, filterLineById]);

    useEffect(() => {
        fetchAllLinesLocations();
    }, [fetchAllLinesLocations]);

    useEffect(() => {
        const map = mapRef.current;
        if (!map || mapCenter?.lat == null || mapCenter?.lng == null) return;
        map.flyTo({
            center: [Number(mapCenter.lng), Number(mapCenter.lat)],
            zoom: mapZoom,
            pitch: mapZoom >= 16 ? STOP_PITCH : map.getPitch(),
            essential: true,
        });
    }, [mapCenter, mapZoom]);

    const uniqueStops = useMemo(() => {
        const byLocation = {};
        linesLocations.forEach((marker) => {
            const locId = marker?.locations?.id;
            if (!byLocation[locId]) {
                byLocation[locId] = { locationId: locId, location: marker.locations, entries: [] };
            }
            byLocation[locId].entries.push({ id: marker.id, stop_number: marker.stop_number, lines: marker.lines });
        });
        return Object.values(byLocation).map((s) => ({
            ...s,
            entries: s.entries.sort((a, b) => a.stop_number - b.stop_number),
        }));
    }, [linesLocations]);

    const stopsGeoJson = useMemo(() => ({
        type: 'FeatureCollection',
        features: uniqueStops
            .filter((stop) => stop.location?.lat != null && stop.location?.lng != null)
            .map((stop) => ({
                type: 'Feature',
                geometry: { type: 'Point', coordinates: [Number(stop.location.lng), Number(stop.location.lat)] },
                properties: { locationId: stop.locationId },
            })),
    }), [uniqueStops]);

    const routeGeoJson = useMemo(() => (
        line?.route?.coordinates
            ? { type: 'Feature', geometry: line.route, properties: {} }
            : null
    ), [line]);

    const closestStation = useMemo(
        () => getClosestStation(linesLocations, currentLocation),
        [linesLocations, currentLocation],
    );

    const stopsLayer = useMemo(() => {
        const isSelected = ['==', ['get', 'locationId'], selectedStopId ?? -1];
        return {
            id: STOPS_LAYER_ID,
            type: 'circle',
            paint: {
                'circle-radius': ['case', isSelected, 9, 6],
                'circle-color': ['case', isSelected, lineColor, '#ffffff'],
                'circle-stroke-color': ['case', isSelected, '#ffffff', lineColor],
                'circle-stroke-width': ['case', isSelected, 2.5, 1],
            },
        };
    }, [selectedStopId, lineColor]);

    const routeLayer = useMemo(() => ({
        id: 'route',
        type: 'line',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
            'line-color': lineColor,
            'line-width': 3,
            ...(line?.direction === 'B' ? { 'line-dasharray': [1, 2.5] } : {}),
        },
    }), [lineColor, line?.direction]);

    const handleClick = useCallback((event) => {
        const locationId = event.features?.[0]?.properties?.locationId;
        if (locationId != null) fetchStopDepartures(locationId);
    }, [fetchStopDepartures]);

    const resetCamera = useCallback(() => {
        mapRef.current?.easeTo({ pitch: 0, bearing: 0 });
    }, []);

    if (isLoading && data.length === 0) {
        return (
            <div className="w-full h-full flex items-center justify-center dark:bg-white/5 bg-black/5">
                <div className="flex flex-col items-center gap-3">
                    <div className="w-8 h-8 rounded-full border-2 dark:border-white/20 border-black/20 border-t-transparent animate-spin" />
                    <span className="text-sm dark:text-white/50 text-gray-500">
                        {isCyrillic ? 'Учитавање...' : 'Učitavanje...'}
                    </span>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="w-full h-full flex items-center justify-center dark:bg-red-900/20 bg-red-50">
                <div className="flex flex-col items-center gap-2 text-center px-6">
                    <span className="text-2xl">⚠</span>
                    <p className="text-sm font-medium dark:text-red-300 text-red-600">{error}</p>
                </div>
            </div>
        );
    }

    return (
        <div className="home-map relative w-full h-full">
            <MapGL
                ref={mapRef}
                mapLib={maplibregl}
                initialViewState={{
                    longitude: Number(hasCenter ? mapCenter.lng : position.lng),
                    latitude: Number(hasCenter ? mapCenter.lat : position.lat),
                    zoom: mapZoom,
                }}
                mapStyle={getHomeStyle(theme, retro)}
                maxBounds={TILES_BOUNDS}
                minZoom={11}
                maxZoom={19}
                maxPitch={70}
                style={{ width: '100%', height: '100%' }}
                attributionControl={false}
                interactiveLayerIds={[STOPS_LAYER_ID]}
                cursor={cursor}
                onMouseEnter={() => setCursor('pointer')}
                onMouseLeave={() => setCursor('')}
                onClick={handleClick}
            >
                <AttributionControl compact position="top-right" />

                {routeGeoJson && (
                    <Source id="route" type="geojson" data={routeGeoJson}>
                        <Layer {...routeLayer} />
                    </Source>
                )}

                <Source id="stops" type="geojson" data={stopsGeoJson}>
                    <Layer {...stopsLayer} />
                </Source>

                {closestStation?.coords?.[0] != null && closestStation?.coords?.[1] != null && (
                    <Marker
                        longitude={Number(closestStation.coords[1])}
                        latitude={Number(closestStation.coords[0])}
                        style={{ pointerEvents: 'none' }}
                    >
                        <div
                            className="map-pulse w-6 h-6 rounded-full"
                            style={{ backgroundColor: `color-mix(in srgb, ${lineColor} 30%, transparent)` }}
                        />
                    </Marker>
                )}

                {!!currentLocation?.lat && !!currentLocation?.lng && (
                    <Marker
                        longitude={Number(currentLocation.lng)}
                        latitude={Number(currentLocation.lat)}
                        style={{ pointerEvents: 'none' }}
                    >
                        <div className="relative w-6 h-6 flex items-center justify-center">
                            <div className="map-pulse absolute inset-0 rounded-full bg-[#2286ff]/30" />
                            <div className="relative w-3 h-3 rounded-full bg-[#2286ff] border-2 border-white" />
                        </div>
                    </Marker>
                )}
            </MapGL>

            <button
                type="button"
                onClick={resetCamera}
                title={isCyrillic ? 'Север горе / 2D' : 'Sever gore / 2D'}
                aria-label={isCyrillic ? 'Врати поглед на север и 2D' : 'Vrati pogled na sever i 2D'}
                className={`absolute right-3 top-1/2 -translate-y-1/2 z-[500] select-none ${
                    retro
                        ? 'win-btn text-xs'
                        : 'w-9 h-9 p-0 flex items-center justify-center rounded-full text-[11px] font-bold backdrop-blur-xl dark:bg-black/60 bg-white/80 border dark:border-white/15 border-black/10 dark:text-white/80 text-gray-700 shadow'
                }`}
            >
                2D
            </button>

            {geoError && (
                <div className="absolute bottom-4 right-4 z-[1000] px-3 py-1.5 rounded-full dark:bg-black/70 bg-white/80 backdrop-blur-xl border dark:border-white/10 border-black/10 shadow text-xs dark:text-white/60 text-gray-500">
                    ⚠ {geoError}
                </div>
            )}

        </div>
    );
};

export default Map;
