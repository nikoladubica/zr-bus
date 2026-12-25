import { useCallback, useEffect } from 'react';

import useRetry from './useRetry';
import useStore from '../store/client/useStore';

const useTimetable = (day) => {
    const timetable = useStore((state) => (day ? state.timetables[day] : null)) ?? null;
    const status = useStore((state) => (day ? state.timetableStatus[day] : null)) ?? 'idle';
    const fetchTimetable = useStore((state) => state.fetchTimetable);

    useEffect(() => {
        if (day) fetchTimetable(day);
    }, [day, fetchTimetable]);

    const retry = useCallback(() => {
        if (day) fetchTimetable(day);
    }, [day, fetchTimetable]);

    useRetry(Boolean(day) && !timetable, retry);

    return { timetable, status, retry };
};

export default useTimetable;
