import { belgradeDayType, belgradeMinuteOfDay } from './planner/clock';

export const FAR_AWAY_M = 5000;
export const FALLBACK_STOP_ID = 104;
export const BOARD_WINDOW_MIN = 60;

// Departures are in Zrenjanin time, whatever the visitor's own time zone is.
export const minuteOfDay = belgradeMinuteOfDay;

export const dayTypeOf = belgradeDayType;

// Aims at noon, so a day of 23 or 25 hours cannot skip or repeat a date.
export const nextDayTypeOf = (date) => dayTypeOf(new Date(date.getTime() + (36 * 60 - minuteOfDay(date)) * 60000));

export const clockLabel = (mins) => {
    const h = Math.floor(mins / 60) % 24;
    return `${String(h).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
};

export const whenText = (until, mins, t) => {
    if (until <= 0) return t('time.nowCap');
    if (until < 60) return t('time.min', { n: until });
    return clockLabel(mins);
};

export const groupDepartures = (departures) => {
    const groups = new Map();
    departures.forEach((departure) => {
        const key = `${departure.number}|${departure.destId}`;
        if (!groups.has(key)) groups.set(key, { key, ...departure, times: [] });
        groups.get(key).times.push(departure);
    });
    return [...groups.values()];
};

export const firstDepartureOf = (timetable, locationIds) => {
    const ids = new Set([].concat(locationIds));
    let first = null;
    Object.values(timetable?.lines ?? {}).forEach((entries) => {
        entries.forEach(([id, times]) => {
            if (ids.has(id) && times.length && (first === null || times[0] < first)) first = times[0];
        });
    });
    return first;
};
