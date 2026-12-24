import RowMenu from './RowMenu';
import { Icon } from '../../UI';
import useLanguage from '../../../hooks/useLanguage';
import { placeIcon, placeLabelKey } from '../../../utils/places';

const PlaceRow = ({ kind, place, stopsById, onSet, onEdit, onRemove, onOpen }) => {
    const { t, name, local } = useLanguage();

    const labelKey = placeLabelKey({ kind });
    const title = place ? (labelKey ? t(labelKey) : place.label) : t(labelKey);

    let subtitle = null;
    if (place?.target?.type === 'stop') {
        const location = stopsById.get(place.target.locationId)?.location;
        subtitle = location ? name(location) : null;
    } else if (place?.target?.type === 'point') {
        subtitle = place.target.address ? local(place.target.label) : place.target.label || t('saved.myLocation');
    }

    return (
        <li className="flex items-center gap-1 rounded-card bg-surface-2 pl-3.5 pr-1.5 py-1.5">
            {place ? (
                <button
                    type="button"
                    onClick={() => onOpen(place)}
                    className="flex flex-1 min-w-0 items-center gap-3 py-1.5 p-0 border-0 bg-transparent text-left cursor-pointer"
                >
                    <span className="grid place-items-center flex-none w-10 h-10 rounded-control bg-accent-soft text-accent">
                        <Icon name={placeIcon(place)} size={20} />
                    </span>
                    <span className="min-w-0">
                        <span className="block truncate text-[15px] font-extrabold text-ink">{title}</span>
                        {subtitle && <span className="block truncate text-[13px] font-medium text-ink-2">{subtitle}</span>}
                    </span>
                </button>
            ) : (
                <>
                    <span className="grid place-items-center flex-none w-10 h-10 rounded-control bg-surface text-ink-3">
                        <Icon name={placeIcon({ kind })} size={20} />
                    </span>
                    <span className="flex-1 min-w-0 truncate pl-3 text-[15px] font-extrabold text-ink">{title}</span>
                    <button
                        type="button"
                        onClick={() => onSet(kind)}
                        className="h-9 px-3.5 mr-1 border-0 rounded-full bg-accent text-accent-ink text-[13px] font-extrabold cursor-pointer"
                    >
                        {t('saved.set')}
                    </button>
                </>
            )}
            {place && <RowMenu label={title} onEdit={() => onEdit(place)} onRemove={() => onRemove(place)} />}
        </li>
    );
};

export default PlaceRow;
