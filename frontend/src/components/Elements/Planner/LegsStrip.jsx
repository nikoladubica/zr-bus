import { Fragment } from 'react';

import { Icon, LineBadge } from '../../UI';
import useLanguage from '../../../hooks/useLanguage';

const Walk = ({ min }) => (
    <span className="inline-flex items-center gap-px text-[12.5px] font-bold text-ink-2 tnum">
        <Icon name="walk" size={16} />
        {min}
    </span>
);

const LegsStrip = ({ option }) => {
    const { t, fmtDistance } = useLanguage();

    if (option.walkOnly) {
        return (
            <div className="mt-2.5 flex items-center gap-1">
                <span className="inline-flex items-center gap-1 text-[12.5px] font-bold text-ink-2 tnum">
                    <Icon name="walk" size={16} />
                    {t('planner.walkOnlyLeg', { n: option.dur, dist: fmtDistance(option.m) })}
                </span>
            </div>
        );
    }

    const parts = [];
    if (option.access?.from?.min) parts.push(<Walk key="w0" min={option.access.from.min} />);
    option.legs.forEach((leg, index) => {
        const transfer = option.transfersWalk[index - 1];
        if (index > 0 && transfer && transfer.fromLocationId !== transfer.toLocationId) {
            parts.push(<Walk key={`wx${index}`} min={transfer.min} />);
        }
        parts.push(<LineBadge key={`b${index}`} number={leg.number} color={leg.color} size="sm" />);
    });
    if (option.access?.to?.min) parts.push(<Walk key="w1" min={option.access.to.min} />);

    return (
        <div className="mt-2.5 flex flex-wrap items-center gap-1">
            {parts.map((part, index) => (
                <Fragment key={part.key}>
                    {index > 0 && <Icon name="chev" size={13} className="text-ink-3" />}
                    {part}
                </Fragment>
            ))}
        </div>
    );
};

export default LegsStrip;
