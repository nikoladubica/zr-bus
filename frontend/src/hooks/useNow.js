import { useEffect, useState } from 'react';

const useNow = (intervalMs = 15000) => {
    const [now, setNow] = useState(() => new Date());

    useEffect(() => {
        const tick = () => setNow(new Date());
        let interval;
        const timeout = setTimeout(() => {
            tick();
            interval = setInterval(tick, intervalMs);
        }, 60000 - (Date.now() % 60000) + 50);

        document.addEventListener('visibilitychange', tick);
        return () => {
            clearTimeout(timeout);
            clearInterval(interval);
            document.removeEventListener('visibilitychange', tick);
        };
    }, [intervalMs]);

    return now;
};

export default useNow;
