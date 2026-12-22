import { useMemo } from 'react';

import useStore from '../store/client/useStore';
import useTransit from './useTransit';
import { isLoopRoute } from '../utils/lineDirections';

const byNumber = (a, b) => parseInt(a.number, 10) - parseInt(b.number, 10) || a.number.localeCompare(b.number);

const headwayOf = (entries) => {
    let best = null;
    entries.forEach(([, times]) => {
        if (times.length >= 2 && (best === null || times.length > best.length)) best = times;
    });
    if (!best) return null;
    return Math.round((best[best.length - 1] - best[0]) / (best.length - 1));
};

const useLineSummaries = () => {
    const allLinesLocations = useStore((state) => state.allLinesLocations);
    const { timetable, stopsById, directions } = useTransit('workday');

    return useMemo(() => {
        const byLine = new Map();
        allLinesLocations.forEach((entry) => {
            const line = entry?.lines;
            if (line?.id == null || line.number == null) return;
            const number = String(line.number);
            if (!byLine.has(number)) byLine.set(number, { number, color: line.hex_color, lines: new Map() });
            const group = byLine.get(number);
            if (!group.lines.has(line.id)) group.lines.set(line.id, { id: line.id, direction: line.direction ?? null, stops: [] });
            group.lines.get(line.id).stops.push(entry);
        });

        return [...byLine.values()]
            .map((group) => {
                const variants = [...group.lines.values()].sort((a, b) => String(a.direction).localeCompare(String(b.direction)));
                const primary = variants[0];
                const ordered = [...primary.stops].sort((a, b) => a.stop_number - b.stop_number);
                const fromId = ordered[0]?.locations?.id ?? null;
                const timetableEntries = timetable?.lines?.[primary.id];
                const toId = directions && fromId != null
                    ? directions.destinationOf(primary.id, fromId, 0)
                    : (ordered[ordered.length - 1]?.locations?.id ?? null);
                const stopIds = new Set(variants.flatMap((variant) => variant.stops.map((entry) => entry?.locations?.id)));
                return {
                    number: group.number,
                    color: group.color,
                    lineId: primary.id,
                    from: stopsById.get(fromId)?.location ?? null,
                    to: stopsById.get(toId)?.location ?? null,
                    stopCount: stopIds.size,
                    twoWay: variants.length > 1,
                    loop: variants.length === 1 && isLoopRoute(ordered.map((entry) => entry?.locations?.id), stopsById),
                    headway: timetableEntries ? headwayOf(timetableEntries) : null,
                };
            })
            .sort(byNumber);
    }, [allLinesLocations, timetable, stopsById, directions]);
};

export default useLineSummaries;
