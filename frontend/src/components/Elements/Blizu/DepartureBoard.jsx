import DepartureRow from './DepartureRow';
import { Icon } from '../../UI';
import useLanguage from '../../../hooks/useLanguage';

const DepartureBoard = ({ groups, soonWindow, nameOf, onShowAll }) => {
    const { t } = useLanguage();

    return (
        <section aria-labelledby="board-title" className="mt-[22px]">
            <h3 id="board-title" className="m-0 mx-0.5 mb-1 text-base font-extrabold tracking-[-0.01em] text-ink">
                {t('home.board')}
            </h3>
            {groups.length === 0 && <p className="my-3 text-sm text-ink-2">{t('home.noMoreToday')}</p>}
            {groups.length > 0 && !soonWindow && <p className="mt-1 mb-0 text-xs font-medium text-ink-3">{t('home.noRowsSoon')}</p>}
            <div>
                {groups.map((group) => (
                    <DepartureRow key={group.key} group={group} nameOf={nameOf} />
                ))}
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-[5px] text-[11.5px] font-bold text-ink-3">
                    <Icon name="clock" size={14} />
                    {t('home.scheduled')}
                </span>
                <button
                    type="button"
                    onClick={onShowAll}
                    className="px-3.5 py-2.5 border-0 rounded-[13px] bg-surface-2 text-sm font-bold text-ink-2 cursor-pointer"
                >
                    {t('home.showAll')}
                </button>
            </div>
        </section>
    );
};

export default DepartureBoard;
