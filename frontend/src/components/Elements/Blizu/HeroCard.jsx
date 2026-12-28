import { Icon, LineBadge } from '../../UI';
import useAppClock from '../../../hooks/useAppClock';
import useLanguage from '../../../hooks/useLanguage';
import { LEAD_MIN, useReminders } from '../../../hooks/useReminders';
import { clockLabel } from '../../../utils/departures';

const LEAVE_SCALE_MIN = 10;

const HeroCard = ({ departure, walk, showLeave, fromLabel, nameOf, onGo }) => {
    const { t, fmtNumber } = useLanguage();
    const { isDemo } = useAppClock();
    const { schedule, cancel, isScheduled, permDenied } = useReminders();

    const { number, color, lineId, locationId, destId, viaId, mins, until } = departure;
    const leave = until - walk;
    const hurry = leave <= 0;
    const leaveMins = mins - walk;
    const scheduled = isScheduled(lineId, locationId, leaveMins);
    const pct = hurry ? 100 : Math.max(6, Math.min(100, (leave / LEAVE_SCALE_MIN) * 100));

    const toggleReminder = () => {
        if (scheduled) {
            cancel({ lineId, stopId: locationId, depMins: leaveMins });
            return;
        }
        schedule({
            lineId,
            stopId: locationId,
            depMins: leaveMins,
            title: t('stop.reminderTitle', { n: number }),
            body: t('home.reminderBody', { dest: nameOf(destId), time: clockLabel(mins) }),
        });
    };

    return (
        <section aria-label={t('home.nextBus')} className="mt-3.5 rounded-[22px] bg-hero text-hero-ink px-4 pt-4 pb-3.5 shadow-pop">
            <div className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1">
                <div className="flex items-center gap-3 min-w-0">
                    <LineBadge number={number} color={color} size="lg" />
                    <div className="min-w-0">
                        <div className="text-xs font-bold uppercase tracking-[0.07em] text-white/65">{t('home.nextBus')}</div>
                        <div className="truncate text-[21px] leading-[1.15] font-extrabold tracking-[-0.02em]">
                            {nameOf(destId)}
                        </div>
                        {viaId != null && (
                            <div className="truncate text-[13px] font-medium text-white/65">
                                {t('home.via', { name: nameOf(viaId) })}
                            </div>
                        )}
                    </div>
                </div>
                <div className="text-right">
                    <div
                        aria-live="polite"
                        aria-atomic="true"
                        className={`tnum text-[46px] leading-none font-[850] tracking-[-0.045em] ${
                            until <= 0 ? 'animate-soft-blink' : ''
                        }`}
                    >
                        {until <= 0 && t('time.nowCap')}
                        {until > 0 && until < 60 && (
                            <>
                                {fmtNumber(until)}
                                <span className="ml-[3px] text-[17px] font-bold tracking-normal text-white/70">
                                    {t('time.unitMin')}
                                </span>
                            </>
                        )}
                        {until >= 60 && clockLabel(mins)}
                    </div>
                    <div className="mt-0.5 text-[13px] font-semibold text-white/70 tnum">
                        {t('home.at', { time: clockLabel(mins) })}
                    </div>
                </div>
            </div>

            {fromLabel && <p className="mt-2 mb-0 text-[13px] font-medium text-white/70">{fromLabel}</p>}

            {showLeave && (
                <div className="mt-3 flex items-center gap-2.5 border-t border-white/15 pt-3 text-[14.5px] font-semibold">
                    <Icon name="walk" size={18} />
                    <span className={hurry ? 'text-[#FFB27A]' : ''}>
                        <b className="font-extrabold tnum">
                            {hurry ? t('home.leaveNow') : t('home.leaveIn', { n: leave })}
                        </b>
                    </span>
                    <div className="h-1.5 flex-1 overflow-hidden rounded-[3px] bg-white/15">
                        <i
                            className={`block h-full rounded-[3px] ${hurry ? 'bg-[#FFB27A]' : 'bg-[#7CF0B0]'}`}
                            style={{ width: `${pct}%` }}
                        />
                    </div>
                </div>
            )}

            <div className="mt-3 flex items-center gap-2">
                <button
                    type="button"
                    onClick={() => onGo(departure)}
                    className="flex-1 h-11 border-0 rounded-control bg-white text-[#0E1726] font-extrabold text-[15px] cursor-pointer"
                >
                    {t('home.go')}
                </button>
                <button
                    type="button"
                    aria-label={t(scheduled ? 'stop.cancelReminder' : isDemo ? 'clock.noReminders' : 'home.remindLeave')}
                    aria-pressed={scheduled}
                    disabled={!scheduled && (isDemo || leave <= LEAD_MIN)}
                    onClick={toggleReminder}
                    className={`grid place-items-center w-11 h-11 p-0 border-0 rounded-control cursor-pointer disabled:opacity-40 ${
                        scheduled ? 'bg-white text-[#0E1726]' : 'bg-white/15 text-hero-ink'
                    }`}
                >
                    <Icon name="bell" size={20} />
                </button>
            </div>
            {permDenied && <p className="mt-2 mb-0 text-xs text-[#FFB27A]">{t('stop.notifBlocked')}</p>}
        </section>
    );
};

export default HeroCard;
