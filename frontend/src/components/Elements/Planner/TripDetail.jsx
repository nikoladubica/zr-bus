import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router';

import LegsStrip from './LegsStrip';
import ReminderButton from './ReminderButton';
import TripActions from './TripActions';
import TripTimeline from './TripTimeline';
import { Icon } from '../../UI';
import useLanguage from '../../../hooks/useLanguage';
import { useReminders } from '../../../hooks/useReminders';
import { clockLabel } from '../../../utils/departures';
import { kreniFromOption } from '../../../utils/kreni';
import { leaveInfo } from '../../../utils/tripJourney';
import useStore from '../../../store/client/useStore';

const REMINDER_LEAD_MIN = 10;

const TripDetail = ({ option, from, to, nowMin, isDesktop, timetable, stopsById, nameOf, onBack, onNotice }) => {
    const { t } = useLanguage();
    const navigate = useNavigate();
    const location = useLocation();
    const setKreni = useStore((state) => state.setKreni);
    const { schedule, cancel, find } = useReminders();

    const firstLeg = option.legs[0];
    const reminderKey = {
        lineId: firstLeg?.lineId ?? 'walk',
        stopId: `${from.param}_${to.param}`,
        depMins: option.leave,
    };
    const reminder = find(reminderKey);
    const alertMin = option.leave - REMINDER_LEAD_MIN;
    const leave = leaveInfo(option, nowMin, t);

    const terminusOf = useCallback(
        (lineId, fallbackId) => {
            const entries = timetable?.lines?.[lineId];
            return nameOf(entries?.length ? entries[entries.length - 1][0] : fallbackId);
        },
        [timetable, nameOf],
    );

    const toggleReminder = async () => {
        if (reminder) {
            if (!(await cancel(reminderKey))) onNotice(t('reminder.cancelFailed'));
            return;
        }
        const result = await schedule({
            ...reminderKey,
            leadMin: REMINDER_LEAD_MIN,
            url: `${location.pathname}${location.search}`,
            title: t('reminder.title', { n: REMINDER_LEAD_MIN }),
            body: firstLeg
                ? t('reminder.body', {
                      leave: clockLabel(option.leave),
                      n: firstLeg.number,
                      time: clockLabel(firstLeg.dep),
                      stop: nameOf(firstLeg.fromLocationId),
                      dest: to.label,
                  })
                : t('reminder.bodyWalk', { leave: clockLabel(option.leave), dest: to.label }),
        });
        if (result === 'blocked') onNotice(t('stop.notifBlocked'));
        else if (result === 'late') onNotice(t('reminder.tooLate', { n: REMINDER_LEAD_MIN }));
        else if (result === 'unavailable') onNotice(t('reminder.unavailable'));
        else if (result !== 'ok') onNotice(t('reminder.failed'));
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
                onGo={go}
                onShare={share}
            >
                <ReminderButton
                    reminder={reminder}
                    lead={REMINDER_LEAD_MIN}
                    alertTime={clockLabel(Math.max(0, alertMin))}
                    leaveTime={clockLabel(option.leave)}
                    tooLate={alertMin <= nowMin}
                    onToggle={toggleReminder}
                />
            </TripActions>
            <TripTimeline option={option} from={from} to={to} nowMin={nowMin} nameOf={nameOf} terminusOf={terminusOf} />
        </div>
    );
};

export default TripDetail;
