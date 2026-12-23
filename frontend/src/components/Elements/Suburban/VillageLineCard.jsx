import { useMemo } from 'react';

import { LineBadge } from '../../UI';
import useLanguage from '../../../hooks/useLanguage';

const MARKS = 'abcdefghijklmnopqrstuvwxyz';

// Times for one day, each marked with letters that point to a legend (school year only, notes, operator).
const annotate = (departures, day, label) => {
    const legend = [];
    const rows = departures
        .filter((d) => d.day_type === day || d.day_type === 'everyday')
        .map((d) => {
            const marks = label(d).map((text) => {
                let i = legend.indexOf(text);
                if (i < 0) {
                    legend.push(text);
                    i = legend.length - 1;
                }
                return MARKS[i] ?? '*';
            });
            return { time: d.time, marks };
        });
    return { rows, legend: legend.map((text, i) => ({ mark: MARKS[i] ?? '*', text })) };
};

const VillageLineCard = ({ line, day, active, onSelect }) => {
    const { t, name, local } = useLanguage();

    const label = useMemo(
        () => (d) => [
            ...(d.period === 'school_year' ? [t('suburban.schoolYear')] : []),
            ...(d.period === 'school_holidays' ? [t('suburban.schoolHolidays')] : []),
            ...(d.note ? [local(d.note)] : []),
            ...(d.operator ? [t('suburban.operator', { name: d.operator })] : []),
        ],
        [t, local],
    );

    const { rows, legend } = useMemo(
        () => annotate(line.board?.departures ?? [], day, label),
        [line.board, day, label],
    );

    return (
        <article
            className={`rounded-card px-3.5 py-3 ${active ? 'bg-surface-2 ring-2 ring-accent/40' : 'bg-surface-2'}`}
            aria-current={active ? 'true' : undefined}
        >
            <button
                type="button"
                onClick={onSelect}
                className="flex w-full cursor-pointer items-center gap-2.5 border-0 bg-transparent p-0 text-left text-ink"
            >
                {line.category === 'city' ? (
                    <LineBadge number={line.number} color={line.hex_color} size="sm" />
                ) : (
                    <span aria-hidden="true" className="h-[19px] w-6 flex-none rounded-[5px]" style={{ background: line.hex_color }} />
                )}
                <span className="min-w-0 flex-1 text-[15px] font-bold leading-[1.3]">{name(line)}</span>
                <small className={`flex-none text-xs font-bold ${active ? 'text-accent' : 'text-ink-3'}`}>
                    {active ? t('suburban.onMap') : t('suburban.showOnMap')}
                </small>
            </button>

            <p className="m-0 mt-1.5 text-[13px] font-semibold text-ink-3">
                {line.board ? t('suburban.boardFrom', { stop: name(line.board.location) }) : t('suburban.noTimes')}
                {!line.own && ` · ${t('suburban.passing')}`}
            </p>

            {line.board && (rows.length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                    {rows.map((row, i) => (
                        <span
                            key={`${row.time}-${i}`}
                            className="rounded-lg bg-surface px-2 py-0.5 text-[13.5px] font-bold text-ink-2 tnum"
                        >
                            {row.time}
                            {row.marks.length > 0 && (
                                <sup className="ml-0.5 text-[10px] font-extrabold text-accent">{row.marks.join('')}</sup>
                            )}
                        </span>
                    ))}
                </div>
            ) : (
                <p className="m-0 mt-2 text-[13px] text-ink-3">{t('suburban.noDepartures')}</p>
            ))}

            {legend.length > 0 && (
                <ul className="m-0 mt-2 list-none p-0 text-xs font-medium text-ink-3">
                    {legend.map((item) => (
                        <li key={item.mark}>
                            <sup className="mr-1 text-[10px] font-extrabold text-accent">{item.mark}</sup>
                            {item.text}
                        </li>
                    ))}
                </ul>
            )}
        </article>
    );
};

export default VillageLineCard;
