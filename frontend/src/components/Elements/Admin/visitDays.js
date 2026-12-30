const format = new Intl.DateTimeFormat('sr-Latn-RS', { timeZone: 'UTC', day: 'numeric', month: 'short' });

/** '2026-12-30' as '30. dec' */
export const dayLabel = (day) => format.format(new Date(`${day}T00:00:00Z`));
