import { Chip, Icon } from '../../UI';
import useLanguage from '../../../hooks/useLanguage';
import { placeIcon, placeLabelKey } from '../../../utils/places';

const SavedStrip = ({ places, stops, onPickStop, onOpenPlace, onSetPlace }) => {
    const { t, name } = useLanguage();

    const home = places.find((place) => place.kind === 'home');
    const work = places.find((place) => place.kind === 'work');
    const customs = places.filter((place) => place.kind === 'custom');
    const ordered = [home, work, ...customs].filter(Boolean);

    return (
        <section aria-labelledby="saved-title" className="mt-[22px]">
            <h3 id="saved-title" className="m-0 mx-0.5 mb-2 text-base font-extrabold tracking-[-0.01em] text-ink">
                {t('nav.saved')}
            </h3>
            <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
                {ordered.map((place) => (
                    <Chip key={place.id} onClick={() => onOpenPlace(place)}>
                        <Icon name={placeIcon(place)} size={16} className="text-accent" />
                        {placeLabelKey(place) ? t(placeLabelKey(place)) : place.label}
                    </Chip>
                ))}
                {!home && (
                    <Chip accent onClick={() => onSetPlace('home')}>
                        <Icon name="home" size={16} />
                        {t('saved.setHome')}
                    </Chip>
                )}
                {!work && (
                    <Chip accent onClick={() => onSetPlace('work')}>
                        <Icon name="work" size={16} />
                        {t('saved.setWork')}
                    </Chip>
                )}
                {stops.map((stop) => (
                    <Chip key={stop.id} onClick={() => onPickStop(stop.id)}>
                        <Icon name="star" size={16} className="text-[#F5A524] fill-[#F5A524]" />
                        {name(stop.location)}
                    </Chip>
                ))}
            </div>
        </section>
    );
};

export default SavedStrip;
