import DepartureRow from './DepartureRow';
import { Icon } from '../../UI';
import useLanguage from '../../../hooks/useLanguage';

const NearbyStops = ({ items, nameOf, onPick }) => {
    const { t, name, fmtDistance } = useLanguage();

    if (!items.length) return null;

    return (
        <section aria-labelledby="nearby-title" className="mt-[22px]">
            <h3 id="nearby-title" className="m-0 mx-0.5 mb-1 text-base font-extrabold tracking-[-0.01em] text-ink">
                {t('home.moreStops')}
            </h3>
            {items.map(({ stop, meters, walk, groups }) => (
                <div key={stop.id} className="mt-2.5 rounded-card bg-surface-2 px-3.5 py-3">
                    <button
                        type="button"
                        onClick={() => onPick(stop.id)}
                        className="flex w-full items-baseline justify-between gap-2 p-0 border-0 bg-transparent text-left cursor-pointer"
                    >
                        <b className="text-[15.5px] font-extrabold tracking-[-0.01em] text-ink">{name(stop.location)}</b>
                        <span className="inline-flex shrink-0 items-center gap-1 text-[12.5px] font-semibold text-ink-3 tnum">
                            <Icon name="walk" size={14} />
                            {t('time.min', { n: walk })} · {fmtDistance(meters)}
                        </span>
                    </button>
                    {groups.map((group) => (
                        <DepartureRow key={group.key} group={group} nameOf={nameOf} compact />
                    ))}
                </div>
            ))}
        </section>
    );
};

export default NearbyStops;
