import { startTransition, useEffect, useState } from 'react';

import { appNow, subscribeAppClock } from '../utils/appClock';

const INTERVAL_MS = 15000;

/** The app's time, or the device's with `useNow(realNow)`. */
const useNow = (read = appNow) => {
    const [now, setNow] = useState(read);

    useEffect(() => {
        const tick = () => setNow(read());
        let interval;
        const timeout = setTimeout(() => {
            tick();
            interval = setInterval(tick, INTERVAL_MS);
        }, 60000 - (Date.now() % 60000) + 50);

        document.addEventListener('visibilitychange', tick);
        // Dragging the time slider must stay smooth while boards and trips are recalculated.
        const unsubscribe = subscribeAppClock(() => startTransition(tick));
        return () => {
            clearTimeout(timeout);
            clearInterval(interval);
            document.removeEventListener('visibilitychange', tick);
            unsubscribe();
        };
    }, [read]);

    return now;
};

export default useNow;
