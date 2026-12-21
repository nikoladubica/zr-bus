import { useEffect, useMemo, useRef } from 'react';
import MapGL, { AttributionControl, Layer, Source } from 'react-map-gl/maplibre';
import 'maplibre-gl/dist/maplibre-gl.css';

import MapCameraControls from './MapCameraControls';
import { getCorridorStyle, maplibregl, ORBIT_PITCH_SPEED, ORBIT_ROTATE_SPEED } from './mapStyles';
import { useTheme } from '../../../context/ThemeContext.jsx';
import { useRetro } from '../../../context/RetroContext.jsx';

const CorridorMap = ({ lines, stopsByLine, activeLineId }) => {
    const { theme } = useTheme();
    const { retro } = useRetro();
    const mapRef = useRef(null);
    const activeLine = lines.find((l) => l.id === activeLineId) ?? lines[0];
    const lineColor = activeLine?.hex_color ?? '#404040';

    const activeStops = useMemo(
        () => (activeLine ? (stopsByLine[activeLine.id] ?? []) : []),
        [activeLine, stopsByLine],
    );

    const stopCoords = useMemo(() => activeStops
        .map((e) => (e?.locations?.lat && e?.locations?.lng
            ? [Number(e.locations.lng), Number(e.locations.lat)]
            : null))
        .filter(Boolean), [activeStops]);

    const bounds = useMemo(() => {
        if (stopCoords.length < 2) return null;
        const lngs = stopCoords.map(([lng]) => lng);
        const lats = stopCoords.map(([, lat]) => lat);
        return [[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]];
    }, [stopCoords]);

    useEffect(() => {
        if (bounds) mapRef.current?.fitBounds(bounds, { padding: 40 });
    }, [bounds]);

    const stopsGeoJson = useMemo(() => ({
        type: 'FeatureCollection',
        features: stopCoords.map((coordinates) => ({
            type: 'Feature',
            geometry: { type: 'Point', coordinates },
            properties: {},
        })),
    }), [stopCoords]);

    const routeGeoJson = useMemo(() => (
        activeLine?.route?.coordinates
            ? { type: 'Feature', geometry: activeLine.route, properties: {} }
            : null
    ), [activeLine]);

    return (
        <MapGL
            ref={mapRef}
            mapLib={maplibregl}
            rotateSpeed={ORBIT_ROTATE_SPEED}
            pitchSpeed={ORBIT_PITCH_SPEED}
            initialViewState={
                bounds
                    ? { bounds, fitBoundsOptions: { padding: 40 } }
                    : { longitude: 20.39, latitude: 45.38, zoom: 9 }
            }
            mapStyle={getCorridorStyle(theme, retro)}
            maxZoom={19}
            style={{ width: '100%', height: '100%' }}
            attributionControl={false}
        >
            <AttributionControl compact position="bottom-right" />
            <MapCameraControls />

            {routeGeoJson && (
                <Source id="corridor-route" type="geojson" data={routeGeoJson}>
                    <Layer
                        id="corridor-route"
                        type="line"
                        layout={{ 'line-join': 'round', 'line-cap': 'round' }}
                        paint={{ 'line-color': lineColor, 'line-width': 3 }}
                    />
                </Source>
            )}

            <Source id="corridor-stops" type="geojson" data={stopsGeoJson}>
                <Layer
                    id="corridor-stops"
                    type="circle"
                    paint={{
                        'circle-radius': 6,
                        'circle-color': '#ffffff',
                        'circle-stroke-color': lineColor,
                        'circle-stroke-width': 1,
                    }}
                />
            </Source>
        </MapGL>
    );
};

export default CorridorMap;
