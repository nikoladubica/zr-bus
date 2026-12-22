export const countdownText = (minutes, now = new Date(), nowLabel = 'Sada', minLabel = 'min') => {
    if (minutes === null || minutes === undefined) return '';
    const m = Math.ceil(minutes);
    if (m <= 0) return nowLabel;
    if (m < 60) return `${m} ${minLabel}`;
    const at = new Date(now.getTime() + m * 60000);
    return `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`;
};
