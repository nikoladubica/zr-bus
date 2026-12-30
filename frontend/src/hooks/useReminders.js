import { useCallback, useState, useSyncExternalStore } from 'react';

import useLanguage from './useLanguage';
import { isPwaInstalled } from './usePwaInstall';
import { appNow, isDemoTime, subscribeAppClock } from '../utils/appClock';
import { belgradeMinuteOfDay } from '../utils/planner/clock';
import {
    addReminder,
    getReminders,
    notificationSupport,
    removeReminder,
    subscribeReminders,
} from '../utils/reminders';

export const LEAD_MIN = 5;

const MINUTE_MS = 60 * 1000;
const NONE = {};

const PROBLEMS = {
    blocked: 'stop.notifBlocked',
    unavailable: 'reminder.unavailable',
    failed: 'reminder.failed',
};

// Trial reminders follow the chosen time, so they mean nothing once that time changes.
subscribeAppClock(() => {
    Object.entries(getReminders()).forEach(([tag, entry]) => {
        if (entry.demo) removeReminder(tag);
    });
});

const makeTag = ({ lineId, stopId, depMins }) =>
    `zrbus_${lineId}_${stopId}_${depMins}${isDemoTime() ? '_demo' : ''}`;

/** Reminders `leadMin` minutes before `depMins`, in the app's time. */
export const useReminders = () => {
    const { t } = useLanguage();
    const reminders = useSyncExternalStore(subscribeReminders, getReminders, () => NONE);
    const [problem, setProblem] = useState(null);

    /** Resolves to 'ok', 'late', 'blocked', 'unavailable', 'unsupported' or 'failed'. */
    const schedule = useCallback(
        async ({ title, body, url = '/', leadMin = LEAD_MIN, ...key }) => {
            if (notificationSupport() !== 'ok') return 'unsupported';
            const delayMin = key.depMins - leadMin - belgradeMinuteOfDay(appNow());
            if (delayMin <= 0) return 'late';

            const demo = isDemoTime();
            const fireAt = (Math.floor(Date.now() / MINUTE_MS) + delayMin) * MINUTE_MS;
            const result = await addReminder(makeTag(key), {
                title: demo ? t('reminder.demoTitle', { title }) : title,
                body,
                url,
                demo,
                highAlert: isPwaInstalled(),
                fireAt,
                expiresAt: fireAt + leadMin * MINUTE_MS,
            });
            setProblem(PROBLEMS[result] ?? null);
            return result;
        },
        [t],
    );

    const cancel = useCallback((key) => removeReminder(makeTag(key)), []);

    /** The pending reminder, or null once it has fired. */
    const find = useCallback(
        (key) => {
            const entry = reminders[makeTag(key)];
            return entry && entry.fireAt > Date.now() ? entry : null;
        },
        [reminders],
    );

    const isScheduled = useCallback((lineId, stopId, depMins) => !!find({ lineId, stopId, depMins }), [find]);

    /** problem: translation key of why the last reminder was not set, or null. */
    return { schedule, cancel, find, isScheduled, problem };
};
