import { useMemo } from 'react';
import { Layer, Marker, Source } from 'react-map-gl/maplibre';

import { MAP_COLORS } from './mapStyles';
import { LineBadge } from '../../UI';
import { slicePath } from '../../../utils/mapGeometry';
import { useTheme } from '../../../context/ThemeContext.jsx';
import useLanguage from '../../../hooks/useLanguage';
import useStore from '../../../store/client/useStore';

const ROUND = { 'line-join': 'round', 'line-cap': 'round' };

const lngLat = (point) => [Number(point.lng), Number(point.lat)];

const labelClass =
    'flex items-center gap-1.5 py-[3px] pr-2 pl-1 rounded-[9px] bg-surface text-ink text-xs font-bold whitespace-nowrap shadow-pop-sm';

const MapJourneyLayer = () => {
    const { theme } = useTheme();
    const { name } = useLanguage();
    const colors = MAP_COLORS[theme === 'dark' ? 'dark' : 'light'];
    const mode = useStore((state) => state.mapView.mode);
    const journey = useStore((state) => state.mapView.journey);

    const shapes = useMemo(() => {
        if (!journey?.legs) return null;
        const lines = [];
        const nodes = [];
        journey.legs.forEach((leg) => {
            if (leg.type === 'walk') {
                lines.push({
                    type: 'Feature',
                    geometry: { type: 'LineString', coordinates: [lngLat(leg.from), lngLat(leg.to)] },
                    properties: { kind: 'walk' },
                });
                return;
            }
            const path = slicePath(leg);
            if (path.length < 2) return;
            lines.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: path }, properties: { kind: 'bus', color: leg.color } });
            [path[0], path[path.length - 1]].forEach((coordinates) => {
                nodes.push({ type: 'Feature', geometry: { type: 'Point', coordinates }, properties: { color: leg.color } });
            });
        });
        return {
            lines: { type: 'FeatureCollection', features: lines },
            nodes: { type: 'FeatureCollection', features: nodes },
        };
    }, [journey]);

    if (mode !== 'journey' || !shapes) return null;

    const { origin, destination, legs } = journey;

    return (
        <>
            <Source id="journey-lines" type="geojson" data={shapes.lines}>
                <Layer
                    id="journey-walk"
                    type="line"
                    filter={['==', ['get', 'kind'], 'walk']}
                    layout={{ 'line-cap': 'round' }}
                    paint={{ 'line-color': colors.ink, 'line-width': 4, 'line-dasharray': [0.1, 2], 'line-opacity': 0.7 }}
                />
                <Layer
                    id="journey-casing"
                    type="line"
                    filter={['==', ['get', 'kind'], 'bus']}
                    layout={ROUND}
                    paint={{ 'line-color': colors.casing, 'line-width': 12 }}
                />
                <Layer
                    id="journey-bus"
                    type="line"
                    filter={['==', ['get', 'kind'], 'bus']}
                    layout={ROUND}
                    paint={{ 'line-color': ['get', 'color'], 'line-width': 7 }}
                />
            </Source>
            <Source id="journey-nodes" type="geojson" data={shapes.nodes}>
                <Layer
                    id="journey-nodes"
                    type="circle"
                    paint={{
                        'circle-radius': 6.5,
                        'circle-color': colors.surface,
                        'circle-stroke-color': ['get', 'color'],
                        'circle-stroke-width': 3.5,
                    }}
                />
            </Source>

            {origin && !origin.isUser && (
                <Marker longitude={Number(origin.lng)} latitude={Number(origin.lat)} style={{ pointerEvents: 'none' }}>
                    <div className="w-[15px] h-[15px] rounded-full bg-surface border-4 border-ink box-border" />
                </Marker>
            )}
            {origin?.isUser && (
                <Marker longitude={Number(origin.lng)} latitude={Number(origin.lat)} style={{ pointerEvents: 'none' }}>
                    <div className="w-[15px] h-[15px] rounded-full bg-accent border-[3px] border-white" />
                </Marker>
            )}
            {destination && (
                <Marker longitude={Number(destination.lng)} latitude={Number(destination.lat)} style={{ pointerEvents: 'none', zIndex: 3 }}>
                    <div className="w-3.5 h-3.5 rotate-45 rounded-[3px] bg-ink border-[3px] border-surface box-border" />
                </Marker>
            )}

            {legs.filter((leg) => leg.type === 'bus').map((leg, index) => (
                leg.boardLabel && (
                    <Marker
                        key={`board-${index}`}
                        longitude={Number(leg.boardLabel.lng)}
                        latitude={Number(leg.boardLabel.lat)}
                        anchor="left"
                        offset={[12, 0]}
                        style={{ pointerEvents: 'none', zIndex: 3 }}
                    >
                        <div className={labelClass}>
                            <LineBadge number={leg.number} color={leg.color} size="sm" />
                            {name(leg.boardLabel)}
                            {leg.boardTime && <span className="tnum font-semibold text-ink-3">{leg.boardTime}</span>}
                        </div>
                    </Marker>
                )
            ))}
            {destination && (destination.lat_name || destination.label) && (
                <Marker
                    longitude={Number(destination.lng)}
                    latitude={Number(destination.lat)}
                    anchor="left"
                    offset={[12, 0]}
                    style={{ pointerEvents: 'none', zIndex: 3 }}
                >
                    <div className={`${labelClass} pl-2`}>
                        {destination.label ?? name(destination)}
                        {destination.time && <span className="tnum font-semibold text-ink-3">{destination.time}</span>}
                    </div>
                </Marker>
            )}
        </>
    );
};

export default MapJourneyLayer;
