import { useMemo } from 'react';
import { MapContainer, TileLayer, CircleMarker, Polyline } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

import { useTheme } from '../../../context/ThemeContext.jsx';
import { useRetro } from '../../../context/RetroContext.jsx';
import FitBoundsView from './FitBoundsView';

const CorridorMap = ({ lines, stopsByLine, activeLineId }) => {
    const { theme } = useTheme();
    const { retro } = useRetro();
    const activeLine = lines.find((l) => l.id === activeLineId) ?? lines[0];
    const activeStops = activeLine ? (stopsByLine[activeLine.id] ?? []) : [];

    const bounds = useMemo(() => {
        const coords = activeStops
            .map((e) => e?.locations?.lat && e?.locations?.lng ? [e.locations.lat, e.locations.lng] : null)
            .filter(Boolean);
        return coords.length >= 2 ? coords : null;
    }, [activeStops]);

    const tileUrl = retro
        ? 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
        : (theme === 'dark'
            ? 'https://tiles.stadiamaps.com/tiles/alidade_smooth_dark/{z}/{x}/{y}{r}.png'
            : 'https://cartodb-basemaps-{s}.global.ssl.fastly.net/light_all/{z}/{x}/{y}.png');

    return (
        <MapContainer
            className="w-full h-full"
            center={[45.38, 20.39]}
            zoom={9}
            scrollWheelZoom={true}
            zoomControl={false}
        >
            {bounds && <FitBoundsView bounds={bounds} />}
            <TileLayer
                key={retro ? 'retro' : theme}
                url={tileUrl}
                subdomains={!retro && theme === 'light' ? ['a', 'b', 'c'] : []}
            />
            {activeStops.map((entry) => {
                const loc = entry?.locations;
                if (!loc?.lat || !loc?.lng) return null;
                return (
                    <CircleMarker
                        key={entry.id}
                        center={[loc.lat, loc.lng]}
                        radius={6}
                        pathOptions={{
                            color: activeLine?.hex_color ?? '#404040',
                            weight: 1,
                            fillColor: '#ffffff',
                            fillOpacity: 1,
                        }}
                    />
                );
            })}
            {activeLine?.route?.coordinates && (
                <Polyline
                    positions={activeLine.route.coordinates.map(([lng, lat]) => [lat, lng])}
                    pathOptions={{ color: activeLine.hex_color ?? '#404040' }}
                />
            )}
        </MapContainer>
    );
};

export default CorridorMap;
