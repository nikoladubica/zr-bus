import { getDistance } from './helpers';
import { LINE_DIRECTION_OVERRIDES } from '../config/lineDirections';

const LOOP_CLOSE_M = 150;

const coordsOf = (stop) =>
    stop?.location?.lat != null && stop?.location?.lng != null
        ? [Number(stop.location.lat), Number(stop.location.lng)]
        : null;

export const isLoopRoute = (ordered, stopsById) => {
    if (ordered.length < 2) return false;
    const firstPos = coordsOf(stopsById.get(ordered[0]));
    const lastPos = coordsOf(stopsById.get(ordered[ordered.length - 1]));
    return ordered[0] === ordered[ordered.length - 1] || Boolean(firstPos && lastPos && getDistance(firstPos, lastPos) <= LOOP_CLOSE_M);
};

export const createLineDirections = ({ lines, stopsById, hubIds }) => {
    const cache = new Map();

    const resolve = (lineId, fromLocationId, fromIndex) => {
        const ordered = lines?.[lineId]?.map(([locationId]) => locationId) ?? [];
        const start = fromIndex ?? ordered.indexOf(fromLocationId);
        const cacheKey = `${lineId}:${start}`;
        if (cache.has(cacheKey)) return cache.get(cacheKey);

        let result = { destination: null, via: null };
        if (ordered.length && start >= 0) {
            const firstPos = coordsOf(stopsById.get(ordered[0]));
            const isLoop = isLoopRoute(ordered, stopsById);

            let destIndex = ordered.length - 1;
            if (isLoop && firstPos) {
                let farthest = 0;
                let farthestDistance = -1;
                ordered.forEach((locationId, i) => {
                    const pos = coordsOf(stopsById.get(locationId));
                    if (!pos) return;
                    const distance = getDistance(firstPos, pos);
                    if (distance > farthestDistance) {
                        farthestDistance = distance;
                        farthest = i;
                    }
                });
                if (farthest > start) destIndex = farthest;
            }

            const destination = ordered[destIndex];
            let via = null;
            for (let i = start + 1; i < destIndex; i += 1) {
                const candidate = ordered[i];
                if (hubIds.has(candidate) && candidate !== destination && candidate !== fromLocationId) {
                    via = candidate;
                    break;
                }
            }
            result = { destination, via };
        }

        const override = LINE_DIRECTION_OVERRIDES[lineId];
        if (override) {
            result = {
                destination: override.destination ?? result.destination,
                via: 'via' in override ? override.via : result.via,
            };
        }

        cache.set(cacheKey, result);
        return result;
    };

    return {
        destinationOf: (lineId, fromLocationId, fromIndex) => resolve(lineId, fromLocationId, fromIndex).destination,
        viaOf: (lineId, fromLocationId, fromIndex) => resolve(lineId, fromLocationId, fromIndex).via,
    };
};
