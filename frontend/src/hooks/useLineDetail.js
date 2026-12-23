import { useMemo } from 'react';

import useStore from '../store/client/useStore';
import useTransit from './useTransit';
import { isLoopRoute } from '../utils/lineDirections';

const directionRank = (direction) => (direction === 'A' ? 0 : direction === 'B' ? 1 : 2);

const useLineDetail = (number, day) => {
    const allLinesLocations = useStore((state) => state.allLinesLocations);
    const { timetable, stopsById, directions } = useTransit(day);

    return useMemo(() => {
        const byLine = new Map();
        let color = null;
        allLinesLocations.forEach((entry) => {
            const line = entry?.lines;
            if (line?.id == null || String(line.number).toLowerCase() !== String(number).toLowerCase()) return;
            color = line.hex_color;
            if (!byLine.has(line.id)) byLine.set(line.id, { id: line.id, direction: line.direction ?? null, number: String(line.number), entries: [] });
            byLine.get(line.id).entries.push(entry);
        });
        if (!byLine.size) return null;

        const variants = [...byLine.values()]
            .sort((a, b) => directionRank(a.direction) - directionRank(b.direction) || a.id - b.id)
            .map((variant) => {
                const ordered = [...variant.entries].sort((a, b) => a.stop_number - b.stop_number);
                const ids = ordered.map((entry) => entry?.locations?.id);
                const fromId = ids[0] ?? null;
                const destId = directions && fromId != null
                    ? directions.destinationOf(variant.id, fromId, 0)
                    : (ids[ids.length - 1] ?? null);
                return {
                    id: variant.id,
                    direction: variant.direction,
                    ids,
                    fromId,
                    destId,
                    loop: byLine.size === 1 && isLoopRoute(ids, stopsById),
                    series: timetable?.lines?.[variant.id] ?? null,
                };
            });

        return { number: variants.length ? byLine.get(variants[0].id).number : String(number), color, variants };
    }, [allLinesLocations, number, timetable, stopsById, directions]);
};

export default useLineDetail;
