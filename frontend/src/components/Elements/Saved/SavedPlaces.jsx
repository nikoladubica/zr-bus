import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router';

import PlaceEditor from './PlaceEditor';
import PlaceRow from './PlaceRow';
import { Icon } from '../../UI';
import useLanguage from '../../../hooks/useLanguage';
import useMapNetwork from '../../../hooks/useMapNetwork';
import { MAX_CUSTOM_PLACES, placeTargetParam } from '../../../utils/places';
import useStore from '../../../store/client/useStore';

const SavedPlaces = () => {
    const { t } = useLanguage();
    const navigate = useNavigate();
    const { stopsById } = useMapNetwork();
    const places = useStore((state) => state.places);
    const removePlace = useStore((state) => state.removePlace);

    const [editing, setEditing] = useState(null);

    const home = places.find((place) => place.kind === 'home') ?? null;
    const work = places.find((place) => place.kind === 'work') ?? null;
    const customs = places.filter((place) => place.kind === 'custom');

    const openPlace = useCallback(
        (place) => {
            const param = placeTargetParam(place);
            if (param) navigate(`/planer?to=${param}`);
        },
        [navigate],
    );

    const closeEditor = useCallback(() => setEditing(null), []);
    const setKind = useCallback((kind) => setEditing({ kind, place: null }), []);
    const editPlace = useCallback((place) => setEditing({ kind: place.kind, place }), []);
    const removeOne = useCallback((place) => removePlace(place.id), [removePlace]);

    const rowProps = { stopsById, onSet: setKind, onEdit: editPlace, onRemove: removeOne, onOpen: openPlace };

    return (
        <section aria-labelledby="saved-places-title" className="mt-5">
            <h2 id="saved-places-title" className="m-0 mx-0.5 mb-2 text-base font-extrabold tracking-[-0.01em] text-ink">
                {t('saved.places')}
            </h2>

            {editing ? (
                <PlaceEditor key={editing.place?.id ?? editing.kind} kind={editing.kind} place={editing.place} onDone={closeEditor} />
            ) : (
                <ul className="m-0 p-0 list-none flex flex-col gap-2">
                    <PlaceRow kind="home" place={home} {...rowProps} />
                    <PlaceRow kind="work" place={work} {...rowProps} />
                    {customs.map((place) => (
                        <PlaceRow key={place.id} kind="custom" place={place} {...rowProps} />
                    ))}
                    {customs.length < MAX_CUSTOM_PLACES && (
                        <li>
                            <button
                                type="button"
                                onClick={() => setKind('custom')}
                                className="w-full flex items-center justify-center gap-2 h-12 rounded-card border border-dashed border-hair bg-transparent text-sm font-bold text-ink-2 cursor-pointer"
                            >
                                <Icon name="plus" size={18} />
                                {t('saved.addCustom')}
                            </button>
                        </li>
                    )}
                </ul>
            )}
        </section>
    );
};

export default SavedPlaces;
