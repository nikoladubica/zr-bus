import { useEffect, useRef, useState } from 'react';

import useAppClock from '../../../hooks/useAppClock';
import useBusSimulation from '../../../hooks/useBusSimulation';
import useLanguage from '../../../hooks/useLanguage';
import { clearDemoTime, setDemoTime } from '../../../utils/appClock';
import { clockLabel } from '../../../utils/departures';
import useStore from '../../../store/client/useStore';

const LAST_MINUTE = 24 * 60 - 1;

const VARIANTS = {
    bar: { root: 'relative', button: 'h-10 px-3 rounded-xl text-[15px]', panel: 'right-0 w-[320px]' },
    // On phones the panel spans the whole top row, which is the positioned parent.
    floating: {
        root: '',
        button: 'h-[52px] px-3 rounded-[17px] text-[15px] shadow-pop',
        panel: 'left-0 right-0',
    },
};

const wideButton = 'w-full h-11 border-0 rounded-control text-[14.5px] font-extrabold cursor-pointer tnum';

const TimePanel = ({ minute, isDemo, onClose, className }) => {
    const { t } = useLanguage();
    const { simulation } = useBusSimulation();
    const busesShown = useStore((state) => state.busesShown);
    const toggleBuses = useStore((state) => state.toggleBuses);
    const sliderRef = useRef(null);

    useEffect(() => {
        sliderRef.current?.focus({ preventScroll: true });
    }, []);

    const time = clockLabel(minute);
    const busiest = simulation?.busiest;

    const showBusiest = () => {
        if (!busesShown) toggleBuses();
        setDemoTime(busiest.minute);
        onClose();
    };

    const reset = () => {
        clearDemoTime();
        onClose();
    };

    return (
        <div
            role="dialog"
            aria-label={t('clock.title')}
            className={`absolute top-full mt-2 z-[1100] p-4 rounded-2xl border border-hair bg-surface text-ink shadow-pop ${className}`}
        >
            <div className="text-[11px] font-bold tracking-widest uppercase text-ink-3">{t('clock.title')}</div>
            <div className="mt-2 flex items-baseline justify-between gap-3">
                <span className="text-[34px] leading-none font-[850] tracking-[-0.03em] tnum">{time}</span>
                {simulation && (
                    <span className="text-[13px] font-semibold text-ink-2 tnum">
                        {t('sim.busCount', { n: simulation.countAt(minute * 60) })}
                    </span>
                )}
            </div>
            <input
                ref={sliderRef}
                type="range"
                min={0}
                max={LAST_MINUTE}
                step={1}
                value={minute}
                aria-label={t('sim.timeOfDay')}
                aria-valuetext={time}
                onChange={(event) => setDemoTime(Number(event.target.value))}
                className="block w-full h-6 mt-3 mb-1 accent-accent cursor-pointer"
            />
            <p className="m-0 text-[13px] leading-[1.4] font-medium text-ink-2">
                {t(isDemo ? 'clock.demoBody' : 'clock.body')}
            </p>
            <div className="mt-3 flex flex-col gap-2">
                {busiest && (
                    <button type="button" onClick={showBusiest} className={`${wideButton} bg-accent text-accent-ink`}>
                        {t('clock.busiest', { time: clockLabel(busiest.minute) })}
                    </button>
                )}
                {isDemo && (
                    <button type="button" onClick={reset} className={`${wideButton} bg-surface-2 text-ink`}>
                        {t('clock.reset')}
                    </button>
                )}
            </div>
        </div>
    );
};

/** The app's clock. Yellow while it shows a time the visitor chose instead of the real one. */
const TimeSwitch = ({ variant = 'bar' }) => {
    const { t } = useLanguage();
    const { minute, isDemo } = useAppClock();
    const [open, setOpen] = useState(false);
    const rootRef = useRef(null);
    const buttonRef = useRef(null);
    const style = VARIANTS[variant];

    useEffect(() => {
        if (!open) return undefined;
        const onPointerDown = (event) => {
            if (!rootRef.current?.contains(event.target)) setOpen(false);
        };
        const onKeyDown = (event) => {
            if (event.key !== 'Escape') return;
            setOpen(false);
            buttonRef.current?.focus();
        };
        document.addEventListener('pointerdown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('pointerdown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [open]);

    const close = () => {
        setOpen(false);
        buttonRef.current?.focus();
    };

    const time = minute == null ? '--:--' : clockLabel(minute);

    return (
        <div ref={rootRef} className={style.root}>
            <button
                ref={buttonRef}
                type="button"
                aria-haspopup="dialog"
                aria-expanded={open}
                aria-label={t(isDemo ? 'clock.openDemo' : 'clock.open', { time })}
                title={t(isDemo ? 'clock.openDemo' : 'clock.open', { time })}
                onClick={() => setOpen((value) => !value)}
                className={`flex-none border-0 font-extrabold tracking-[-0.01em] tnum cursor-pointer ${style.button} ${
                    isDemo ? 'bg-notice text-notice-ink' : variant === 'floating' ? 'bg-surface text-ink' : 'bg-surface-2 text-ink'
                }`}
            >
                {time}
            </button>
            {open && minute != null && (
                <TimePanel minute={minute} isDemo={isDemo} onClose={close} className={style.panel} />
            )}
        </div>
    );
};

export default TimeSwitch;
