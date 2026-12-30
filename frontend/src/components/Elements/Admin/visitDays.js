const format = new Intl.DateTimeFormat('sr-Latn-RS', { timeZone: 'UTC', day: 'numeric', month: 'short' });

/** '2026-12-30' as '30. dec' */
export const dayLabel = (day) => format.format(new Date(`${day}T00:00:00Z`));

export const VISIT_GROUPS = [
    { key: 'visits_under_30s', label: 'Do 30 s' },
    { key: 'visits_under_2m', label: '30 s do 2 min' },
    { key: 'visits_under_10m', label: '2 do 10 min' },
    { key: 'visits_longer', label: 'Duže od 10 min' },
];

const sumOf = (days, key) => days.reduce((total, day) => total + day[key], 0);

/** Visits per length group, and the average seconds one visitor spends per day (null when nothing was measured). */
export const visitTimes = (days) => {
    // Days from before the time was measured have visitors but no time, and would pull the average down.
    const measured = days.filter((day) => day.time_seconds > 0);
    const visitors = sumOf(measured, 'visitors');
    const groups = VISIT_GROUPS.map(({ key, label }) => ({ key, label, visits: sumOf(measured, key) }));
    return {
        average: visitors ? sumOf(measured, 'time_seconds') / visitors : null,
        groups,
        visits: sumOf(groups, 'visits'),
    };
};

/** 95 as '1 min 35 s' */
export const durationLabel = (value) => {
    if (value === null) return '–';
    const seconds = Math.round(value);
    const minutes = Math.floor(seconds / 60);
    return minutes ? `${minutes} min ${seconds % 60} s` : `${seconds} s`;
};
