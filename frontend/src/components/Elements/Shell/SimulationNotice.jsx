import { useEffect, useState } from 'react';

import { Icon } from '../../UI';
import { clockLabel } from '../../../utils/departures';
import { belgradeSecondOfDay } from '../../../utils/simulation/clock';
import useBusSimulation from '../../../hooks/useBusSimulation';
import useLanguage from '../../../hooks/useLanguage';
import useStore from '../../../store/client/useStore';

const SHOW_MS = 9000;
const FADE_MS = 300;

const NoticeCard = ({ simulation, city3d, onDone }) => {
    const { t } = useLanguage();
    const [leaving, setLeaving] = useState(false);
    const [now] = useState(belgradeSecondOfDay);
    const firstBus = !city3d && simulation.countAt(now) === 0 ? simulation.nextStartAfter(now) : null;

    useEffect(() => {
        const fade = setTimeout(() => setLeaving(true), SHOW_MS);
        const done = setTimeout(onDone, SHOW_MS + FADE_MS);
        return () => {
            clearTimeout(fade);
            clearTimeout(done);
        };
    }, [onDone]);

    return (
        <div
            className={`pointer-events-auto flex items-start gap-2.5 py-2.5 pl-3.5 pr-2 rounded-[14px] bg-notice text-notice-ink shadow-pop transition-opacity duration-300 ${
                leaving ? 'opacity-0' : ''
            }`}
        >
            <Icon name="bus" size={20} className="mt-px flex-none" />
            <p className="m-0 flex-1 text-[13.5px] leading-[1.4] font-medium">
                <b className="font-extrabold">{t('sim.noticeTitle')}</b> {t('sim.noticeBody')}
                {firstBus != null && ` ${t('sim.noticeNone', { time: clockLabel(Math.floor(firstBus / 60)) })}`}
            </p>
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
