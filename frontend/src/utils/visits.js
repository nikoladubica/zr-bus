import { VISITS_API } from './api';
import { realNow } from './appClock';
import { belgradeDate } from './planner/clock';

const LAST_VISIT_KEY = 'zrbus_last_visit';

let sending = false;

// The device remembers its last counted day, so the server only adds one and learns nothing about the visitor.
const countVisit = async () => {
    const isAdmin = /^\/(admin|prijava)/.test(window.location.pathname) || localStorage.getItem('auth_token');
    if (sending || isAdmin || document.visibilityState !== 'visible') return;

    const today = belgradeDate(realNow());
    const last = localStorage.getItem(LAST_VISIT_KEY);
    if (last === today) return;

    sending = true;
    try {
        const response = await fetch(VISITS_API, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ first: !last }),
        });
        if (response.ok) localStorage.setItem(LAST_VISIT_KEY, today);
    } catch {
        // Offline: counted the next time the app is opened.
    } finally {
        sending = false;
    }
};

/** Counts each device once a day, also when the installed app is only brought back from the background. */
export const startVisitCount = () => {
    countVisit();
    document.addEventListener('visibilitychange', countVisit);
};
