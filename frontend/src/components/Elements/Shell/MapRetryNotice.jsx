import { Icon } from '../../UI';
import useLanguage from '../../../hooks/useLanguage';
import useStore from '../../../store/client/useStore';

/** Shown while the map retries failed parts. Lives in the shell so it stacks with the other notices over the map. */
const MapRetryNotice = ({ className = '' }) => {
    const { t } = useLanguage();
    const retryNow = useStore((state) => state.mapRetry);
    const setMapRetry = useStore((state) => state.setMapRetry);

    if (!retryNow) return null;

    return (
        <div
            role="status"
            className={`pointer-events-auto flex items-center gap-2 max-w-[360px] rounded-control bg-warn-soft pl-3 text-left text-warn shadow-pop-sm ${className}`}
        >
            <span className="flex-1 py-2 text-[13px] font-bold">{t('map.retrying')}</span>
            <button
                type="button"
                onClick={retryNow}
                className="flex-none min-h-11 px-3 border-0 bg-transparent text-[13px] font-extrabold text-warn underline cursor-pointer"
            >
                {t('map.retryNow')}
            </button>
            <button
                type="button"
                aria-label={t('popup.close')}
                onClick={() => setMapRetry(null)}
                className="flex-none w-11 h-11 -ml-2 p-0 grid place-items-center border-0 bg-transparent text-warn cursor-pointer"
            >
                <Icon name="x" size={18} />
            </button>
        </div>
    );
};

export default MapRetryNotice;
