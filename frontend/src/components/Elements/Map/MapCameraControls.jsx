import { useEffect, useRef } from 'react';
import { useMap } from 'react-map-gl/maplibre';

import useStore from '../../../store/client/useStore';
import { useRetro } from '../../../context/RetroContext.jsx';
import { useScript } from '../../../context/ScriptContext.jsx';

const PITCH_3D = 55;
const MIN_3D_PITCH = 5;
// Same speeds as MapLibre's native Ctrl+drag rotate/pitch, so Cmd+drag feels identical.
const ROTATE_SPEED = 0.8;
const PITCH_SPEED = -0.5;

const MapCameraControls = () => {
    const { current: mapRef } = useMap();
    const { retro } = useRetro();
    const { script } = useScript();
    const is3d = useStore((state) => state.mapIs3d);
    const setMapIs3d = useStore((state) => state.setMapIs3d);
    const needleRef = useRef(null);

    useEffect(() => {
        const map = mapRef?.getMap();
        if (!map) return;

        // Rotation fires every frame; update the needle directly instead of re-rendering.
        const onRotate = () => {
            if (needleRef.current) needleRef.current.style.transform = `rotate(${-map.getBearing()}deg)`;
        };
        const onPitchEnd = () => setMapIs3d(map.getPitch() >= MIN_3D_PITCH);

        onRotate();
        map.on('rotate', onRotate);
        map.on('pitchend', onPitchEnd);
        return () => {
            map.off('rotate', onRotate);
            map.off('pitchend', onPitchEnd);
        };
    }, [mapRef, setMapIs3d]);

    useEffect(() => {
        const map = mapRef?.getMap();
        if (!map) return;
        const pitched = map.getPitch() >= MIN_3D_PITCH;
        if (is3d && !pitched) map.easeTo({ pitch: PITCH_3D });
        if (!is3d && pitched) map.easeTo({ pitch: 0 });
    }, [mapRef, is3d]);

    // MapLibre orbits on Ctrl+drag natively; this adds the same gesture for Cmd+drag (macOS).
    useEffect(() => {
        const map = mapRef?.getMap();
        if (!map) return;
        const container = map.getContainer();
        let start = null;

        const onMove = (e) => {
            if (!start) return;
            map.jumpTo({
                bearing: start.bearing + (e.clientX - start.x) * ROTATE_SPEED,
                pitch: start.pitch + (e.clientY - start.y) * PITCH_SPEED,
            });
        };
        const onUp = () => {
            if (!start) return;
            start = null;
            map.dragPan.enable();
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onUp);
        };
        const onDown = (e) => {
            if (e.button !== 0 || !e.metaKey || e.ctrlKey) return;
            if (!map.getCanvasContainer().contains(e.target)) return;
            e.preventDefault();
            start = { x: e.clientX, y: e.clientY, bearing: map.getBearing(), pitch: map.getPitch() };
            // Capture phase runs before MapLibre's own listener, so the pan never starts.
            map.dragPan.disable();
            window.addEventListener('mousemove', onMove);
            window.addEventListener('mouseup', onUp);
        };

        container.addEventListener('mousedown', onDown, true);
        return () => {
            container.removeEventListener('mousedown', onDown, true);
            onUp();
        };
    }, [mapRef]);

    const label = script === 'cyrillic' ? 'Окрени мапу ка северу' : 'Okreni mapu ka severu';

    return (
        <button
            type="button"
            onClick={() => mapRef?.getMap().easeTo({ bearing: 0 })}
            title={label}
            aria-label={label}
            className={`absolute right-3 bottom-[calc(26vh+0.75rem)] md:bottom-14 z-[3] select-none ${
                retro
                    ? 'win-btn w-10 h-10 p-0 flex items-center justify-center'
                    : 'w-10 h-10 p-0 flex items-center justify-center rounded-full backdrop-blur-xl dark:bg-black/60 bg-white/90 border dark:border-white/15 border-black/10 shadow'
            }`}
        >
            <svg ref={needleRef} viewBox="0 0 24 24" width="28" height="28" className="shrink-0" aria-hidden="true">
                <path d="M12 2 L17.5 12 L6.5 12 Z" fill="#e53935" />
                <path d="M12 22 L17.5 12 L6.5 12 Z" className={retro ? 'fill-[#808080]' : 'dark:fill-white/80 fill-gray-500'} />
            </svg>
        </button>
    );
};

export default MapCameraControls;
