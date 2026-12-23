import { SegmentedControl } from '../../UI';
import useLanguage from '../../../hooks/useLanguage';
import { clockLabel } from '../../../utils/departures';
import { clockToMinutes, minutesToClock } from '../../../utils/plannerUrl';

const STEP_MIN = 15;
const STEPS = 12;

const TimePanel = ({ mode, at, nowMin, dayLabel, onMode, onAt }) => {
    const { t } = useLanguage();
    const first = Math.ceil((nowMin + 1) / STEP_MIN) * STEP_MIN;
    const steps = Array.from({ length: STEPS }, (_, index) => first + index * STEP_MIN).filter((mins) => mins < 24 * 60);
    const chip = (active) =>
        `tnum h-9 px-3 rounded-[11px] border-0 text-[13.5px] font-bold cursor-pointer ${
            active ? 'bg-ink text-surface' : 'bg-surface-2 text-ink'
        }`;

    return (
        <div className="mt-3 p-3 rounded-[18px] bg-surface border border-hair">
            <SegmentedControl
                value={mode}
                onChange={onMode}
                options={[
                    { value: 'depart', label: t('planner.depart') },
                    { value: 'arrive', label: t('planner.arrive') },
                ]}
            />
            <div className="mt-2.5 flex flex-wrap gap-1.5">
                {mode === 'depart' && (
                    <button type="button" onClick={() => onAt(null)} className={chip(at == null)}>
                        {t('planner.timeNow')}
                    </button>
                )}
                {steps.map((mins) => (
                    <button key={mins} type="button" onClick={() => onAt(mins)} className={chip(at === mins)}>
                        {clockLabel(mins)}
                    </button>
                ))}
            </div>
            <label className="mt-2.5 flex items-center gap-2 text-[13px] font-semibold text-ink-2">
                {t('planner.customTime')}
                <input
                    type="time"
                    value={at != null ? minutesToClock(at) : ''}
                    onChange={(event) => {
                        const mins = clockToMinutes(event.target.value);
                        if (mins != null) onAt(mins);
                    }}
                    className="tnum h-9 px-2 rounded-[10px] border border-hair bg-surface-2 text-ink text-sm font-bold"
                />
            </label>
            <p className="mt-2 mb-0 text-xs font-semibold text-ink-3">{t('planner.today', { day: dayLabel })}</p>
        </div>
    );
};

export default TimePanel;
