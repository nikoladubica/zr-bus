import { Link } from 'react-router';

import { Icon, LineBadge } from '../../UI';
import useLanguage from '../../../hooks/useLanguage';

const cityNumbers = (village) => [
    ...new Map(
        village.lines
            .filter((line) => line.category === 'city')
            .map((line) => [line.number, line.hex_color]),
    ),
];

const VillageList = ({ villages, status, onRetry }) => {
    const { t, local } = useLanguage();

    if (status === 'loading' && villages.length === 0) {
        return <p className="m-0 mt-4 text-sm font-semibold text-ink-3">{t('suburban.loading')}</p>;
    }
    if (status === 'error') {
        return (
            <p className="m-0 mt-4 text-sm font-semibold text-ink-2">
                {t('suburban.error')}{' '}
                {onRetry && (
                    <button type="button" onClick={onRetry} className="cursor-pointer border-0 bg-transparent p-0 font-bold text-accent">
                        {t('home.locRetry')}
                    </button>
                )}
            </p>
        );
    }
    if (villages.length === 0) {
        return <p className="m-0 mt-4 text-sm font-semibold text-ink-3">{t('suburban.empty')}</p>;
    }

    return (
        <ul className="m-0 mt-3 list-none p-0">
            {villages.map((village) => {
                const own = village.lines.find((line) => line.own);
                const numbers = cityNumbers(village);
                return (
                    <li key={village.slug}>
                        <Link
                            to={`/prigradski/${village.slug}`}
                            className="-mx-2.5 grid w-[calc(100%+20px)] grid-cols-[auto_1fr_auto] items-center gap-3 rounded-xl px-2.5 py-[9px] text-ink! no-underline hover:bg-surface-2"
                        >
                            <span
                                aria-hidden="true"
                                className="h-7 w-[34px] flex-none rounded-badge"
                                style={{ background: own?.hex_color ?? numbers[0]?.[1] ?? 'var(--color-surface-2)' }}
                            />
                            <span className="min-w-0 text-sm font-bold leading-[1.3]">
                                <span className="block truncate">{local(village.name)}</span>
                                <small className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-ink-3 tnum">
                                    {village.hasOwnLine && <span>{t('suburban.tripsPerDay', { n: village.workdayTrips })}</span>}
                                    {numbers.length > 0 && (
                                        <span className="inline-flex items-center gap-1">
                                            {village.hasOwnLine ? '·' : t('suburban.byCityLine')}
                                            {numbers.map(([number, color]) => (
                                                <LineBadge key={number} number={number} color={color} size="sm" />
                                            ))}
                                        </span>
                                    )}
                                </small>
                            </span>
                            <Icon name="chev" size={18} className="text-ink-3" />
                        </Link>
                    </li>
                );
            })}
        </ul>
    );
};

export default VillageList;
