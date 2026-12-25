import { useCallback, useEffect, useSyncExternalStore } from 'react';

import useLanguage from './useLanguage';
import useMapNetwork from './useMapNetwork';
import { addressLabel, getAddressState, loadAddresses, resolveAddress, subscribeAddresses } from '../utils/addresses';
import { placeIcon, placeLabelKey, placeTargetParam } from '../utils/places';
import { parsePlaceParam, pointParam } from '../utils/plannerUrl';
import useStore from '../store/client/useStore';

const hasCoords = (point) => point?.lat != null && point?.lng != null && Number.isFinite(Number(point.lat)) && Number.isFinite(Number(point.lng));

const usePlaceResolver = (params = []) => {
    const { t, name, lang } = useLanguage();
    const addresses = useSyncExternalStore(subscribeAddresses, getAddressState, getAddressState);
    const needsAddresses = params.some((param) => typeof param === 'string' && param.startsWith('addr:'));

    useEffect(() => {
        if (needsAddresses && !addresses.index && !addresses.failed) loadAddresses().catch(() => {});
    }, [needsAddresses, addresses]);
    const { stopsById } = useMapNetwork();
    const places = useStore((state) => state.places);
    const currentLocation = useStore((state) => state.currentLocation);
    const isDemo = useStore((state) => state.demoLocation !== null);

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
                label: t(isDemo ? 'demo.label' : 'planner.myLocation'),
                icon: 'locate',
                pending: !known,
            };
        }
        if (parsed.type === 'stop') return resolveStop(parsed.locationId);
        if (parsed.type === 'addr') {
            const param = parsed.num ? `addr:${parsed.streetId}-${parsed.num}` : `addr:${parsed.streetId}`;
            if (!addresses.index && !addresses.failed) {
                return { param, kind: 'point', lat: null, lng: null, label: t('planner.addressLoading'), icon: 'pin', pending: true };
            }
            const hit = resolveAddress(addresses.index, parsed.streetId, parsed.num);
            if (!hit) return { param, kind: 'point', lat: null, lng: null, label: t('planner.addressMissing'), icon: 'pin', missing: true };
            return { ...resolvePoint(hit.lat, hit.lng, addressLabel(hit, lang), 'pin'), param };
        }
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
    }, [addresses, currentLocation, isDemo, lang, places, resolvePoint, resolveStop, savedLabel, t]);
};

export default usePlaceResolver;
