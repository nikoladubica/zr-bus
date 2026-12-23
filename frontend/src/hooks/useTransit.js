import { useCallback, useMemo } from 'react';

import useMapNetwork from './useMapNetwork';
import useTimetable from './useTimetable';
import { createLineDirections } from '../utils/lineDirections';
import useStore from '../store/client/useStore';

const useTransit = (day) => {
    const { timetable, status, retry } = useTimetable(day);
    const allLinesLocations = useStore((state) => state.allLinesLocations);
    const { stops, stopsById, stationIds, colors } = useMapNetwork();

    const lineInfo = useMemo(() => {
        const map = new Map();
        allLinesLocations.forEach((entry) => {
            const line = entry?.lines;
            if (line?.id != null && !map.has(line.id)) {
                map.set(line.id, { number: String(line.number), color: line.hex_color, direction: line.direction ?? null });
            }
        });
        return map;
    }, [allLinesLocations]);

    const directions = useMemo(
        () =>
            timetable
                ? createLineDirections({
                    lines: timetable.lines,
                    stopsById,
                    hubIds: new Set(stops.filter((stop) => stop.hub).map((stop) => stop.id)),
                })
                : null,
        [timetable, stops, stopsById],
    );

    const services = useMemo(() => {
        const byStop = new Map();
        if (!timetable) return byStop;
        Object.entries(timetable.lines).forEach(([rawLineId, entries]) => {
            const lineId = Number(rawLineId);
            const line = lineInfo.get(lineId);
            if (!line) return;
            entries.forEach(([locationId, times], index) => {
                if (!byStop.has(locationId)) byStop.set(locationId, []);
                byStop.get(locationId).push({ lineId, index, locationId, number: line.number, color: line.color, times });
            });
        });
        return byStop;
    }, [timetable, lineInfo]);

    const hasDepartures = useCallback(
        (locationId) => services.get(locationId)?.some((service) => service.times.length > 0) ?? false,
        [services],
    );

    const departuresAt = useCallback(
        (locationId, nowMin) => {
            if (!directions) return [];
            const list = [];
            (services.get(locationId) ?? []).forEach((service) => {
                const destId = directions.destinationOf(service.lineId, locationId, service.index);
                const viaId = directions.viaOf(service.lineId, locationId, service.index);
                service.times.forEach((mins) => {
                    if (mins >= nowMin) {
                        list.push({
                            lineId: service.lineId,
                            number: service.number,
                            color: service.color,
                            locationId,
                            destId,
                            viaId,
                            mins,
                            until: mins - nowMin,
                        });
                    }
                });
            });
            return list.sort((a, b) => a.mins - b.mins);
        },
        [services, directions],
    );

    const stationDeparturesAt = useCallback(
        (locationId, nowMin) =>
            stationIds(locationId)
                .flatMap((id) => departuresAt(id, nowMin))
                .sort((a, b) => a.mins - b.mins),
        [stationIds, departuresAt],
    );

    return {
        timetable,
        status,
        retry,
        ready: status === 'ready' && stops.length > 0,
        stops,
        stopsById,
        colors,
        hasDepartures,
        departuresAt,
        stationIds,
        stationDeparturesAt,
        directions,
    };
};

export default useTransit;
