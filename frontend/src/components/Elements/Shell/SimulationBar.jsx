import { useCallback, useSyncExternalStore } from 'react';

import { Icon } from '../../UI';
import { clockLabel } from '../../../utils/departures';
import { simClock } from '../../../utils/simulation/clock';
import useBusSimulation from '../../../hooks/useBusSimulation';
import useLanguage from '../../../hooks/useLanguage';
import useSimClockValue from '../../../hooks/useSimClockValue';

const SPEEDS = [1, 10, 60];
const LAST_MINUTE = 24 * 60 - 1;

const button = 'h-9 rounded-[10px] border-0 text-[13px] font-extrabold cursor-pointer';

const minuteOf = (seconds) => Math.floor(seconds / 60);

const SimulationBar = () => {
    const { t } = useLanguage();
    const { simulation, status, retry } = useBusSimulation();
    const { playing, speed } = useSyncExternalStore(simClock.subscribe, simClock.getState, simClock.getState);
    const minute = useSimClockValue(minuteOf);
    const count = useSimClockValue(useCallback((time) => simulation?.countAt(time) ?? 0, [simulation]));

    const time = clockLabel(minute);
    const nextStart = simulation && count === 0 ? simulation.nextStartAfter(minute * 60) : null;

    return (
        <section
            aria-label={t('sim.label')}
            className="pointer-events-auto w-full max-w-[440px] px-3.5 pt-2.5 pb-3 bg-surface rounded-[16px] shadow-pop"
        >
            <div className="flex items-center gap-2">
                <button
                    type="button"
                    aria-label={t(playing ? 'sim.pause' : 'sim.play')}
                    onClick={() => simClock.setPlaying(!playing)}
                    className={`${button} w-9 flex-none grid place-items-center p-0 bg-accent text-accent-ink`}
                >
                    <Icon name={playing ? 'pause' : 'play'} size={18} />
                </button>
                <span className="w-[62px] text-[22px] leading-none font-extrabold tracking-[-0.02em] tnum">{time}</span>
                <div role="group" aria-label={t('sim.speed')} className="ml-auto flex gap-0.5 p-[3px] rounded-xl bg-surface-2">
                    {SPEEDS.map((value) => (
                        <button
                            key={value}
                            type="button"
                            aria-pressed={speed === value}
                            onClick={() => simClock.setSpeed(value)}
                            className={`h-[30px] px-2.5 rounded-[9px] border-0 text-[13px] font-extrabold cursor-pointer tnum ${
                                speed === value ? 'bg-surface text-ink shadow-pop-sm' : 'bg-transparent text-ink-2'
                            }`}
                        >
                            {value}×
                        </button>
                    ))}
                </div>
                <button type="button" onClick={simClock.goToNow} className={`${button} px-3 bg-surface-2 text-ink`}>
                    {t('time.nowCap')}
                </button>
            </div>

            <input
                type="range"
                min={0}
                max={LAST_MINUTE}
                step={1}
                value={minute}
                aria-label={t('sim.timeOfDay')}
                aria-valuetext={time}
                onChange={(event) => simClock.seek(Number(event.target.value) * 60)}
                className="block w-full h-5 mt-2 mb-1 accent-accent cursor-pointer"
            />

            <div className="flex min-h-5 items-center justify-between gap-3 text-[12.5px] font-semibold text-ink-2">
                <span className="whitespace-nowrap">{t('home.scheduled')} · {t('day.workday')}</span>
                {status === 'error' ? (
                    <button type="button" onClick={retry} className="border-0 bg-transparent p-0 text-[12.5px] font-bold text-accent cursor-pointer">
                        {t('sim.loadError')}
                    </button>
                ) : !simulation ? (
                    <span className="text-ink-3">{t('common.loading')}</span>
                ) : count > 0 ? (
                    <span className="whitespace-nowrap tnum">{t('sim.busCount', { n: count })}</span>
                ) : nextStart != null ? (
                    <button
                        type="button"
                        onClick={() => simClock.seek(nextStart)}
                        className="border-0 bg-transparent p-0 text-[12.5px] font-bold text-accent cursor-pointer whitespace-nowrap"
                    >
                        {t('sim.jumpToNext', { time: clockLabel(minuteOf(nextStart)) })}
                    </button>
                ) : null}
            </div>
            {simulation && count === 0 && (
                <p className="m-0 mt-1 text-[12.5px] font-semibold text-ink-3">{t('sim.none')}</p>
            )}
        </section>
    );
};

export default SimulationBar;
