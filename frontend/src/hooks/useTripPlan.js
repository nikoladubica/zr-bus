import { useMemo } from 'react';

import useTimetable from './useTimetable';
import { toPlannerPlace } from '../utils/tripJourney';
import useStore from '../store/client/useStore';

const useTripPlan = ({ from, to, at, mode, nowMin, day }) => {
    const { status, retry } = useTimetable(day);
    const planner = useStore((state) => state.getPlanner(day));

    const options = useMemo(() => {
        if (!planner?.hasService || !from || !to || from.pending || to.pending) return [];
        if (from.param === to.param) return [];
        return planner.plan(toPlannerPlace(from), toPlannerPlace(to), {
            at: at ?? undefined,
            mode: mode === 'arrive' ? 'arrive' : 'depart',
            now: nowMin,
        });
    }, [planner, from, to, at, mode, nowMin]);

    let state = 'ready';
    if (status === 'error') state = 'error';
    else if (!planner) state = 'loading';
    else if (!planner.hasService) state = 'no_service';

    return { planner, options, state, retry };
};

export default useTripPlan;
