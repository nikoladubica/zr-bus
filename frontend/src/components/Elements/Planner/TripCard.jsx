import { useMemo } from 'react';

import LegsStrip from './LegsStrip';
import useLanguage from '../../../hooks/useLanguage';
import { clockLabel } from '../../../utils/departures';
import { leaveInfo } from '../../../utils/tripJourney';

const TripCard = ({ option, planner, mode, nowMin, selected, onSelect, nameOf }) => {
    const { t } = useLanguage();
    const leave = leaveInfo(option, nowMin, t);
    const later = useMemo(
        () => (mode === 'arrive' || option.walkOnly ? [] : planner.later(option, 2)),
        [planner, option, mode],
    );
    const first = option.legs[0];

    return (
        <button
            type="button"
            onClick={onSelect}
            aria-pressed={selected}
            className={`block w-full mt-2.5 px-3.5 py-3 rounded-[18px] bg-surface text-left cursor-pointer border-[1.5px] ${
                selected ? 'border-accent shadow-[0_0_0_3px_var(--accent-soft)]' : 'border-hair'
            }`}
        >
            <div className="flex items-center gap-2">
                <span className="tnum text-[25px] leading-none font-[850] tracking-[-0.035em] text-ink">
                    {option.dur}
                    <small className="ml-[3px] text-sm font-bold tracking-normal text-ink-2">{t('time.unitMin')}</small>
                </span>
                {option.tag && (
                    <span
                        className={`px-[7px] py-[3px] rounded-[7px] text-[11px] font-extrabold whitespace-nowrap ${
                            option.tag === 'direct' ? 'bg-[color-mix(in_oklab,var(--ok)_14%,var(--surface))] text-ok' : 'bg-accent-soft text-accent'
                        }`}
                    >
                        {t(`planner.tag.${option.tag}`)}
                    </span>
                )}
                <span className="tnum ml-auto text-sm font-bold whitespace-nowrap text-ink-2">
                    {clockLabel(option.leave)} → {clockLabel(option.arr)}
                </span>
            </div>
            <LegsStrip option={option} />
            <div className="mt-2.5 flex items-center justify-between gap-2 text-[13px] font-semibold text-ink-2">
                <span className="min-w-0 truncate">
                    {option.walkOnly
                        ? t('planner.walkOnlyFoot')
                        : t('planner.departsFrom', { time: clockLabel(first.dep), stop: nameOf(first.fromLocationId) })}
                </span>
                <span
                    className={`tnum flex-none px-[9px] py-1 rounded-[9px] text-[12.5px] font-extrabold ${
                        leave.soon ? 'bg-[color-mix(in_oklab,var(--soon)_14%,var(--surface))] text-soon' : 'bg-surface-2 text-ink'
                    }`}
                >
                    {leave.text}
                </span>
            </div>
            {later.length > 0 && (
                <div className="tnum mt-2 pt-[7px] border-t border-dashed border-hair text-xs font-semibold text-ink-3">
                    {t('planner.later')}: {later.map((item) => clockLabel(item.legs[0].dep)).join(' · ')}
                </div>
            )}
        </button>
    );
};

export default TripCard;
