import { LineBadge } from '../../UI';
import useLanguage from '../../../hooks/useLanguage';

const LineLadder = ({ color, rows, onSelect, onHover }) => {
    const { t, name } = useLanguage();

    return (
        <ol className="relative m-0 mt-4 list-none p-0" style={{ '--lc': color }}>
            <span
                aria-hidden="true"
                className="absolute left-[11px] top-3.5 bottom-3.5 w-1.5 rounded-[3px]"
                style={{ background: color }}
            />
            {rows.map((row) => (
                <li key={row.key}>
                    <button
                        type="button"
                        onClick={() => onSelect(row.stop.id)}
                        onMouseEnter={() => onHover(row.stop.id)}
                        onMouseLeave={() => onHover(null)}
                        onFocus={() => onHover(row.stop.id)}
                        onBlur={() => onHover(null)}
                        className="relative grid w-full cursor-pointer grid-cols-[28px_1fr_auto] items-center gap-2.5 rounded-[10px] border-0 bg-transparent py-[7px] pr-2 pl-0 text-left text-ink hover:bg-surface-2"
                    >
                        <span
                            aria-hidden="true"
                            className={`z-[1] rounded-full bg-surface ${
                                row.end ? 'ml-1 h-5 w-5 border-[5px]' : row.stop.hub ? 'ml-1.5 h-4 w-4 border-[4px]' : 'ml-[7px] h-3.5 w-3.5 border-[3px]'
                            } border-solid`}
                            style={{ borderColor: color }}
                        />
                        <span
                            className={`flex flex-wrap items-center gap-2 text-sm ${
                                row.end || row.stop.hub ? 'font-extrabold' : 'font-semibold'
                            }`}
                        >
                            {name(row.stop.location)}
                            {row.stop.hub && <span className="sr-only">{t('lines.hub')}</span>}
                            {row.transfers.length > 0 && (
                                <span className="flex gap-[3px]" aria-label={t('lines.transfer')}>
                                    {row.transfers.map((number) => (
                                        <LineBadge key={number} number={number} color={row.colors[number]} size="sm" />
                                    ))}
                                </span>
                            )}
                        </span>
                        {row.next && (
                            <span className="hidden text-xs font-bold text-ink-3 tnum lg:block">{row.next}</span>
                        )}
                    </button>
                </li>
            ))}
        </ol>
    );
};

export default LineLadder;
