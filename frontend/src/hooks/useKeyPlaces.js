import { useMemo } from 'react';

import useLanguage from './useLanguage';
import useMapNetwork from './useMapNetwork';
import { KEY_PLACES } from '../config/keyPlaces';

const useKeyPlaces = () => {
    const { lang, local } = useLanguage();
    const { stopsById } = useMapNetwork();

    return useMemo(
        () =>
            KEY_PLACES.map((place) => {
                const stop = stopsById.get(place.stopId);
                if (!stop) return null;
                return { ...place, stop, title: lang === 'en' ? place.label.en : local(place.label.lat) };
            }).filter(Boolean),
        [stopsById, lang, local],
    );
};

export default useKeyPlaces;
