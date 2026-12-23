import useLanguage from '../../../hooks/useLanguage';
import { whenText } from '../../../utils/departures';

const WhenLabel = ({ until, mins, className = '' }) => {
    const { t } = useLanguage();

    return (
        <b
            className={`tnum font-extrabold tracking-[-0.02em] ${until <= 3 ? 'text-soon' : 'text-ink'} ${
                until <= 0 ? 'animate-soft-blink' : ''
            } ${className}`}
        >
            {whenText(until, mins, t)}
        </b>
    );
};

export default WhenLabel;
