import { useSyncExternalStore } from 'react';

import { appNow, isDemoTime, subscribeAppClock } from '../utils/appClock';
import { belgradeMinuteOfDay } from '../utils/planner/clock';

const TICK_MS = 1000;

const subscribe = (onChange) => {
    const unsubscribe = subscribeAppClock(onChange);
    const interval = setInterval(onChange, TICK_MS);
    return () => {
        unsubscribe();
        clearInterval(interval);
    };
};

const readMinute = () => belgradeMinuteOfDay(appNow());

/** Minute of the day the app shows (null while prerendering) and whether the visitor chose it. */
const useAppClock = () => {
    const minute = useSyncExternalStore(subscribe, readMinute, () => null);
    const isDemo = useSyncExternalStore(subscribeAppClock, isDemoTime, () => false);
    return { minute, isDemo };
};

export default useAppClock;
