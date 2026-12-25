import { useMemo } from 'react';
import { Layer, Source } from 'react-map-gl/maplibre';

import { MAP_COLORS } from './mapStyles';
import { useTheme } from '../../../context/ThemeContext.jsx';
import useStore from '../../../store/client/useStore';

export const STOPS_LAYER_ID = 'stops';
export const HIT_LAYER_ID = 'network-hit';

const MUTED_OPACITY = 0.12;

const NUMBER = ['get', 'number'];
const DIRECTION = ['coalesce', ['get', 'direction'], ''];
const ROUND = { 'line-join': 'round', 'line-cap': 'round' };

// Full size from z12 up; smaller below it so the city does not collapse into a blob when zoomed out.
const byZoom = (size) => ['interpolate', ['linear'], ['zoom'], 10, ['*', 0.45, size], 12, size];

const MapNetworkLayers = ({ network, stopsOnLine }) => {
    const { theme } = useTheme();
    const colors = MAP_COLORS[theme === 'dark' ? 'dark' : 'light'];
    const mode = useStore((state) => state.mapView.mode);
    const highlightLine = useStore((state) => state.mapView.highlightLine ?? state.selectedBusLine);
    const linesMuted = useStore((state) => state.linesMuted);
    const selectedLine = useStore((state) => state.mapView.selectedLine);
    const selectedDirection = useStore((state) => state.mapView.selectedDirection);
    const mapViewStop = useStore((state) => state.mapView.selectedStop);
    const hoverStop = useStore((state) => state.mapView.hoverStop);
    const selectedStopId = useStore((state) => state.selectedStopId);

    const sel = mode === 'line' ? selectedLine : null;
    const journey = mode === 'journey';
    const hl = !sel && !journey ? highlightLine : null;
    const otherDirection = selectedDirection === 'B' ? 'A' : 'B';
    const focusedStop = hoverStop ?? mapViewStop ?? selectedStopId ?? -1;

    const layers = useMemo(() => {
        const isSel = ['==', NUMBER, sel ?? ''];
        const isHl = ['==', NUMBER, hl ?? ''];

        const solidFilter = sel
            ? ['any',
                ['all', ['!', isSel], ['!=', DIRECTION, 'B']],
                ['all', isSel, ['!=', DIRECTION, otherDirection]]]
            : ['!=', DIRECTION, 'B'];

        let width = 4.5;
        let colorOpacity = 1;
        let casingOpacity = 0.9;
        if (journey) {
            width = 3;
            colorOpacity = 0.22;
            casingOpacity = 0;
        } else if (sel) {
            width = ['case', isSel, 6, 3];
            colorOpacity = ['case', isSel, 1, linesMuted ? MUTED_OPACITY : 0.22];
            casingOpacity = ['case', isSel, 0.9, 0];
        } else if (hl) {
            colorOpacity = ['case', isHl, 1, MUTED_OPACITY];
            casingOpacity = ['case', isHl, 0.9, 0];
        } else if (linesMuted) {
            colorOpacity = MUTED_OPACITY;
            casingOpacity = 0;
        }
        const casingWidth = Array.isArray(width) ? ['case', isSel, 9.5, 6.5] : width + 3.5;

        const isStopFocused = ['==', ['get', 'locationId'], focusedStop];
        const onLine = ['in', ['get', 'locationId'], ['literal', stopsOnLine.ids]];
        const dim = journey ? 0.35 : null;

        return {
            casing: {
                id: 'network-casing',
                type: 'line',
                filter: solidFilter,
                layout: ROUND,
                paint: { 'line-color': colors.casing, 'line-width': byZoom(casingWidth), 'line-opacity': casingOpacity },
            },
            color: {
                id: 'network-color',
                type: 'line',
                filter: solidFilter,
                layout: ROUND,
                paint: { 'line-color': ['get', 'color'], 'line-width': byZoom(width), 'line-opacity': colorOpacity },
            },
            dashed: {
                id: 'network-dashed',
                type: 'line',
                filter: ['all', isSel, ['==', DIRECTION, otherDirection]],
                layout: ROUND,
                paint: { 'line-color': ['get', 'color'], 'line-width': byZoom(6), 'line-dasharray': [1, 7], 'line-opacity': 1 },
            },
            highlight: {
                id: 'network-highlight',
                type: 'line',
                filter: ['all', isHl, ['!=', DIRECTION, 'B']],
                layout: ROUND,
                paint: { 'line-color': ['get', 'color'], 'line-width': byZoom(4.5), 'line-opacity': 1 },
            },
            hit: {
                id: HIT_LAYER_ID,
                type: 'line',
                filter: solidFilter,
                layout: ROUND,
                paint: { 'line-color': '#000000', 'line-width': 16, 'line-opacity': 0.01 },
            },
            stops: {
                id: STOPS_LAYER_ID,
                type: 'circle',
                paint: {
                    'circle-radius': byZoom(['case', isStopFocused, 9, sel ? ['case', onLine, 6, ['boolean', ['get', 'hub'], false], 6.5, 3.6] : ['case', ['boolean', ['get', 'hub'], false], 6.5, 3.6]]),
                    'circle-color': ['case', isStopFocused, colors.accent, colors.surface],
                    'circle-stroke-color': ['case', isStopFocused, colors.surface, sel && stopsOnLine.color ? ['case', onLine, stopsOnLine.color, colors.ink] : colors.ink],
                    'circle-stroke-width': byZoom(['case', isStopFocused, 3, sel ? ['case', onLine, 3, ['boolean', ['get', 'hub'], false], 2.6, 1.6] : ['case', ['boolean', ['get', 'hub'], false], 2.6, 1.6]]),
                    'circle-opacity': sel ? ['case', isStopFocused, 1, onLine, 1, 0.35] : dim ?? 1,
                    'circle-stroke-opacity': sel ? ['case', isStopFocused, 1, onLine, 1, 0.35] : dim ?? 1,
                },
            },
        };
    }, [sel, hl, journey, otherDirection, focusedStop, stopsOnLine, colors, linesMuted]);

    return (
        <>
            <Source id="network" type="geojson" data={network.routes}>
                <Layer {...layers.casing} />
                <Layer {...layers.color} />
                {sel && <Layer {...layers.dashed} />}
                {hl && <Layer {...layers.highlight} />}
                <Layer {...layers.hit} />
            </Source>
            <Source id="stops" type="geojson" data={network.stopsGeoJson}>
                <Layer {...layers.stops} />
            </Source>
        </>
    );
};

export default MapNetworkLayers;
