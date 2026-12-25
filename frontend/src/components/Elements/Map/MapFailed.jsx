import { useEffect } from 'react';

import useLanguage from '../../../hooks/useLanguage';

const reload = () => window.location.reload();

const MapFailed = () => {
    const { t } = useLanguage();

    useEffect(() => {
        window.addEventListener('online', reload);
        return () => window.removeEventListener('online', reload);
    }, []);

    return (
        <div role="alert" className="w-full h-full flex flex-col items-center justify-start lg:justify-center gap-2 px-6 pt-[calc(env(safe-area-inset-top,0px)+6.5rem)] lg:pt-0 lg:pl-[440px] text-center bg-surface-2">
            <p className="m-0 text-base font-extrabold text-ink">{t('map.failedTitle')}</p>
            <p className="m-0 max-w-[320px] text-sm font-medium text-ink-2">{t('map.failedBody')}</p>
            <button
                type="button"
                onClick={reload}
                className="mt-1 h-11 px-5 rounded-control border-0 bg-accent text-accent-ink text-[15px] font-extrabold cursor-pointer"
            >
                {t('map.reload')}
            </button>
        </div>
    );
};

export default MapFailed;
