import { useMemo } from 'react';

import useStore from '../store/client/useStore';
import useTimetable from './useTimetable';
import { createSimulation } from '../utils/simulation';

let cache = { inputs: [], simulation: null };

// The map layer and the control bar share one simulation instance.
const simulationFor = (timetable, data, allLinesLocations) => {
    const inputs = [timetable, data, allLinesLocations];
    if (inputs.every((input, i) => cache.inputs[i] === input)) return cache.simulation;

    const lines = new Map();
    data.flat().forEach((item) => {
        if (item?.line_id == null) return;
        lines.set(item.line_id, { number: String(item.number), color: item.hex_color, coordinates: item.route?.coordinates });
    });
    const stopsById = new Map();
    allLinesLocations.forEach((entry) => {
        const { id, lng, lat } = entry?.locations ?? {};
        if (id != null) stopsById.set(id, { lng, lat });
        const line = entry?.lines;
        if (line?.id != null && !lines.has(line.id)) lines.set(line.id, { number: String(line.number), color: line.hex_color });
    });

    const simulation = createSimulation({ timetable, lines, stopsById });
    if (import.meta.env.DEV) console.table(simulation.summary);
    cache = { inputs, simulation };
    return simulation;
};

const useBusSimulation = () => {
    const { timetable, status, retry } = useTimetable('workday');
    const data = useStore((state) => state.data);
    const allLinesLocations = useStore((state) => state.allLinesLocations);

    const simulation = useMemo(
        () => (timetable && data.length && allLinesLocations.length ? simulationFor(timetable, data, allLinesLocations) : null),
        [timetable, data, allLinesLocations],
    );

    return { simulation, status, retry };
};

export default useBusSimulation;
