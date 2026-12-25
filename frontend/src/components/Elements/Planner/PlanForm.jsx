import { useEffect, useRef } from 'react';

import { Icon, TimeChip } from '../../UI';
import useLanguage from '../../../hooks/useLanguage';

const Row = ({ field, place, editing, pickedKey, query, onQuery, onOpen, onClose }) => {
    const { t } = useLanguage();
    const rowRef = useRef(null);
    const inputRef = useRef(null);

    useEffect(() => {
        if (editing) inputRef.current?.focus();
    }, [editing]);

    useEffect(() => {
        if (pickedKey) rowRef.current?.scrollIntoView({ block: 'nearest' });
    }, [pickedKey]);

    const dot =
        field === 'to'
            ? 'w-3 h-3 rotate-45 rounded-[3px] bg-ink'
            : place?.kind === 'me'
              ? 'w-3.5 h-3.5 rounded-full bg-accent border-[3px] border-surface ring-2 ring-accent'
              : 'w-3.5 h-3.5 rounded-full border-4 border-ink bg-surface';

    return (
        <div
            ref={rowRef}
            role="button"
            tabIndex={editing ? -1 : 0}
            onClick={onOpen}
            onKeyDown={(event) => {
                if (!editing && (event.key === 'Enter' || event.key === ' ')) onOpen();
            }}
            className={`relative isolate scroll-my-24 flex items-center gap-3 min-h-[52px] px-3 rounded-[14px] cursor-text ${editing ? 'bg-surface' : ''}`}
        >
            {pickedKey && (
                <span
                    key={pickedKey}
                    aria-hidden="true"
                    className="absolute inset-0 -z-10 rounded-[14px] bg-accent-soft ring-2 ring-inset ring-accent pointer-events-none animate-pick-flash"
                />
            )}
            <span className="w-4 flex-none grid place-items-center">
                <span className={dot} />
            </span>
            <span className="flex-1 min-w-0 flex flex-col">
                <small className="text-[11px] font-bold uppercase tracking-[0.07em] text-ink-3">{t(`planner.${field}`)}</small>
                {editing ? (
                    <input
                        ref={inputRef}
                        value={query}
                        onChange={(event) => onQuery(event.target.value)}
                        placeholder={t(field === 'from' ? 'planner.fromPlaceholder' : 'planner.toPlaceholder')}
                        aria-label={t(`planner.${field}`)}
                        autoComplete="off"
                        spellCheck={false}
                        className="w-full p-0 border-0 bg-transparent outline-none text-[16px] font-bold text-ink placeholder:text-ink-3 placeholder:font-medium"
                    />
                ) : (
                    <span className={`truncate text-[16px] font-bold ${place ? 'text-ink' : 'text-ink-3 font-medium'}`}>
                        {place?.label ?? t('planner.toPlaceholder')}
                    </span>
                )}
            </span>
            {editing && (
                <button
                    type="button"
                    aria-label={t('planner.closeField')}
                    onClick={(event) => {
                        event.stopPropagation();
                        onClose();
                    }}
                    className="w-8 h-8 p-0 grid place-items-center rounded-full border-0 bg-surface-2 text-ink-2 cursor-pointer"
                >
                    <Icon name="x" size={16} />
                </button>
            )}
        </div>
    );
};

const PlanForm = ({ from, to, field, picked, query, timeLabel, timeOpen, onQuery, onField, onSwap, onTime }) => {
    const { t } = useLanguage();

    return (
        <div>
            <div className="relative p-1 rounded-[18px] bg-surface-2">
                <Row
                    field="from"
                    place={from}
                    editing={field === 'from'}
                    pickedKey={picked?.field === 'from' ? picked.key : null}
                    query={query}
                    onQuery={onQuery}
                    onOpen={() => onField('from')}
                    onClose={() => onField(null)}
                />
                <div className="mx-3 ml-[34px] h-px bg-hair" />
                <Row
                    field="to"
                    place={to}
                    editing={field === 'to'}
                    pickedKey={picked?.field === 'to' ? picked.key : null}
                    query={query}
                    onQuery={onQuery}
                    onOpen={() => onField('to')}
                    onClose={() => onField(null)}
                />
                <button
                    type="button"
                    aria-label={t('planner.swap')}
                    onClick={onSwap}
                    disabled={!to}
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 p-0 grid place-items-center rounded-full border border-hair bg-surface text-ink-2 shadow-pop-sm cursor-pointer disabled:opacity-40"
                    style={field ? { display: 'none' } : undefined}
                >
                    <Icon name="swapv" size={18} />
                </button>
            </div>
            <div className="mt-2.5">
                <TimeChip icon="clock" flat active={timeOpen} onClick={onTime}>
                    {timeLabel}
                    <Icon name={timeOpen ? 'chevUp' : 'chevDown'} size={14} />
                </TimeChip>
            </div>
        </div>
    );
};

export default PlanForm;
