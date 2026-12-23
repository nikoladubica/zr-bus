import WhenLabel from './WhenLabel';
import { LineBadge } from '../../UI';
import useLanguage from '../../../hooks/useLanguage';
import { whenText } from '../../../utils/departures';

const DepartureRow = ({ group, nameOf, compact = false }) => {
    const { t } = useLanguage();
    const [first, second] = group.times;

    return (
        <div
            className={`grid grid-cols-[auto_1fr_auto] items-center gap-3 border-b last:border-b-0 ${
                compact ? 'py-2 border-surface-3' : 'py-[11px] px-0.5 border-hair'
            }`}
        >
            <LineBadge number={group.number} color={group.color} size={compact ? 'sm' : 'md'} />
            <div className="min-w-0">
                <div className={`truncate font-bold tracking-[-0.01em] text-ink ${compact ? 'text-sm' : 'text-[15.5px]'}`}>
                    {nameOf(group.destId)}
                </div>
                {!compact && group.viaId != null && (
                    <small className="block truncate text-xs font-medium text-ink-3">
                        {t('home.via', { name: nameOf(group.viaId) })}
                    </small>
                )}
            </div>
            <div className="text-right whitespace-nowrap">
                <WhenLabel until={first.until} mins={first.mins} className={compact ? 'text-base' : 'text-lg'} />
                {second && !compact && (
                    <small className="block text-xs font-semibold text-ink-3 tnum">
                        {t('home.then', { time: whenText(second.until, second.mins, t) })}
                    </small>
                )}
            </div>
        </div>
    );
};

export default DepartureRow;
