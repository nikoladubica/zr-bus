import { useMemo } from 'react';
import { Layer, Marker, Source } from 'react-map-gl/maplibre';

import { MAP_COLORS } from './mapStyles';
import { Icon } from '../../UI';
import { useTheme } from '../../../context/ThemeContext.jsx';
import useLanguage from '../../../hooks/useLanguage';
import useStore from '../../../store/client/useStore';

const MapUserLayer = ({ stopsById }) => {
    const { theme } = useTheme();
    const { t, name } = useLanguage();
    const colors = MAP_COLORS[theme === 'dark' ? 'dark' : 'light'];
    const currentLocation = useStore((state) => state.currentLocation);
    const isDemo = useStore((state) => state.demoLocation !== null);
    const walkTo = useStore((state) => state.mapView.walkTo);
    const mode = useStore((state) => state.mapView.mode);
    const walkGraph = useStore((state) => state.walkGraph);

    const hasUser = currentLocation?.lat != null && currentLocation?.lng != null;
    const target = useMemo(() => {
        if (!walkTo) return null;
        const stop = walkTo.locationId != null ? stopsById.get(walkTo.locationId) : null;
        const lat = Number(walkTo.lat ?? stop?.location?.lat);
        const lng = Number(walkTo.lng ?? stop?.location?.lng);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
        return { lat, lng, label: walkTo.label ?? (stop ? name(stop.location) : null), minutes: walkTo.minutes };
    }, [walkTo, stopsById, name]);

    // Along streets when the walking graph is loaded and both ends are on it; a straight line otherwise.
    const walkLine = useMemo(() => {
        if (!hasUser || !target) return null;
        const me = { lat: Number(currentLocation.lat), lng: Number(currentLocation.lng) };
        const coordinates = walkGraph?.path(me, target) ?? [[me.lng, me.lat], [target.lng, target.lat]];
        return { type: 'Feature', geometry: { type: 'LineString', coordinates }, properties: {} };
    }, [hasUser, target, currentLocation, walkGraph]);

    return (
        <>
            {walkLine && mode !== 'journey' && (
                <Source id="walk-line" type="geojson" data={walkLine}>
                    <Layer
                        id="walk-line"
                        type="line"
                        layout={{ 'line-cap': 'round', 'line-join': 'round' }}
                        paint={{ 'line-color': colors.accent, 'line-width': 3, 'line-dasharray': [0.1, 2.2] }}
                    />
                </Source>
            )}

            {target && mode !== 'journey' && (
                <Marker longitude={target.lng} latitude={target.lat} anchor="bottom" offset={[0, -16]} style={{ pointerEvents: 'none', zIndex: 4 }}>
                    <div className="relative px-2.5 py-1.25 rounded-[10px] bg-ink text-surface text-[13px] font-bold whitespace-nowrap shadow-pop-sm">
                        {target.label}
                        {target.minutes != null && (
                            <small className="ml-1.5 inline-flex items-center gap-0.5 font-semibold opacity-70">
                                <Icon name="walk" size={12} />
                                {t('time.min', { n: target.minutes })}
                            </small>
                        )}
                        <span className="absolute left-1/2 -bottom-[5px] w-2.5 h-2.5 -translate-x-1/2 rotate-45 rounded-[2px] bg-ink" />
                    </div>
                </Marker>
            )}

            {hasUser && (
                <Marker longitude={Number(currentLocation.lng)} latitude={Number(currentLocation.lat)} style={{ pointerEvents: 'none', zIndex: 5 }}>
                    <div className="relative w-6 h-6 flex items-center justify-center">
                        <div className={`map-pulse absolute inset-0 rounded-full ${isDemo ? 'bg-notice' : 'bg-accent'}`} />
                        <div
                            className={`relative w-[15px] h-[15px] rounded-full border-[3px] ${
                                isDemo ? 'bg-notice border-notice-ink' : 'bg-accent border-white'
                            }`}
                        />
                    </div>
                </Marker>
            )}
        </>
    );
};

export default MapUserLayer;
