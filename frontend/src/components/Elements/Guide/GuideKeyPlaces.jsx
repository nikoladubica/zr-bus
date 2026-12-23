import { Icon, LineBadge } from '../../UI';
import WhenLabel from '../Blizu/WhenLabel';
import useLanguage from '../../../hooks/useLanguage';

const GuideKeyPlaces = ({ places, colors, stationDeparturesAt, nowMin, onPick }) => {
    const { t, name, lang } = useLanguage();

    return (
        <ul className="m-0 list-none p-0">
            {places.map((place) => {
                const next = stationDeparturesAt(place.stopId, nowMin)[0];
                return (
                    <li key={place.id}>
                        <button
                            type="button"
                            onClick={() => onPick(place.stopId)}
                            className="flex w-full items-center gap-3 border-0 border-b border-hair bg-transparent py-2.5 text-left text-ink cursor-pointer"
                        >
                            <span className="grid h-9 w-9 flex-none place-items-center rounded-[11px] bg-surface-2 text-ink-2">
                                <Icon name={place.icon} size={19} />
                            </span>
                            <span className="flex min-w-0 flex-1 flex-col gap-1">
                                <b className="truncate text-[15px] font-bold">{place.title}</b>
                                {lang === 'en' && (
                                    <small className="truncate text-xs font-semibold text-ink-3">{name(place.stop.location)}</small>
                                )}
                                <span className="flex flex-wrap gap-[3px]">
                                    {place.stop.numbers.map((number) => (
                                        <LineBadge key={number} number={number} color={colors[number]} size="sm" />
                                    ))}
                                </span>
                            </span>
                            {next && (
                                <span className="flex flex-none flex-col items-end gap-0.5">
                                    <span className="flex items-center gap-1">
                                        <LineBadge number={next.number} color={next.color} size="sm" />
                                        <WhenLabel until={next.until} mins={next.mins} className="text-[13.5px]" />
                                    </span>
                                    <small className="text-[11px] font-semibold text-ink-3">{t('guide.nextDeparture')}</small>
                                </span>
                            )}
                        </button>
                    </li>
                );
            })}
        </ul>
    );
};

export default GuideKeyPlaces;
