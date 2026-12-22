const BELGRADE = 'Europe/Belgrade';

const partsOf = (date) => {
    const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: BELGRADE,
        weekday: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
    }).formatToParts(date);
    const read = (type) => parts.find((part) => part.type === type)?.value;
    return { weekday: read('weekday'), hour: Number(read('hour')), minute: Number(read('minute')) };
};

export const belgradeDayType = (date = new Date()) => {
    const { weekday } = partsOf(date);
    if (weekday === 'Sun') return 'sunday';
    if (weekday === 'Sat') return 'saturday';
    return 'workday';
};

export const belgradeMinuteOfDay = (date = new Date()) => {
    const { hour, minute } = partsOf(date);
    return hour * 60 + minute;
};
