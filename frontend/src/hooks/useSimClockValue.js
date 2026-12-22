import { useCallback, useSyncExternalStore } from 'react';

import { simClock } from '../utils/simulation/clock';

const TICK_MS = 200;

const subscribe = (onChange) => {
    const unsubscribe = simClock.subscribe(onChange);
    const interval = setInterval(onChange, TICK_MS);
    return () => {
        unsubscribe();
        clearInterval(interval);
    };
};

/** `select(seconds)` must return a primitive; the component only re-renders when it changes. */
const useSimClockValue = (select) => {
    const read = useCallback(() => select(simClock.time()), [select]);
    return useSyncExternalStore(subscribe, read, read);
};

export default useSimClockValue;
