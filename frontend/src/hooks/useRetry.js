import { useCallback, useEffect, useRef, useState } from 'react';

const FIRST_DELAY_MS = 2000;
const MAX_DELAY_MS = 60000;

// While `active`, runs `attempt` with growing pauses, and at once when the connection returns. Stops when `active` turns false.
const useRetry = (active, attempt) => {
    const [tries, setTries] = useState(0);
    const attemptRef = useRef(attempt);
    const runRef = useRef(null);

    useEffect(() => {
        attemptRef.current = attempt;
    }, [attempt]);

    useEffect(() => {
        if (!active) return undefined;
        let timer = null;
        let running = false;
        let stopped = false;
        let count = 0;

        const schedule = () => {
            timer = setTimeout(run, Math.min(FIRST_DELAY_MS * 2 ** count, MAX_DELAY_MS));
        };
        const run = async () => {
            if (running || stopped) return;
            clearTimeout(timer);
            running = true;
            try {
                await attemptRef.current();
            } finally {
                running = false;
                if (!stopped) {
                    count += 1;
                    setTries(count);
                    schedule();
                }
            }
        };

        runRef.current = run;
        schedule();
        window.addEventListener('online', run);
        return () => {
            stopped = true;
            runRef.current = null;
            clearTimeout(timer);
            window.removeEventListener('online', run);
            setTries(0);
        };
    }, [active]);

    const retryNow = useCallback(() => runRef.current?.(), []);

    return { tries, retryNow };
};

export default useRetry;
