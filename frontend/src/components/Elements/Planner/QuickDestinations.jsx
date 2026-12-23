import { useMemo } from 'react';

import { Eyebrow, Icon } from '../../UI';
import useKeyPlaces from '../../../hooks/useKeyPlaces';
import useLanguage from '../../../hooks/useLanguage';
import usePlaceResolver from '../../../hooks/usePlaceResolver';
import { toPlannerPlace } from '../../../utils/tripJourney';
import useStore from '../../../store/client/useStore';

const Eta = ({ minutes }) => {
    const { t } = useLanguage();
    if (minutes == null) return <span className="text-[13px] font-bold text-ink-3">—</span>;
    return <b className="tnum text-[13.5px] font-extrabold text-ink">{t('planner.etaMin', { n: minutes })}</b>;
};

const QuickDestinations = ({ from, planner, nowMin, onPick }) => {
    const { t, name } = useLanguage();
    const resolve = usePlaceResolver();
    const places = useStore((state) => state.places);
    const keyPlaces = useKeyPlaces();

    const items = useMemo(() => {
        const origin = from && !from.pending ? toPlannerPlace(from) : null;
        const eta = (target) => {
            if (!origin || !planner?.hasService || target.param === from.param) return null;
            const best = planner.plan(origin, toPlannerPlace(target), { at: nowMin, mode: 'depart', now: nowMin })[0];
            return best ? best.dur : null;
        };
        const saved = places
            .map((place) => resolve(`place:${place.id}`))
            .filter(Boolean)
            .map((target) => ({ target, minutes: eta(target) }));
        const key = keyPlaces
            .map((place) => ({ place, target: resolve(`stop:${place.stopId}`) }))
            .filter((item) => item.target)
            .map((item) => ({ ...item, minutes: eta(item.target) }));
        return { saved, key };
    }, [from, planner, nowMin, places, keyPlaces, resolve]);

    return (
        <div className="mt-4">
            {items.saved.length > 0 && (
                <>
                    <div className="flex items-baseline justify-between gap-2">
                        <Eyebrow>{t('planner.sectionSaved')}</Eyebrow>
                        {from && <span className="truncate text-xs font-semibold text-ink-3">{t('planner.etaFrom', { name: from.label })}</span>}
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                        {items.saved.map(({ target, minutes }) => (
                            <button
                                key={target.param}
                                type="button"
                                onClick={() => onPick(target.param)}
                                className="flex flex-col items-start gap-1 p-3 rounded-[16px] border border-hair bg-surface text-left cursor-pointer"
                            >
                                <span className="w-8 h-8 grid place-items-center rounded-[10px] bg-surface-2 text-ink-2">
                                    <Icon name={target.icon} size={18} />
                                </span>
                                <b className="max-w-full truncate text-[15px] font-bold text-ink">{target.label}</b>
                                <Eta minutes={minutes} />
                            </button>
                        ))}
                    </div>
                </>
            )}
            <Eyebrow className="mt-5">{t('planner.sectionKey')}</Eyebrow>
            <div className="mt-1">
                {items.key.map(({ place, target, minutes }) => (
                    <button
                        key={place.id}
                        type="button"
                        onClick={() => onPick(target.param)}
                        className="w-full flex items-center gap-3 py-2.5 border-0 border-b border-hair bg-transparent text-left cursor-pointer last:border-b-0"
                    >
                        <span className="w-9 h-9 flex-none grid place-items-center rounded-[11px] bg-surface-2 text-ink-2">
                            <Icon name={place.icon} size={19} />
                        </span>
                        <span className="flex-1 min-w-0 flex flex-col gap-0.5">
                            <b className="truncate text-[15px] font-bold text-ink">{place.title}</b>
                            <span className="truncate text-[13px] font-semibold text-ink-3">{name(place.stop.location)}</span>
                        </span>
                        <Eta minutes={minutes} />
                    </button>
                ))}
            </div>
        </div>
    );
};

export default QuickDestinations;
