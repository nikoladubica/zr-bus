import { Chip, Icon } from '../../UI';
import useLanguage from '../../../hooks/useLanguage';

const SavedStrip = ({ stops, onPick }) => {
    const { t, name } = useLanguage();

    if (!stops.length) return null;

    return (
        <section aria-labelledby="saved-title" className="mt-[22px]">
            <h3 id="saved-title" className="m-0 mx-0.5 mb-2 text-base font-extrabold tracking-[-0.01em] text-ink">
                {t('nav.saved')}
            </h3>
            <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
                {stops.map((stop) => (
                    <Chip key={stop.id} onClick={() => onPick(stop.id)}>
                        <Icon name="star" size={16} className="text-[#F5A524] fill-[#F5A524]" />
                        {name(stop.location)}
                    </Chip>
                ))}
            </div>
        </section>
    );
};

export default SavedStrip;
