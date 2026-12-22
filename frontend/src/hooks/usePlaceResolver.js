import { useCallback } from 'react';

import useLanguage from './useLanguage';
import useMapNetwork from './useMapNetwork';
import { placeIcon, placeLabelKey, placeTargetParam } from '../utils/places';
import { parsePlaceParam, pointParam } from '../utils/plannerUrl';
import useStore from '../store/client/useStore';

const hasCoords = (point) => point?.lat != null && point?.lng != null && Number.isFinite(Number(point.lat)) && Number.isFinite(Number(point.lng));

const usePlaceResolver = () => {
    const { t, name } = useLanguage();
    const { stopsById } = useMapNetwork();
    const places = useStore((state) => state.places);
    const currentLocation = useStore((state) => state.currentLocation);

    const savedLabel = useCallback((place) => {
        const key = placeLabelKey(place);
        return key ? t(key) : place.label;
    }, [t]);

    const resolveStop = useCallback((locationId) => {
        const stop = stopsById.get(locationId);
        if (!stop) return null;
        return {
            param: `stop:${locationId}`,
            kind: 'stop',
            locationId,
            lat: Number(stop.location.lat),
            lng: Number(stop.location.lng),
            label: name(stop.location),
            icon: 'bus',
        };
    }, [stopsById, name]);

    const resolvePoint = useCallback((lat, lng, label, icon) => ({
        param: pointParam(lat, lng),
        kind: 'point',
        lat,
        lng,
        label,
        icon,
    }), []);

    return useCallback((param) => {
        const parsed = typeof param === 'string' ? parsePlaceParam(param) : param;
        if (!parsed) return null;

        if (parsed.type === 'me') {
            const known = hasCoords(currentLocation);
            return {
                param: 'me',
                kind: 'me',
                lat: known ? Number(currentLocation.lat) : null,
                lng: known ? Number(currentLocation.lng) : null,
                label: t('planner.myLocation'),
                icon: 'locate',
                pending: !known,
            };
        }
        if (parsed.type === 'stop') return resolveStop(parsed.locationId);
        if (parsed.type === 'place') {
            const place = places.find((item) => item.id === parsed.id);
            if (!place) return null;
            const target = place.target;
            const resolved =
                target.type === 'stop'
                    ? resolveStop(target.locationId)
                    : resolvePoint(Number(target.lat), Number(target.lng));
            return resolved ? { ...resolved, param: `place:${place.id}`, label: savedLabel(place), icon: placeIcon(place) } : null;
        }
        const saved = places.find((item) => placeTargetParam(item) === pointParam(parsed.lat, parsed.lng));
        return resolvePoint(parsed.lat, parsed.lng, saved ? savedLabel(saved) : t('planner.pointOnMap'), saved ? placeIcon(saved) : 'pin');
    }, [currentLocation, places, resolvePoint, resolveStop, savedLabel, t]);
};

export default usePlaceResolver;
