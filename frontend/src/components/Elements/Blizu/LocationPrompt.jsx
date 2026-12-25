import { Card, Icon } from '../../UI';
import useLanguage from '../../../hooks/useLanguage';

const LocationPrompt = ({ state, stops, value, onPick, onRetry, onDemo }) => {
    const { t, name } = useLanguage();

    const message = {
        pending: t('home.locPending'),
        denied: t('home.locTitle'),
        outside: t('home.locOutside'),
    }[state];

    const options = [...stops]
        .map((stop) => ({ id: stop.id, label: name(stop.location) }))
        .sort((a, b) => a.label.localeCompare(b.label, 'sr'));

    return (
        <Card className="mb-3.5 flex flex-col gap-3">
            <p className="m-0 text-[15px] font-bold text-ink" role={state === 'pending' ? 'status' : undefined}>
                {message}
            </p>
            {state === 'denied' && (
                <button
                    type="button"
                    onClick={onRetry}
                    className="h-11 border-0 rounded-control bg-accent text-accent-ink font-extrabold text-[15px] cursor-pointer"
                >
                    {t('home.locRetry')}
                </button>
            )}
            {state !== 'pending' && (
                <button
                    type="button"
                    onClick={onDemo}
                    className={`h-11 flex items-center justify-center gap-2 border-0 rounded-control font-extrabold text-[15px] cursor-pointer ${
                        state === 'denied' ? 'bg-surface-2 text-ink' : 'bg-accent text-accent-ink'
                    }`}
                >
                    <Icon name="pin" size={18} />
                    {t('demo.setLong')}
                </button>
            )}
            <label className="flex flex-col gap-1.5">
                <span className="text-[11.5px] font-bold uppercase tracking-[0.09em] text-ink-3">{t('home.pickStop')}</span>
                <select
                    value={value ?? ''}
                    onChange={(event) => onPick(Number(event.target.value))}
                    className="h-11 w-full rounded-control border border-hair bg-surface px-3 text-[15px] font-semibold text-ink"
                >
                    <option value="" disabled>
                        {t('home.pickStop')}
                    </option>
                    {options.map((option) => (
                        <option key={option.id} value={option.id}>
                            {option.label}
                        </option>
                    ))}
                </select>
            </label>
        </Card>
    );
};

export default LocationPrompt;
