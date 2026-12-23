import { useCallback, useMemo } from 'react';

import useStore from '../store/client/useStore';
import { stationIdsOf } from '../utils/stations';

export const HUB_MIN_LINES = 4;

const byNumber = (a, b) => parseInt(a, 10) - parseInt(b, 10);

const useMapNetwork = () => {
    const data = useStore((state) => state.data);
    const allLinesLocations = useStore((state) => state.allLinesLocations);

    const routes = useMemo(() => ({
        type: 'FeatureCollection',
        features: data.flat().filter((item) => item?.route?.coordinates?.length).map((item) => ({
            type: 'Feature',
            geometry: item.route,
            properties: {
                lineId: item.line_id,
                number: String(item.number),
                direction: item.direction ?? null,
                color: item.hex_color,
            },
        })),
    }), [data]);

    const colors = useMemo(() => {
        const map = {};
        data.flat().forEach((item) => {
            if (item?.number != null && !map[item.number]) map[String(item.number)] = item.hex_color;
        });
        return map;
    }, [data]);

    const stops = useMemo(() => {
        const byLocation = new Map();
        allLinesLocations.forEach((entry) => {
            const location = entry?.locations;
            if (location?.id == null || location.lat == null || location.lng == null) return;
            if (!byLocation.has(location.id)) byLocation.set(location.id, { id: location.id, location, numbers: new Set() });
            if (entry?.lines?.number != null) byLocation.get(location.id).numbers.add(String(entry.lines.number));
        });
        return [...byLocation.values()].map((stop) => {
            const numbers = [...stop.numbers].sort(byNumber);
            return { ...stop, numbers, hub: numbers.length >= HUB_MIN_LINES };
        });
    }, [allLinesLocations]);

    const stopsById = useMemo(() => new Map(stops.map((stop) => [stop.id, stop])), [stops]);

    const stationIds = useCallback((stopId) => stationIdsOf(stops, stopsById, stopId), [stops, stopsById]);

    const stopsGeoJson = useMemo(() => ({
        type: 'FeatureCollection',
        features: stops.map((stop) => ({
            type: 'Feature',
            geometry: { type: 'Point', coordinates: [Number(stop.location.lng), Number(stop.location.lat)] },
            properties: { locationId: stop.id, hub: stop.hub },
        })),
    }), [stops]);

    return { routes, colors, stops, stopsById, stationIds, stopsGeoJson };
};

export default useMapNetwork;
