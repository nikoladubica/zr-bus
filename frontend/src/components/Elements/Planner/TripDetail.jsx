import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router';

import LegsStrip from './LegsStrip';
import TripActions from './TripActions';
import TripTimeline from './TripTimeline';
import { Icon } from '../../UI';
import useLanguage from '../../../hooks/useLanguage';
import { useReminders } from '../../../hooks/useReminders';
import { isDemoTime } from '../../../utils/appClock';
import { clockLabel } from '../../../utils/departures';
import { kreniFromOption } from '../../../utils/kreni';
import { leaveInfo } from '../../../utils/tripJourney';
import useStore from '../../../store/client/useStore';

const REMINDER_LEAD_MIN = 2;

const TripDetail = ({ option, from, to, nowMin, isDesktop, timetable, stopsById, nameOf, onBack, onNotice }) => {
    const { t } = useLanguage();
    const navigate = useNavigate();
    const location = useLocation();
    const setKreni = useStore((state) => state.setKreni);
    const { schedule, cancel, isScheduled, permDenied } = useReminders();

    const firstLeg = option.legs[0];
    const reminderLine = firstLeg?.lineId ?? 'walk';
    const reminderStop = from.param;
    const reminded = isScheduled(reminderLine, reminderStop, option.leave);
    const reminderMins = Math.max(nowMin, option.leave - REMINDER_LEAD_MIN);
    const leave = leaveInfo(option, nowMin, t);

    const terminusOf = useCallback(
        (lineId, fallbackId) => {
            const entries = timetable?.lines?.[lineId];
            return nameOf(entries?.length ? entries[entries.length - 1][0] : fallbackId);
        },
        [timetable, nameOf],
    );

    const toggleReminder = async () => {
        const key = { lineId: reminderLine, stopId: reminderStop, depMins: option.leave };
        if (reminded) {
            cancel(key);
            return;
        }
        if (isDemoTime()) {
            onNotice(t('clock.noReminders'));
            return;
        }
        const ok = await schedule({
            ...key,
            leadMin: REMINDER_LEAD_MIN,
            title: t('planner.reminderTitle'),
            body: firstLeg
                ? t('planner.reminderBody', { n: firstLeg.number, time: clockLabel(firstLeg.dep), stop: nameOf(firstLeg.fromLocationId) })
                : t('planner.reminderBodyWalk', { dest: to.label }),
        });
        if (!ok) onNotice(Notification.permission === 'denied' || permDenied ? t('stop.notifBlocked') : t('planner.reminderTooLate'));
    };

    const share = async () => {
        const url = window.location.href;
        const title = t('planner.shareTitle', { from: from.label, to: to.label });
        try {
            if (navigator.share) {
                await navigator.share({ title, url });
                return;
            }
            await navigator.clipboard.writeText(url);
            onNotice(t('planner.shareCopied'));
        } catch (error) {
            if (error?.name !== 'AbortError') onNotice(t('planner.shareFailed'));
        }
    };

    const go = () => {
        if (isDesktop) {
            share();
            return;
        }
        const kreni = kreniFromOption(option, stopsById, `${location.pathname}${location.search}`);
        if (!kreni) {
            onNotice(t('planner.goWalkOnly'));
            return;
        }
        setKreni(kreni);
        navigate('/kreni');
    };

    return (
        <div className="mt-3">
            {onBack && (
                <button
                    type="button"
                    onClick={onBack}
                    className="inline-flex items-center gap-1 h-8 pr-2.5 pl-1 rounded-[10px] border-0 bg-transparent text-sm font-bold text-accent cursor-pointer"
                >
                    <Icon name="back" size={16} />
                    {t('planner.allOptions')}
                </button>
            )}
            <div className="mt-2 flex items-center gap-2">
                <span className="tnum text-[25px] leading-none font-[850] tracking-[-0.035em] text-ink">
                    {option.dur}
                    <small className="ml-[3px] text-sm font-bold tracking-normal text-ink-2">{t('time.unitMin')}</small>
                </span>
                <span className="tnum ml-auto text-sm font-bold text-ink-2">
                    {clockLabel(option.leave)} → {clockLabel(option.arr)}
                </span>
            </div>
            <LegsStrip option={option} />
            <TripActions
                isDesktop={isDesktop}
                leaveText={leave.text}
                reminded={reminded}
                reminderTime={clockLabel(reminderMins)}
                onGo={go}
                onRemind={toggleReminder}
                onShare={share}
            />
            <TripTimeline option={option} from={from} to={to} nowMin={nowMin} nameOf={nameOf} terminusOf={terminusOf} />
        </div>
    );
};

export default TripDetail;
