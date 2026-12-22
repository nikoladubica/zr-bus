import { useState } from 'react';

import TimelineRail from './TimelineRail';
import { Icon, LineBadge } from '../../UI';
import useLanguage from '../../../hooks/useLanguage';
import { clockLabel } from '../../../utils/departures';

const Row = ({ time, rail, children }) => (
    <div className="grid grid-cols-[50px_22px_1fr]">
        <div className="tnum pr-2 text-right text-[13px] font-extrabold leading-5 text-ink">{time}</div>
        {rail}
        <div className="min-w-0 pb-3.5 pl-2">{children}</div>
    </div>
);

const Walk = ({ icon = 'walk', children }) => (
    <div className="flex items-center gap-1.5 pb-1 text-[13px] font-semibold text-ink-2">
        <Icon name={icon} size={16} />
        {children}
    </div>
);

const TripTimeline = ({ option, from, to, nowMin, nameOf, terminusOf }) => {
    const { t, fmtDistance } = useLanguage();
    const [open, setOpen] = useState({});
    const bold = 'block text-[15px] font-extrabold leading-5 text-ink';
    const rows = [];

    if (option.walkOnly) {
        rows.push(
            <Row key="s" time={clockLabel(option.leave)} rail={<TimelineRail node={from.kind === 'me' ? 'me' : 'stop'} below="" belowWalk />}>
                <b className={bold}>{from.label}</b>
            </Row>,
            <Row key="w" time="" rail={<TimelineRail line="" lineWalk />}>
                <Walk>{t('planner.walkLeg', { n: option.dur, dist: fmtDistance(option.m) })}</Walk>
            </Row>,
            <Row key="e" time={clockLabel(option.arr)} rail={<TimelineRail node="dest" above="" aboveWalk />}>
                <b className={bold}>{to.label}</b>
            </Row>,
        );
        return <div className="mt-4">{rows}</div>;
    }

    const atStop = !option.access?.from?.min;
    if (!atStop) {
        rows.push(
            <Row key="s" time={clockLabel(option.leave)} rail={<TimelineRail node={from.kind === 'me' ? 'me' : 'stop'} below="" belowWalk />}>
                <b className={bold}>{from.label}</b>
            </Row>,
            <Row key="w0" time="" rail={<TimelineRail line="" lineWalk />}>
                <Walk>{t('planner.walkLeg', { n: option.access.from.min, dist: fmtDistance(option.access.from.m) })}</Walk>
            </Row>,
        );
    }

    option.legs.forEach((leg, index) => {
        const last = index === option.legs.length - 1;
        const endAtDest = last && !option.access?.to?.min;
        const mins = leg.dep - nowMin;
        const mid = leg.stops.slice(1, -1);
        const midTimes = leg.times?.slice(1, -1) ?? [];
        const stopsN = leg.toIdx - leg.fromIdx;

        rows.push(
            <Row
                key={`b${index}`}
                time={clockLabel(leg.dep)}
                rail={
                    <TimelineRail
                        node="stop"
                        color={leg.color}
                        above={index === 0 && atStop ? undefined : ''}
                        aboveWalk
                        below={leg.color}
                    />
                }
            >
                <b className={bold}>{nameOf(leg.fromLocationId)}</b>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[13px] font-semibold text-ink-2">
                    <LineBadge number={leg.number} color={leg.color} size="sm" />
                    <span>→ {terminusOf(leg.lineId, leg.toLocationId)}</span>
                    {mins >= 0 && mins <= 60 && (
                        <span className={mins <= 3 ? 'text-soon' : ''}>· {t('planner.departsIn', { n: mins })}</span>
                    )}
                </div>
            </Row>,
            <Row key={`r${index}`} time="" rail={<TimelineRail line={leg.color} />}>
                <button
                    type="button"
                    aria-expanded={!!open[index]}
                    disabled={!mid.length}
                    onClick={() => setOpen((prev) => ({ ...prev, [index]: !prev[index] }))}
                    className="inline-flex items-center gap-1 px-2 py-0.5 -ml-1 rounded-lg border-0 bg-transparent text-[13px] font-bold text-ink-2 cursor-pointer"
                >
                    <Icon name={open[index] ? 'chevUp' : 'chevDown'} size={16} />
                    {t('planner.rideSummary', { stops: t('planner.stopsCount', { n: stopsN }), min: leg.arr - leg.dep })}
                </button>
                {open[index] && (
                    <div className="grid gap-[5px] pt-1 pl-2 text-[13px] font-medium text-ink-2">
                        {mid.map((id, k) => (
                            <div key={id} className="flex gap-2">
                                <span className="tnum w-11 flex-none text-ink-3">{midTimes[k] != null ? clockLabel(midTimes[k]) : ''}</span>
                                {nameOf(id)}
                            </div>
                        ))}
                    </div>
                )}
            </Row>,
            <Row
                key={`a${index}`}
                time={clockLabel(leg.arr)}
                rail={
                    <TimelineRail
                        node={endAtDest ? 'dest' : 'stop'}
                        color={leg.color}
                        above={leg.color}
                        below={endAtDest ? undefined : ''}
                        belowWalk
                    />
                }
            >
                <b className={bold}>
                    {nameOf(leg.toLocationId)}
                    {endAtDest && to.label !== nameOf(leg.toLocationId) && <span className="font-bold text-ink-3"> · {to.label}</span>}
                </b>
                <div className="mt-1 text-[13px] font-semibold text-ink-2">{t('planner.alight')}</div>
            </Row>,
        );

        if (!last) {
            const transfer = option.transfersWalk[index];
            const next = option.legs[index + 1];
            const wait = next.dep - leg.arr - (transfer?.min ?? 0);
            const same = !transfer || transfer.fromLocationId === transfer.toLocationId;
            rows.push(
                <Row key={`x${index}`} time="" rail={<TimelineRail line="" lineWalk />}>
                    <Walk icon={same ? 'swap' : 'walk'}>
                        {same
                            ? t('planner.transferSame')
                            : t('planner.transferWalk', { name: nameOf(transfer.toLocationId), n: transfer.min })}
                        {wait > 0 && ` · ${t('planner.transferWait', { n: wait })}`}
                    </Walk>
                </Row>,
            );
        }
    });

    if (option.access?.to?.min) {
        rows.push(
            <Row key="w1" time="" rail={<TimelineRail line="" lineWalk />}>
                <Walk>{t('planner.walkLeg', { n: option.access.to.min, dist: fmtDistance(option.access.to.m) })}</Walk>
            </Row>,
            <Row key="e" time={clockLabel(option.arr)} rail={<TimelineRail node="dest" above="" aboveWalk />}>
                <b className={bold}>{to.label}</b>
            </Row>,
        );
    }

    return <div className="mt-4">{rows}</div>;
};

export default TripTimeline;
