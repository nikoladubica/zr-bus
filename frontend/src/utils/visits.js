import { VISITS_API, VISIT_TIME } from './api';
import { realNow } from './appClock';
import { belgradeDate } from './planner/clock';

const LAST_VISIT_KEY = 'zrbus_last_visit';

// People switch between apps all the time, so a short break does not end a visit.
const BREAK_MS = 30 * 60 * 1000;

let sending = false;

const isAdmin = () => /^\/(admin|prijava)/.test(window.location.pathname) || localStorage.getItem('auth_token');

// The device remembers its last counted day, so the server only adds one and learns nothing about the visitor.
const countVisit = async () => {
    if (sending || isAdmin() || document.visibilityState !== 'visible') return;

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

// Kept only in memory, never on the device: `ms` on screen so far and the `counted` seconds the server already has.
const emptyVisit = (day) => ({ day, ms: 0, counted: 0, leftAt: 0 });
let visit = emptyVisit(null);
let shownAt = null;
let sendingTime = false;

const sendTime = async () => {
    const current = visit;
    const seconds = Math.round(current.ms / 1000);
    if (sendingTime || seconds <= current.counted) return;

    sendingTime = true;
    try {
        const response = await fetch(VISIT_TIME, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ seconds, counted: current.counted }),
            // Lets the request finish after the page is closed.
            keepalive: true,
        });
        if (response.ok) current.counted = seconds;
    } catch {
        // Offline: sent with the rest of the visit, if it goes on.
    } finally {
        sendingTime = false;
    }
};

const startTime = () => {
    if (document.visibilityState === 'visible') shownAt ??= performance.now();
};

const stopTime = () => {
    if (shownAt === null) return;

    const shownMs = performance.now() - shownAt;
    shownAt = null;
    if (isAdmin()) return;

    const now = realNow();
    const today = belgradeDate(now);
    const wasAway = now.getTime() - shownMs - visit.leftAt > BREAK_MS;
    // The totals are per day, so a visit never continues into the next one.
    if (wasAway || visit.day !== today) visit = emptyVisit(today);
    visit.ms += shownMs;
    visit.leftAt = now.getTime();
    sendTime();
};

/**
 * Counts each device once a day, also when the installed app is only brought back from the background,
 * and adds up how long the app is on screen.
 */
export const startVisitCount = () => {
    countVisit();
    startTime();
    document.addEventListener('visibilitychange', () => {
        countVisit();
        if (document.visibilityState === 'visible') startTime();
        else stopTime();
    });
    // Leaving by a link does not always fire visibilitychange, and Back can restore the page without it.
    window.addEventListener('pagehide', stopTime);
    window.addEventListener('pageshow', startTime);
};
