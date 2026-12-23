import { useCallback, useEffect } from 'react';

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

    return { timetable, status, retry };
};

export default useTimetable;
