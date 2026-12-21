import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import MapGL, { AttributionControl, Marker, ScaleControl } from 'react-map-gl/maplibre';
import 'maplibre-gl/dist/maplibre-gl.css';

import MapCameraControls from './MapCameraControls';
import MapFit from './MapFit';
import MapJourneyLayer from './MapJourneyLayer';
import MapLabels from './MapLabels';
import MapNetworkLayers, { HIT_LAYER_ID, STOPS_LAYER_ID } from './MapNetworkLayers';
import MapUserLayer from './MapUserLayer';
import { getHomeStyle, maplibregl, ORBIT_PITCH_SPEED, ORBIT_ROTATE_SPEED, TILES_BOUNDS } from './mapStyles';
import { getClosestStation } from '../../../utils/helpers';
import { buildSampleJourney } from '../../../utils/sampleJourney';
import { position } from '../../../utils/enums';
import useMapNetwork from '../../../hooks/useMapNetwork';
import useMediaQuery from '../../../hooks/useMediaQuery';
import useStore from '../../../store/client/useStore';
import useLanguage from '../../../hooks/useLanguage';
import { useTheme } from '../../../context/ThemeContext.jsx';

const Map = ({ onStopClick, onLineClick }) => {
    const { t } = useLanguage();
    const { theme } = useTheme();
    const data = useStore((state) => state.data);
    const line = useStore((state) => state.line);
    const linesLocations = useStore((state) => state.linesLocations);
    const currentLocation = useStore((state) => state.currentLocation);
    const mapCenter = useStore((state) => state.mapCenter);
    const mapZoom = useStore((state) => state.mapZoom);
    const fetchLines = useStore((state) => state.fetchLines);
    const filterLineById = useStore((state) => state.filterLineById);
    const getCurrentLocation = useStore((state) => state.getCurrentLocation);
    const fetchStopDepartures = useStore((state) => state.fetchStopDepartures);
    const isLoading = useStore((state) => state.isLoading);
    const error = useStore((state) => state.error);
    const geoError = useStore((state) => state.geoError);
    const fetchAllLinesLocations = useStore((state) => state.fetchAllLinesLocations);

    const mapRef = useRef(null);
    const [cursor, setCursor] = useState('');
    const lineColor = line?.hex_color || '#404040';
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
            padding: useStore.getState().mapInsets,
            essential: true,
        });
    }, [mapCenter, mapZoom]);

    const network = useMapNetwork();
    const { stops, stopsById } = network;
    const allLinesLocations = useStore((state) => state.allLinesLocations);
    const mode = useStore((state) => state.mapView.mode);
    const selectedLine = useStore((state) => state.mapView.selectedLine);
    const selectedDirection = useStore((state) => state.mapView.selectedDirection);
    const setMapView = useStore((state) => state.setMapView);
    const isDesktop = useMediaQuery('(min-width: 1024px)');
    const [hoverStopId, setHoverStopId] = useState(null);

    const closestStation = useMemo(
        () => (mode === 'nearby' ? getClosestStation(linesLocations, currentLocation) : null),
        [mode, linesLocations, currentLocation],
    );

    const selected = mode === 'line' ? selectedLine : null;

    const lineStops = useMemo(() => {
        if (!selected) return { ids: [], color: null, terminals: [] };
        const entries = allLinesLocations.filter((entry) => String(entry?.lines?.number) === selected);
        const ids = [...new Set(entries.map((entry) => entry?.locations?.id))];
        const direction = entries.some((entry) => entry?.lines?.direction === selectedDirection) ? selectedDirection : null;
        const ordered = entries
            .filter((entry) => direction === null || entry?.lines?.direction === direction)
            .sort((a, b) => a.stop_number - b.stop_number);
        const terminals = [ordered[0], ordered[ordered.length - 1]]
            .map((entry) => stopsById.get(entry?.locations?.id))
            .filter(Boolean);
        return { ids, color: network.colors[selected], terminals };
    }, [selected, selectedDirection, allLinesLocations, stopsById, network.colors]);

    const hubs = useMemo(
        () => (isDesktop && (mode === 'network' || mode === 'nearby') ? stops.filter((stop) => stop.hub) : []),
        [isDesktop, mode, stops],
    );

    const handleClick = useCallback((event) => {
        const feature = event.features?.[0];
        if (feature?.layer?.id === STOPS_LAYER_ID) {
            (onStopClick ?? fetchStopDepartures)(feature.properties.locationId);
        } else if (feature?.layer?.id === HIT_LAYER_ID) {
            onLineClick?.(feature.properties.number);
        }
    }, [onStopClick, onLineClick, fetchStopDepartures]);

    const handleMouseMove = useCallback((event) => {
        const feature = event.features?.[0];
        const layerId = feature?.layer?.id;
        setCursor(layerId ? 'pointer' : '');
        setHoverStopId(layerId === STOPS_LAYER_ID ? feature.properties.locationId : null);
        if (mode === 'network' || mode === 'nearby') {
            setMapView({ highlightLine: layerId === HIT_LAYER_ID ? feature.properties.number : null });
        }
    }, [mode, setMapView]);

    const handleMouseLeave = useCallback(() => {
        setCursor('');
        setHoverStopId(null);
        if (mode === 'network' || mode === 'nearby') setMapView({ highlightLine: null });
    }, [mode, setMapView]);

    useEffect(() => {
        if (!import.meta.env.DEV || !network.colors['1']) return;
        if (new URLSearchParams(window.location.search).get('mapdemo') !== 'journey') return;
        const journey = buildSampleJourney(data, allLinesLocations);
        if (!journey) return;
        setMapView({ mode: 'journey', journey });
        useStore.getState().requestMapFit('journey');
    }, [data, allLinesLocations, network.colors, setMapView]);

    if (isLoading && data.length === 0) {
        return (
            <div className="w-full h-full flex items-center justify-center dark:bg-white/5 bg-black/5">
                <div className="flex flex-col items-center gap-3">
                    <div className="w-8 h-8 rounded-full border-2 dark:border-white/20 border-black/20 border-t-transparent animate-spin" />
                    <span className="text-sm dark:text-white/50 text-gray-500">
                        {t('common.loading')}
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
                rotateSpeed={ORBIT_ROTATE_SPEED}
                pitchSpeed={ORBIT_PITCH_SPEED}
                initialViewState={{
                    longitude: Number(hasCenter ? mapCenter.lng : position.lng),
                    latitude: Number(hasCenter ? mapCenter.lat : position.lat),
                    zoom: mapZoom,
                }}
                mapStyle={getHomeStyle(theme)}
                maxBounds={TILES_BOUNDS}
                minZoom={11}
                maxZoom={19}
                maxPitch={70}
                style={{ width: '100%', height: '100%' }}
                attributionControl={false}
                interactiveLayerIds={[STOPS_LAYER_ID, HIT_LAYER_ID]}
                cursor={cursor}
                onMouseMove={handleMouseMove}
                onMouseLeave={handleMouseLeave}
                onClick={handleClick}
            >
                <AttributionControl compact position="top-right" />
                <ScaleControl unit="metric" position="bottom-right" />
                <MapCameraControls />
                <MapFit stops={stops} />

                <MapNetworkLayers network={network} stopsOnLine={lineStops} />
                <MapJourneyLayer />
                <MapLabels
                    hubs={hubs}
                    terminals={lineStops.terminals}
                    tooltip={hoverStopId != null ? stopsById.get(hoverStopId) : null}
                    colors={network.colors}
                />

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

                <MapUserLayer stopsById={stopsById} />
            </MapGL>

            {geoError && (
                <div className="absolute bottom-4 right-4 z-[1000] px-3 py-1.5 rounded-full dark:bg-black/70 bg-white/80 backdrop-blur-xl border dark:border-white/10 border-black/10 shadow text-xs dark:text-white/60 text-gray-500">
                    ⚠ {geoError}
                </div>
            )}

        </div>
    );
};

export default Map;
