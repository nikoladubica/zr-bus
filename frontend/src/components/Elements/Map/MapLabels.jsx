import { useEffect, useState } from 'react';
import { Marker, useMap } from 'react-map-gl/maplibre';

import useLanguage from '../../../hooks/useLanguage';

const HUB_LABELS_MIN_ZOOM = 11.5;

const pill =
    'py-[3px] px-2 rounded-lg bg-surface/90 text-ink text-[12.5px] font-extrabold tracking-[-0.01em] whitespace-nowrap shadow-pop-sm';

const MapLabels = ({ hubs, terminals }) => {
    const { t, name } = useLanguage();
    const { current: mapRef } = useMap();
    const [showHubs, setShowHubs] = useState(true);

    useEffect(() => {
        const map = mapRef?.getMap();
        if (!map) return undefined;
        const onZoom = () => setShowHubs(map.getZoom() >= HUB_LABELS_MIN_ZOOM);
        onZoom();
        map.on('zoom', onZoom);
        return () => map.off('zoom', onZoom);
    }, [mapRef]);

    return (
        <>
            {showHubs && hubs.map((stop) => (
                <Marker
                    key={`hub-${stop.id}`}
                    longitude={Number(stop.location.lng)}
                    latitude={Number(stop.location.lat)}
                    anchor="left"
                    offset={[10, 0]}
                    style={{ pointerEvents: 'none' }}
                >
                    <div className={pill}>
                        {name(stop.location)}
                        <small className="ml-1 font-semibold text-ink-3">{t('map.lineCount', { n: stop.numbers.length })}</small>
                    </div>
                </Marker>
            ))}

            {terminals.map((stop) => (
                <Marker
                    key={`terminus-${stop.id}`}
                    longitude={Number(stop.location.lng)}
                    latitude={Number(stop.location.lat)}
                    anchor="left"
                    offset={[10, 0]}
                    style={{ pointerEvents: 'none' }}
                >
                    <div className={pill}>{name(stop.location)}</div>
                </Marker>
            ))}
        </>
    );
};

export default MapLabels;
