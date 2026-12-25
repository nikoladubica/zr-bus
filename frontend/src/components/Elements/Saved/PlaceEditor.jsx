import { useCallback, useState } from 'react';

import StopPicker from '../StopPicker';
import { Icon } from '../../UI';
import useLanguage from '../../../hooks/useLanguage';
import useMapNetwork from '../../../hooks/useMapNetwork';
import { addressLabel, addressParam } from '../../../utils/addresses';
import { isInCityArea } from '../../../utils/cityArea';
import { PLACE_ICONS, placeLabelKey } from '../../../utils/places';
import useStore from '../../../store/client/useStore';

const PlaceEditor = ({ kind, place, onDone }) => {
    const { t, local } = useLanguage();
    const setPlace = useStore((state) => state.setPlace);
    const demoLocation = useStore((state) => state.demoLocation);
    const favourites = useStore((state) => state.favourites);

    const isCustom = kind === 'custom';
    const [label, setLabel] = useState(place?.label ?? '');
    const [icon, setIcon] = useState(place?.icon ?? 'pin');
    const [target, setTarget] = useState(place?.target ?? null);
    const [locating, setLocating] = useState(false);
    const [error, setError] = useState(null);

    const targetKey = target?.type === 'stop' ? `s${target.locationId}` : target?.address ? 'a' : target ? 'p' : null;
    const needsLabel = isCustom && !label.trim();
    const canSave = target != null && !needsLabel;

    const pickStop = useCallback((stop) => {
        setTarget({ type: 'stop', locationId: stop.id });
        setError(null);
    }, []);

    // Label kept in Latin script; it is transliterated for display.
    const pickAddress = useCallback((hit) => {
        setTarget({ type: 'point', lat: hit.lat, lng: hit.lng, label: addressLabel(hit, 'lat'), address: addressParam(hit) });
        setError(null);
    }, []);

    const useMyLocation = useCallback(() => {
        if (demoLocation) {
            setTarget({ type: 'point', ...demoLocation, label: t('demo.label') });
            setError(null);
            return;
        }
        if (typeof navigator === 'undefined' || !navigator.geolocation) {
            setError(t('saved.locUnavailable'));
            return;
        }
        setLocating(true);
        setError(null);
        navigator.geolocation.getCurrentPosition(
            (position) => {
                setLocating(false);
                if (!isInCityArea(position.coords.latitude, position.coords.longitude)) {
                    setError(t('saved.locOutside'));
                    return;
                }
                setTarget({
                    type: 'point',
                    lat: position.coords.latitude,
                    lng: position.coords.longitude,
                    label: t('saved.myLocation'),
                });
            },
            () => {
                setLocating(false);
                setError(t('saved.locUnavailable'));
            },
            { enableHighAccuracy: true, timeout: 10000 },
        );
    }, [t, demoLocation]);

    const save = () => {
        if (!canSave) return;
        const ok = setPlace({
            id: place?.id,
            kind,
            label: isCustom ? label.trim() : '',
            icon: isCustom ? icon : kind === 'home' ? 'home' : 'work',
            target,
        });
        if (ok === false) {
            setError(t('saved.limitReached'));
            return;
        }
        onDone();
    };

    const titleKey = placeLabelKey({ kind });

    return (
        <section aria-label={t('saved.editTitle')} className="flex flex-col gap-3 rounded-card bg-surface-2 p-3.5">
            <div className="flex items-center justify-between gap-2">
                <h3 className="m-0 text-base font-extrabold tracking-[-0.01em] text-ink">
                    {titleKey ? t(titleKey) : place ? t('saved.editTitle') : t('saved.addCustom')}
                </h3>
                <button
                    type="button"
                    onClick={onDone}
                    aria-label={t('common.cancel')}
                    className="grid place-items-center w-9 h-9 p-0 border-0 rounded-control bg-transparent text-ink-2 cursor-pointer"
                >
                    <Icon name="x" size={18} />
                </button>
            </div>

            {isCustom && (
                <>
                    <label className="flex flex-col gap-1.5">
                        <span className="text-[11.5px] font-bold uppercase tracking-[0.09em] text-ink-3">{t('saved.nameLabel')}</span>
                        <input
                            type="text"
                            value={label}
                            maxLength={24}
                            onChange={(event) => setLabel(event.target.value)}
                            className="h-11 w-full rounded-control border border-hair bg-surface px-3 text-[15px] font-semibold text-ink outline-none"
                        />
                    </label>
                    <div role="radiogroup" aria-label={t('saved.iconLabel')} className="flex flex-wrap gap-2">
                        {PLACE_ICONS.map((name) => (
                            <button
                                key={name}
                                type="button"
                                role="radio"
                                aria-checked={icon === name}
                                aria-label={name}
                                onClick={() => setIcon(name)}
                                className={`grid place-items-center w-10 h-10 p-0 border-0 rounded-control cursor-pointer ${
                                    icon === name ? 'bg-accent text-accent-ink' : 'bg-surface text-ink-2'
                                }`}
                            >
                                <Icon name={name} size={20} />
                            </button>
                        ))}
                    </div>
                </>
            )}

            <button
                type="button"
                onClick={useMyLocation}
                disabled={locating}
                className={`flex items-center gap-2 h-11 px-3.5 rounded-control border-0 text-sm font-bold cursor-pointer ${
                    targetKey === 'p' ? 'bg-accent-soft text-accent' : 'bg-surface text-ink'
                }`}
            >
                <Icon name="locate" size={18} />
                {locating ? t('saved.locating') : t(demoLocation ? 'demo.label' : 'saved.myLocation')}
                {targetKey === 'p' && <Icon name="check" size={18} className="ml-auto" />}
            </button>

            <StopPicker onPick={pickStop} onPickAddress={pickAddress} suggestedIds={favourites} />

            {target?.type === 'stop' && <SelectedStop id={target.locationId} />}
            {target?.address && <Selected text={local(target.label)} />}

            {error && (
                <p role="alert" className="m-0 text-sm font-semibold text-ink-2">
                    {error}
                </p>
            )}

            <button
                type="button"
                onClick={save}
                disabled={!canSave}
                className="h-11 border-0 rounded-control bg-accent text-accent-ink font-extrabold text-[15px] cursor-pointer disabled:opacity-40 disabled:cursor-default"
            >
                {t('saved.save')}
            </button>
        </section>
    );
};

const Selected = ({ text }) => {
    const { t } = useLanguage();

    return (
        <p className="m-0 flex items-center gap-1.5 text-sm font-bold text-accent">
            <Icon name="check" size={16} className="flex-none" />
            {t('saved.selectedStop', { name: text })}
        </p>
    );
};

const SelectedStop = ({ id }) => {
    const { name } = useLanguage();
    const { stopsById } = useMapNetwork();
    const location = stopsById.get(id)?.location;

    return <Selected text={location ? name(location) : ''} />;
};

export default PlaceEditor;
