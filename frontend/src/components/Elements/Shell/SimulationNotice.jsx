import { useEffect, useState } from 'react';

import { Icon } from '../../UI';
import { appNow, setDemoTime } from '../../../utils/appClock';
import { clockLabel, dayTypeOf } from '../../../utils/departures';
import useAppClock from '../../../hooks/useAppClock';
import useBusSimulation from '../../../hooks/useBusSimulation';
import useLanguage from '../../../hooks/useLanguage';
import useStore from '../../../store/client/useStore';

const SHOW_MS = 9000;
const SHOW_OFFER_MS = 20000;
const FADE_MS = 300;
const QUIET_SHARE = 1 / 2;

const NoticeCard = ({ simulation, city3d, onDone }) => {
    const { t } = useLanguage();
    const [leaving, setLeaving] = useState(false);
    const { minute, isDemo } = useAppClock();
    const now = minute * 60;
    const count = simulation.countAt(now);
    const firstBus = !city3d && count === 0 ? simulation.nextStartAfter(now) : null;
    const { busiest } = simulation;
    // At the weekend the boards are empty although buses drive on the map.
    const quiet = busiest && (count <= busiest.count * QUIET_SHARE || dayTypeOf(appNow()) !== 'workday');
    const offerBusiest = quiet && !isDemo && !city3d;

    const showBusiest = () => {
        setDemoTime(busiest.minute);
        onDone();
    };

    const showMs = offerBusiest ? SHOW_OFFER_MS : SHOW_MS;
    useEffect(() => {
        const fade = setTimeout(() => setLeaving(true), showMs);
        const done = setTimeout(onDone, showMs + FADE_MS);
        return () => {
            clearTimeout(fade);
            clearTimeout(done);
        };
    }, [showMs, onDone]);

    return (
        <div
            className={`pointer-events-auto flex items-start gap-2.5 py-2.5 pl-3.5 pr-2 rounded-[14px] bg-notice text-notice-ink shadow-pop transition-opacity duration-300 ${
                leaving ? 'opacity-0' : ''
            }`}
        >
            <Icon name="bus" size={20} className="mt-px flex-none" />
            <div className="flex-1 text-[13.5px] leading-[1.4] font-medium">
                <p className="m-0">
                    <b className="font-extrabold">{t('sim.noticeTitle')}</b> {t('sim.noticeBody')}
                    {firstBus != null && ` ${t('sim.noticeNone', { time: clockLabel(Math.floor(firstBus / 60)) })}`}
                </p>
                {offerBusiest && (
                    <button
                        type="button"
                        onClick={showBusiest}
                        className="mt-2 min-h-9 px-3 py-1.5 leading-tight rounded-[10px] border-0 bg-notice-ink/10 text-notice-ink text-[13px] font-extrabold tnum cursor-pointer"
                    >
                        {t('clock.busiest', { time: clockLabel(busiest.minute) })}
                    </button>
                )}
            </div>
            <button
                type="button"
                aria-label={t('popup.close')}
                onClick={onDone}
                className="grid h-7 w-7 flex-none p-0 place-items-center rounded-lg border-0 bg-transparent text-notice-ink cursor-pointer"
            >
                <Icon name="x" size={16} />
            </button>
        </div>
    );
};

/** Short yellow notice that buses follow the timetable. Its time runs only while nothing covers it. */
const SimulationNotice = ({ covered = false }) => {
    const { simulation } = useBusSimulation();
    const busesShown = useStore((state) => state.busesShown);
    const seen = useStore((state) => state.simNoticeSeen);
    const dismiss = useStore((state) => state.dismissSimNotice);
    const city3d = useStore((state) => state.city3d);
    const busy = useStore((state) => state.locationPrompt || Boolean(state.demoPicking));
    // The map's retry notice matters more, and two notices would hide too much of a phone's map.
    const mapFailing = useStore((state) => state.error || state.stopsError || state.basemapFailed);

    const visible = busesShown && !seen && !busy && !mapFailing && !covered && simulation;

    return (
        <div role="status" className={visible ? 'w-full max-w-[440px]' : 'sr-only'}>
            {visible && <NoticeCard simulation={simulation} city3d={city3d} onDone={dismiss} />}
        </div>
    );
};

export default SimulationNotice;
