import { useEffect } from 'react';
import { useMap } from 'react-map-gl/maplibre';

const RESTORE_WAIT_MS = 3000;

// Phones drop the graphics context of background tabs. MapLibre recovers when the browser restores it, but some never do.
const MapContextGuard = ({ onLost }) => {
    const { current: mapRef } = useMap();

    useEffect(() => {
        const map = mapRef?.getMap();
        if (!map) return undefined;
        let lost = false;
        let timer = null;

        const arm = () => {
            clearTimeout(timer);
            if (lost && document.visibilityState === 'visible') timer = setTimeout(onLost, RESTORE_WAIT_MS);
        };
        const handleLost = () => {
            lost = true;
            arm();
        };
        const handleRestored = () => {
            lost = false;
            clearTimeout(timer);
        };

        map.on('webglcontextlost', handleLost);
        map.on('webglcontextrestored', handleRestored);
        document.addEventListener('visibilitychange', arm);
        return () => {
            clearTimeout(timer);
            map.off('webglcontextlost', handleLost);
            map.off('webglcontextrestored', handleRestored);
            document.removeEventListener('visibilitychange', arm);
        };
    }, [mapRef, onLost]);

    return null;
};

export default MapContextGuard;
