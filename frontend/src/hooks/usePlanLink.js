import { useMemo } from 'react';
import { useLocation } from 'react-router';

import useNow from './useNow';
import { realNow } from '../utils/appClock';
import { PLANNER_PATH } from '../utils/plannerUrl';
import useStore from '../store/client/useStore';

// Off the planner there is no URL to read the other end from (phones open stop details on another screen),
// so a recent plan is kept for a while; an old one would bring back a start the user has long left.
const LAST_PLAN_MS = 30 * 60 * 1000;

const usePlanLink = () => {
    const { pathname, search } = useLocation();
    const lastPlan = useStore((state) => state.lastPlan);
    const now = useNow(realNow);
    const recent = lastPlan && now.getTime() - lastPlan.at < LAST_PLAN_MS ? lastPlan.search : '';
    const base = pathname === PLANNER_PATH ? search : recent;

    return useMemo(() => {
        const planLink = (field, param) => {
            const params = new URLSearchParams(base);
            params.set(field, param);
            return { to: `${PLANNER_PATH}?${params}`, state: { pickedField: field } };
        };
        const from = new URLSearchParams(base).get('from');
        return { planLink, hasStart: from != null && from !== 'me' };
    }, [base]);
};

export default usePlanLink;
