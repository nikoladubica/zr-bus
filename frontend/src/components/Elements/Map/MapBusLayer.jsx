import { useEffect, useRef } from 'react';
import { Layer, Source, useMap } from 'react-map-gl/maplibre';

import MapBusPopup from './MapBusPopup';
import { STOPS_LAYER_ID } from './MapNetworkLayers';
import { BUS_LENGTH_M, busFeatures, busScale, metersPerPixel } from '../../../utils/simulation/busShape';
import { simClock } from '../../../utils/simulation/clock';
import useBusSimulation from '../../../hooks/useBusSimulation';
import useStore from '../../../store/client/useStore';

export const BUS_LAYER_ID = 'sim-buses';
export const BUS_HIT_LAYER_ID = 'sim-buses-hit';

const SOURCE_ID = 'sim-buses';
const FRAME_MS = 1000 / 30;
const MAX_FRAME_MS = 1000;
const FAST_BUS_M_PER_S = 14;
const MAX_STEP_PX = 0.4;
const JUMP_S = 5;
const MAX_HEADING_WINDOW_M = 40;
const EMPTY = { type: 'FeatureCollection', features: [] };

const busLayer = {
    id: BUS_LAYER_ID,
    type: 'fill-extrusion',
    filter: ['==', ['geometry-type'], 'Polygon'],
    paint: {
        'fill-extrusion-color': ['get', 'color'],
        'fill-extrusion-base': ['get', 'base'],
        'fill-extrusion-height': ['get', 'height'],
    },
};

const hitLayer = {
    id: BUS_HIT_LAYER_ID,
    type: 'circle',
    filter: ['==', ['geometry-type'], 'Point'],
    paint: { 'circle-radius': 14, 'circle-color': '#000000', 'circle-opacity': 0.01 },
};

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// In real time a bus crosses a fraction of a pixel per frame, so redrawing 30 times a second only drains the battery.
const realTimeFrameMs = (zoom) =>
    Math.min(MAX_FRAME_MS, Math.max(FRAME_MS, ((MAX_STEP_PX * metersPerPixel(zoom)) / FAST_BUS_M_PER_S) * 1000));

/** Buses at their timetable positions: in real time, or at the time and speed set in the 3D city bar. */
const MapBusLayer = ({ city3d }) => {
    const { current: mapRef } = useMap();
    const { simulation } = useBusSimulation();
    const popupRef = useRef(null);
    const city3dRef = useRef(city3d);

    // Leaving the 3D city puts the buses back on the real time of day.
    useEffect(() => {
        city3dRef.current = city3d;
        if (!city3d) return undefined;
        if (prefersReducedMotion()) simClock.setPlaying(false);
        return () => {
            city3dRef.current = false;
            simClock.goToNow();
        };
    }, [city3d]);

    useEffect(() => {
        const map = mapRef?.getMap();
        if (!map || !simulation) return undefined;

        let frame = 0;
        let lastDraw = 0;
        let drawnTime = null;
        let drawnZoom = null;

        const draw = (now) => {
            frame = requestAnimationFrame(draw);
            if (now - lastDraw < FRAME_MS - 2) return;
            const zoom = map.getZoom();
            const inCity3d = city3dRef.current;
            const time = simClock.time();
            const jumped = Math.abs(time - drawnTime) > JUMP_S;
            if (!inCity3d && drawnTime !== null && !jumped && zoom === drawnZoom && now - lastDraw < realTimeFrameMs(zoom)) return;
            if (time === drawnTime && zoom === drawnZoom) return;
            const source = map.getSource(SOURCE_ID);
            if (!source) return;

            const scale = busScale(zoom);
            const headingWindow = Math.min(MAX_HEADING_WINDOW_M, (BUS_LENGTH_M / 2) * scale);
            const buses = simulation.busesAt(time, headingWindow);
            source.setData({ type: 'FeatureCollection', features: buses.flatMap((bus) => busFeatures(bus, scale)) });
            lastDraw = now;
            drawnTime = time;
            drawnZoom = zoom;

            const { selectedBusId, selectBus } = useStore.getState();
            if (selectedBusId == null) return;
            const selected = buses.find((bus) => bus.tripId === selectedBusId);
            if (selected) popupRef.current?.setLngLat([selected.lng, selected.lat]);
            else selectBus(null);
        };

        // A theme switch replaces the style and empties the source; layers added later (line
        // highlight, dashed direction) would otherwise be painted over the buses.
        const onStyleData = () => {
            drawnTime = null;
            if (map.getLayer(BUS_LAYER_ID) && map.getLayersOrder().at(-1) !== BUS_LAYER_ID) map.moveLayer(BUS_LAYER_ID);
        };

        const onVisibility = () => {
            cancelAnimationFrame(frame);
            simClock.setSuspended(document.hidden);
            if (document.hidden) return;
            // The clock stands still while a computer sleeps.
            if (!city3dRef.current) simClock.goToNow();
            frame = requestAnimationFrame(draw);
        };

        simClock.start({ paused: city3dRef.current && prefersReducedMotion() });
        onStyleData();
        onVisibility();
        map.on('styledata', onStyleData);
        document.addEventListener('visibilitychange', onVisibility);
        return () => {
            cancelAnimationFrame(frame);
            simClock.setSuspended(true);
            map.off('styledata', onStyleData);
            document.removeEventListener('visibilitychange', onVisibility);
            useStore.getState().selectBus(null);
        };
    }, [mapRef, simulation]);

    return (
        <>
            <Source id={SOURCE_ID} type="geojson" data={EMPTY} tolerance={0}>
                <Layer {...hitLayer} beforeId={STOPS_LAYER_ID} />
                <Layer {...busLayer} />
            </Source>
            {simulation && <MapBusPopup simulation={simulation} popupRef={popupRef} />}
        </>
    );
};

export default MapBusLayer;
