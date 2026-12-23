import { countdownText } from '../../utils/countdown';

const Countdown = ({ minutes, seconds, now = new Date(), nowLabel, minLabel, className = '' }) => {
    const total = minutes ?? (seconds === undefined || seconds === null ? null : seconds / 60);
    if (total === null) return null;

    const soon = total <= 3;
    const blink = total <= 0;

    return (
        <span
            className={`tnum font-extrabold ${soon ? 'text-soon' : 'text-ink'} ${blink ? 'animate-soft-blink' : ''} ${className}`}
        >
            {countdownText(total, now, nowLabel, minLabel)}
        </span>
    );
};

export default Countdown;
