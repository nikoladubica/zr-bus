import { Eyebrow, Icon, IconButton, LineBadge } from '../../UI';
import useLanguage from '../../../hooks/useLanguage';

const StopHeader = ({ stop, colors, eyebrow, walk, meters, isFav, onToggleFav, onOpen }) => {
    const { t, name, fmtDistance } = useLanguage();
    const stopName = name(stop.location);

    return (
        <div>
            <Eyebrow>{eyebrow}</Eyebrow>
            <div className="mt-0.5 flex items-start justify-between gap-2">
                <button
                    type="button"
                    onClick={onOpen}
                    aria-label={`${t('home.openStop')}: ${stopName}`}
                    className="min-w-0 flex-1 p-0 border-0 bg-transparent text-left cursor-pointer rounded-lg"
                >
                    <h2 className="m-0 text-[27px] leading-[1.1] font-extrabold tracking-[-0.025em] text-ink">
                        {stopName}
                    </h2>
                </button>
                <IconButton
                    icon="star"
                    label={isFav ? t('common.removeFavourite') : t('common.addFavourite')}
                    active={isFav}
                    onClick={onToggleFav}
                />
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[13.5px] font-medium text-ink-2">
                {meters != null && (
                    <>
                        <Icon name="walk" size={16} />
                        <span className="tnum">
                            {t('home.walk', { n: walk })} · {fmtDistance(meters)}
                        </span>
                        <span className="text-ink-3">·</span>
                    </>
                )}
                <span className="flex flex-wrap gap-[3px]">
                    {stop.numbers.map((number) => (
                        <LineBadge key={number} number={number} color={colors[number]} size="sm" />
                    ))}
                </span>
                <span className="text-ink-3">·</span>
                <span>{t('home.linesCount', { n: stop.numbers.length })}</span>
            </div>
        </div>
    );
};

export default StopHeader;
