import { Icon } from '../../UI';
import useLanguage from '../../../hooks/useLanguage';

const TripActions = ({ isDesktop, leaveText, onGo, onShare, children }) => {
    const { t } = useLanguage();

    return (
        <div className="mt-3.5">
            <div className="flex items-center gap-2">
                <button
                    type="button"
                    onClick={onGo}
                    className="flex-1 min-w-0 h-[50px] flex items-center justify-center gap-2.5 rounded-[15px] border-0 bg-accent text-accent-ink text-base font-extrabold cursor-pointer"
                >
                    <Icon name={isDesktop ? 'lock' : 'nav'} size={18} />
                    <span className="flex flex-col items-start leading-tight text-left">
                        {isDesktop ? t('planner.goDesktop') : t('planner.go')}
                        {!isDesktop && <small className="tnum text-xs font-bold opacity-80">{leaveText}</small>}
                    </span>
                </button>
                <button
                    type="button"
                    aria-label={t('planner.share')}
                    onClick={onShare}
                    className="w-[50px] h-[50px] p-0 grid place-items-center rounded-[15px] border-0 bg-surface-2 text-ink-2 cursor-pointer"
                >
                    <Icon name="share" size={22} />
                </button>
            </div>
            {children}
            <p className="mt-2.5 mb-0 flex items-start gap-1.5 text-xs font-semibold text-ink-3">
                <Icon name="lock" size={14} />
                {t('planner.goNote')}
            </p>
        </div>
    );
};

export default TripActions;
