import { belgradeDayType, belgradeMinuteOfDay } from './planner/clock';

const KEY = 'zrbus_demo_time';
const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;

// Session storage: a chosen time must not mislead someone who later opens the app to catch a bus.
const session = typeof sessionStorage !== 'undefined' ? sessionStorage : { getItem: () => null, setItem: () => {}, removeItem: () => {} };

const loadOffset = () => {
    const saved = Number(session.getItem(KEY)) || 0;
    return saved && belgradeDayType(new Date(Date.now() + saved)) === 'workday' ? saved : 0;
};

const listeners = new Set();
// Always whole minutes, so the chosen time and the real one change minute together.
let offset = loadOffset();

const setOffset = (value) => {
    if (value === offset) return;
    offset = value;
    if (offset) session.setItem(KEY, String(offset));
    else session.removeItem(KEY);
    listeners.forEach((listener) => listener());
};

export const realNow = () => new Date();

/** The time the whole app shows: the real one, or the one chosen in the header, which then keeps running. */
export const appNow = () => new Date(Date.now() + offset);

export const isDemoTime = () => offset !== 0;

/** Only weekdays have a timetable, so at the weekend the chosen time is on the next Monday. */
export const setDemoTime = (minute) => {
    const now = Date.now();
    let date = now;
    while (belgradeDayType(new Date(date)) !== 'workday') date += DAY_MS;
    setOffset(date - now + (minute - belgradeMinuteOfDay(new Date(date))) * MINUTE_MS);
};

export const clearDemoTime = () => setOffset(0);

export const subscribeAppClock = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};
