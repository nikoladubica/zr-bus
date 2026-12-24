import { useEffect, useMemo } from 'react';

import useTimetable from './useTimetable';
import { toPlannerPlace } from '../utils/tripJourney';
import useStore from '../store/client/useStore';

const useTripPlan = ({ from, to, at, mode, nowMin, day }) => {
    const { status, retry } = useTimetable(day);
    const planner = useStore((state) => state.getPlanner(day));
    const walkGraphStatus = useStore((state) => state.walkGraphStatus);
    const loadWalkGraph = useStore((state) => state.loadWalkGraph);

    const hasTrip = !!from && !!to;
    useEffect(() => {
        if (hasTrip) loadWalkGraph();
    }, [hasTrip, loadWalkGraph]);

    // Wait for the walking graph (or its failure) so options don't reshuffle once real walks arrive.
    const walkReady = walkGraphStatus === 'ready' || walkGraphStatus === 'error';

    const options = useMemo(() => {
        if (!walkReady || !planner?.hasService || !from || !to || from.pending || to.pending) return [];
        if (from.param === to.param) return [];
        return planner.plan(toPlannerPlace(from), toPlannerPlace(to), {
            at: at ?? undefined,
            mode: mode === 'arrive' ? 'arrive' : 'depart',
            now: nowMin,
        });
    }, [walkReady, planner, from, to, at, mode, nowMin]);

    const reason = useMemo(() => {
        if (options.length || !walkReady || !planner?.hasService || !from || !to || from.pending || to.pending) return null;
        if (from.param === to.param) return null;
        return planner.explain(toPlannerPlace(from), toPlannerPlace(to), {
            at: at ?? undefined,
            mode: mode === 'arrive' ? 'arrive' : 'depart',
            now: nowMin,
        });
    }, [options, walkReady, planner, from, to, at, mode, nowMin]);

    let state = 'ready';
    if (status === 'error') state = 'error';
    else if (!planner || !walkReady) state = 'loading';
    else if (!planner.hasService) state = 'no_service';

    return { planner, options, reason, state, retry };
};

export default useTripPlan;
