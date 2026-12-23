import { useMemo } from 'react';

import useLanguage from './useLanguage';
import useMapNetwork from './useMapNetwork';
import { KEY_PLACES } from '../config/keyPlaces';

const byNumber = (a, b) => parseInt(a, 10) - parseInt(b, 10);

const useKeyPlaces = () => {
    const { lang, local } = useLanguage();
    const { stopsById, stationIds } = useMapNetwork();

    return useMemo(
        () =>
            KEY_PLACES.map((place) => {
                const platform = stopsById.get(place.stopId);
                if (!platform) return null;
                const ids = stationIds(place.stopId);
                const numbers = [...new Set(ids.flatMap((id) => stopsById.get(id)?.numbers ?? []))].sort(byNumber);
                return {
                    ...place,
                    stationIds: ids,
                    stop: { ...platform, numbers },
                    title: lang === 'en' ? place.label.en : local(place.label.lat),
                };
            }).filter(Boolean),
        [stopsById, stationIds, lang, local],
    );
};

export default useKeyPlaces;
