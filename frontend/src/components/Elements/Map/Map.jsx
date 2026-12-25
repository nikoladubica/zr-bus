import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import MapGL, { AttributionControl, ScaleControl } from 'react-map-gl/maplibre';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useLocation } from 'react-router';

import MapBusLayer, { BUS_HIT_LAYER_ID, BUS_LAYER_ID } from './MapBusLayer';
import MapCameraControls from './MapCameraControls';
import MapFit from './MapFit';
import MapHoverTips from './MapHoverTips';
import MapJourneyLayer from './MapJourneyLayer';
import MapLabels from './MapLabels';
import MapNetworkLayers, { HIT_LAYER_ID, STOPS_LAYER_ID } from './MapNetworkLayers';
import MapStopPopup from './MapStopPopup';
import MapUserLayer from './MapUserLayer';
import { getHomeStyle, maplibregl, MIN_ZOOM, ORBIT_PITCH_SPEED, ORBIT_ROTATE_SPEED, TILES_BOUNDS } from './mapStyles';
import { CITY_BOUNDS } from '../../../utils/cityArea';
import { buildSampleJourney } from '../../../utils/sampleJourney';
import { position } from '../../../utils/enums';
import useMapNetwork from '../../../hooks/useMapNetwork';
import useMediaQuery from '../../../hooks/useMediaQuery';
import useStore from '../../../store/client/useStore';
import useLanguage from '../../../hooks/useLanguage';
import { useTheme } from '../../../context/ThemeContext.jsx';

const INTERACTIVE_LAYERS = [BUS_LAYER_ID, BUS_HIT_LAYER_ID, STOPS_LAYER_ID, HIT_LAYER_ID];
const BUS_LAYERS = [BUS_LAYER_ID, BUS_HIT_LAYER_ID];
const BUS_POPUP_OFFSET_Y = 60;
const LINE_HOVER_LAYERS = [...BUS_LAYERS, HIT_LAYER_ID];

const Map = ({ onStopClick, onLineClick }) => {
    const { t } = useLanguage();
    const { theme } = useTheme();
    const data = useStore((state) => state.data);
    const mapCenter = useStore((state) => state.mapCenter);
    const mapZoom = useStore((state) => state.mapZoom);
    const fetchLines = useStore((state) => state.fetchLines);
    const getCurrentLocation = useStore((state) => state.getCurrentLocation);
    const fetchStopDepartures = useStore((state) => state.fetchStopDepartures);
    const isLoading = useStore((state) => state.isLoading);
    const error = useStore((state) => state.error);
    const demoPicking = useStore((state) => state.demoPicking);
    const setDemoLocation = useStore((state) => state.setDemoLocation);
    const fetchAllLinesLocations = useStore((state) => state.fetchAllLinesLocations);
    const openStopPopup = useStore((state) => state.openStopPopup);
    const closeStopPopup = useStore((state) => state.closeStopPopup);
    const storeHoverStop = useStore((state) => state.mapView.hoverStop);

    const mapRef = useRef(null);
    const [cursor, setCursor] = useState('');
    const hasCenter = mapCenter?.lat != null && mapCenter?.lng != null;

    useEffect(() => {
        fetchLines();
    }, [fetchLines]);

    useEffect(() => {
        getCurrentLocation();
    }, [getCurrentLocation]);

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
        });
    }, [mapCenter, mapZoom]);

    const handleLoad = useCallback(
        (event) => event.target.getCanvas().setAttribute('aria-label', t('map.canvasLabel')),
        [t],
    );

    const network = useMapNetwork();
    const { stops, stopsById } = network;
    const allLinesLocations = useStore((state) => state.allLinesLocations);
    const mode = useStore((state) => state.mapView.mode);
    const selectedLine = useStore((state) => state.mapView.selectedLine);
    const selectedDirection = useStore((state) => state.mapView.selectedDirection);
    const setMapView = useStore((state) => state.setMapView);
    const isDesktop = useMediaQuery('(min-width: 1024px)');
    const city3d = useStore((state) => state.city3d) && isDesktop;
    const busesShown = useStore((state) => state.busesShown);
    const selectBus = useStore((state) => state.selectBus);
    const dismissSimNotice = useStore((state) => state.dismissSimNotice);
    const stopLabelsHidden = useStore((state) => state.stopLabelsHidden);
    const { pathname } = useLocation();
    const showBuses = busesShown && pathname !== '/kreni';
    const [hoverStopId, setHoverStopId] = useState(null);
    const [hoverLine, setHoverLine] = useState(null);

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
        if (demoPicking) {
            setDemoLocation(event.lngLat.lat, event.lngLat.lng);
            return;
        }
        const feature = event.features?.[0];
        if (BUS_LAYERS.includes(feature?.layer?.id)) {
            selectBus(feature.properties.tripId, feature.properties.number);
            if (!isDesktop) {
                // The popup says the same as the notice and needs its room between the search bar and the sheet.
                dismissSimNotice();
                event.target.easeTo({ center: event.lngLat, offset: [0, BUS_POPUP_OFFSET_Y], padding: useStore.getState().mapInsets });
            }
            return;
        }
        selectBus(null);
        if (feature?.layer?.id === STOPS_LAYER_ID) {
            const locationId = feature.properties.locationId;
            if (isDesktop && !onStopClick) openStopPopup(locationId);
            else (onStopClick ?? fetchStopDepartures)(locationId);
        } else if (feature?.layer?.id === HIT_LAYER_ID) {
            onLineClick?.(feature.properties.number);
        } else if (isDesktop) {
            closeStopPopup();
        }
    }, [demoPicking, setDemoLocation, isDesktop, onStopClick, onLineClick, fetchStopDepartures, openStopPopup, closeStopPopup, selectBus, dismissSimNotice]);

    const handleMouseMove = useCallback((event) => {
        const feature = event.features?.[0];
        const layerId = feature?.layer?.id;
        const lineNumber = LINE_HOVER_LAYERS.includes(layerId) ? feature.properties.number : null;
        setCursor(layerId ? 'pointer' : '');
        setHoverStopId(layerId === STOPS_LAYER_ID ? feature.properties.locationId : null);
        setHoverLine(
            isDesktop && lineNumber
                ? { number: lineNumber, lng: event.lngLat.lng, lat: event.lngLat.lat }
                : null,
        );
        if (mode === 'network' || mode === 'nearby') {
            setMapView({ highlightLine: lineNumber });
        }
    }, [mode, setMapView, isDesktop]);

    const handleMouseLeave = useCallback(() => {
        setCursor('');
        setHoverStopId(null);
        setHoverLine(null);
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
                maxBounds={demoPicking ? CITY_BOUNDS : TILES_BOUNDS}
                minZoom={MIN_ZOOM}
                maxZoom={19}
                maxPitch={70}
                style={{ width: '100%', height: '100%' }}
                attributionControl={false}
                interactiveLayerIds={INTERACTIVE_LAYERS}
                cursor={demoPicking ? 'crosshair' : cursor}
                onMouseMove={handleMouseMove}
                onMouseLeave={handleMouseLeave}
                onClick={handleClick}
                onLoad={handleLoad}
            >
                <AttributionControl compact position="top-right" />
                <ScaleControl unit="metric" position="bottom-right" />
                <MapCameraControls />
                <MapFit stops={stops} />

                <MapNetworkLayers network={network} stopsOnLine={lineStops} />
                <MapJourneyLayer />
                {showBuses && <MapBusLayer city3d={city3d} />}
                {!stopLabelsHidden && <MapLabels hubs={hubs} terminals={lineStops.terminals} />}
                <MapHoverTips
                    stop={stopsById.get(hoverStopId ?? storeHoverStop) ?? null}
                    line={hoverLine}
                    colors={network.colors}
                />
                {isDesktop && <MapStopPopup />}

                <MapUserLayer stopsById={stopsById} />
            </MapGL>

        </div>
    );
};

export default Map;
