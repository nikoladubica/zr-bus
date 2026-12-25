import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import MapGL, { AttributionControl, ScaleControl } from 'react-map-gl/maplibre';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useLocation } from 'react-router';

import MapBusLayer, { BUS_HIT_LAYER_ID, BUS_LAYER_ID } from './MapBusLayer';
import MapCameraControls from './MapCameraControls';
import MapContextGuard from './MapContextGuard';
import MapFailed from './MapFailed';
import MapFit from './MapFit';
import MapHoverTips from './MapHoverTips';
import MapJourneyLayer from './MapJourneyLayer';
import MapLabels from './MapLabels';
import MapNetworkLayers, { HIT_LAYER_ID, STOPS_LAYER_ID } from './MapNetworkLayers';
import MapStopPopup from './MapStopPopup';
import MapUserLayer from './MapUserLayer';
import {
    BASEMAP_SOURCE_ID,
    getHomeStyle,
    maplibregl,
    MIN_ZOOM,
    ORBIT_PITCH_SPEED,
    ORBIT_ROTATE_SPEED,
    reloadBasemap,
    TILES_BOUNDS,
} from './mapStyles';
import { CITY_BOUNDS } from '../../../utils/cityArea';
import { buildSampleJourney } from '../../../utils/sampleJourney';
import { position } from '../../../utils/enums';
import useMapNetwork from '../../../hooks/useMapNetwork';
import useMediaQuery from '../../../hooks/useMediaQuery';
import useRetry from '../../../hooks/useRetry';
import useStore from '../../../store/client/useStore';
import useLanguage from '../../../hooks/useLanguage';
import { useTheme } from '../../../context/ThemeContext.jsx';

const INTERACTIVE_LAYERS = [BUS_LAYER_ID, BUS_HIT_LAYER_ID, STOPS_LAYER_ID, HIT_LAYER_ID];
const BUS_LAYERS = [BUS_LAYER_ID, BUS_HIT_LAYER_ID];
const BUS_POPUP_OFFSET_Y = 60;
const LINE_HOVER_LAYERS = [...BUS_LAYERS, HIT_LAYER_ID];

const MAX_REBUILDS = 3;
const BASEMAP_CHECK_MS = 500;
const BASEMAP_CHECKS = 40;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const Map = ({ onStopClick, onLineClick }) => {
    const { t } = useLanguage();
    const { theme } = useTheme();
    const data = useStore((state) => state.data);
    const mapCenter = useStore((state) => state.mapCenter);
    const mapZoom = useStore((state) => state.mapZoom);
    const fetchLines = useStore((state) => state.fetchLines);
    const getCurrentLocation = useStore((state) => state.getCurrentLocation);
    const fetchStopDepartures = useStore((state) => state.fetchStopDepartures);
    const linesFailed = useStore((state) => state.error);
    const stopsFailed = useStore((state) => state.stopsError);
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

    const [mapKey, setMapKey] = useState(0);
    const [graphicsFailed, setGraphicsFailed] = useState(false);
    const basemapFailed = useStore((state) => state.basemapFailed);
    const setBasemapFailed = useStore((state) => state.setBasemapFailed);
    const rebuildsRef = useRef(0);
    const rebuildTimerRef = useRef(null);
    const basemapErrorRef = useRef(false);

    useEffect(() => () => clearTimeout(rebuildTimerRef.current), []);

    const rebuildMap = useCallback(() => {
        if (rebuildsRef.current >= MAX_REBUILDS) {
            setGraphicsFailed(true);
            return;
        }
        rebuildsRef.current += 1;
        clearTimeout(rebuildTimerRef.current);
        rebuildTimerRef.current = setTimeout(() => setMapKey((key) => key + 1), 500 * rebuildsRef.current);
    }, []);

    const handleLoad = useCallback(
        (event) => {
            rebuildsRef.current = 0;
            event.target.getCanvas().setAttribute('aria-label', t('map.canvasLabel'));
        },
        [t],
    );

    const handleError = useCallback((event) => {
        if (!event.target) {
            rebuildMap();
        } else if (event.sourceId === BASEMAP_SOURCE_ID) {
            basemapErrorRef.current = true;
            setBasemapFailed(true);
        }
        console.error(event.error);
    }, [rebuildMap, setBasemapFailed]);

    const retryBasemap = useCallback(async () => {
        const map = mapRef.current?.getMap();
        if (!map?.style) return;
        basemapErrorRef.current = false;
        reloadBasemap(map);
        for (let i = 0; i < BASEMAP_CHECKS; i += 1) {
            await wait(BASEMAP_CHECK_MS);
            if (basemapErrorRef.current || mapRef.current?.getMap() !== map || !map.style) return;
            if (map.isSourceLoaded(BASEMAP_SOURCE_ID)) {
                setBasemapFailed(false);
                return;
            }
        }
    }, [setBasemapFailed]);

    const retryFailed = useCallback(
        () => Promise.all([
            linesFailed && fetchLines(),
            stopsFailed && fetchAllLinesLocations(),
            basemapFailed && retryBasemap(),
        ]),
        [linesFailed, stopsFailed, basemapFailed, fetchLines, fetchAllLinesLocations, retryBasemap],
    );
    const { tries, retryNow } = useRetry(linesFailed || stopsFailed || basemapFailed, retryFailed);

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

    if (graphicsFailed) return <MapFailed />;

    return (
        <div className="home-map relative w-full h-full">
            <MapGL
                key={mapKey}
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
                onError={handleError}
            >
                <AttributionControl compact position="top-right" />
                <ScaleControl unit="metric" position="bottom-right" />
                <MapCameraControls />
                <MapContextGuard onLost={rebuildMap} />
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

            {tries > 0 && (
                <div
                    role="status"
                    className="absolute z-[5] left-3.5 top-[calc(env(safe-area-inset-top,0px)+7.25rem)] max-w-[calc(100%-5.5rem)] lg:left-[calc(50%+218px)] lg:top-[84px] lg:-translate-x-1/2 lg:max-w-[360px] flex items-center gap-2 rounded-control bg-warn-soft pl-3 text-left text-warn shadow-pop-sm"
                >
                    <span className="flex-1 py-2 text-[13px] font-bold">{t('map.retrying')}</span>
                    <button
                        type="button"
                        onClick={retryNow}
                        className="flex-none min-h-11 px-3 border-0 bg-transparent text-[13px] font-extrabold text-warn underline cursor-pointer"
                    >
                        {t('map.retryNow')}
                    </button>
                </div>
            )}

        </div>
    );
};

export default Map;
