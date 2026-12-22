import { Link } from 'react-router';

import { Icon, LineBadge } from '../../UI';
import useLanguage from '../../../hooks/useLanguage';
import { clockLabel } from '../../../utils/departures';

const GuideStationCard = ({ icon, title, fromId, toId, option, state }) => {
    const { t } = useLanguage();
    const lines = option?.legs ?? [];

    let body = <span className="text-[13px] font-semibold text-ink-3">{t('guide.loading')}</span>;
    if (state === 'no_trip') body = <span className="text-[13px] font-semibold text-ink-3">{t('guide.noTrip')}</span>;
    if (option) {
        body = (
            <span className="flex flex-wrap items-center gap-2">
                {lines.map((leg, index) => (
                    <LineBadge key={`${leg.lineId}-${index}`} number={leg.number} color={leg.color} size="sm" />
                ))}
                <span className="text-[13px] font-bold text-ink tnum">
                    {t('guide.tripSummary', { time: clockLabel(option.leave), n: option.dur })}
                </span>
            </span>
        );
    }

    return (
        <div className="flex flex-col gap-2.5 rounded-card border border-hair bg-surface p-3.5">
            <div className="flex items-center gap-2.5">
                <span className="grid h-9 w-9 flex-none place-items-center rounded-[11px] bg-accent-soft text-accent">
                    <Icon name={icon} size={19} />
                </span>
                <span className="min-w-0">
                    <b className="block truncate text-[14.5px] font-extrabold text-ink">{title}</b>
                    <small className="block text-xs font-semibold text-ink-3">{t('guide.toCenter')}</small>
                </span>
            </div>
            {body}
            <Link
                to={`/planer?from=stop:${fromId}&to=stop:${toId}`}
                className="inline-flex items-center gap-0.5 self-start text-[13px] font-bold! text-accent! no-underline"
            >
                {t('guide.openPlan')}
                <Icon name="chev" size={16} />
            </Link>
        </div>
    );
};

export default GuideStationCard;
