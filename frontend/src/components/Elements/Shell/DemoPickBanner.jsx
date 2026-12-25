import { useEffect } from 'react';

import { Icon } from '../../UI';
import { CITY_CENTER } from '../../../utils/cityArea';
import useLanguage from '../../../hooks/useLanguage';
import useStore from '../../../store/client/useStore';

const DemoPickBanner = () => {
    const { t } = useLanguage();
    const picking = useStore((state) => state.demoPicking);
    const stop = useStore((state) => state.stopDemoPicking);
    const setDemoLocation = useStore((state) => state.setDemoLocation);

    useEffect(() => {
        if (!picking) return undefined;
        const onKeyDown = (event) => {
            if (event.key === 'Escape') stop();
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [picking, stop]);

    if (!picking) return null;

    return (
        <div className="pointer-events-auto w-full max-w-[440px] px-3.5 py-3 rounded-[16px] bg-surface shadow-pop text-ink">
            <p role="status" className="m-0 flex items-center gap-2 text-[14.5px] leading-[1.35] font-bold">
                <Icon name="pin" size={20} className="flex-none text-accent" />
                {t('demo.pickHint')}
            </p>
            <div className="mt-2.5 flex gap-2">
                <button
                    type="button"
                    onClick={() => setDemoLocation(CITY_CENTER.lat, CITY_CENTER.lng)}
                    className="flex-1 h-9 py-0 px-3 rounded-[10px] border-0 bg-accent-soft text-accent text-[13px] font-extrabold cursor-pointer"
                >
                    {t('demo.useCenter')}
                </button>
                <button
                    type="button"
                    onClick={stop}
                    className="h-9 py-0 px-3.5 rounded-[10px] border-0 bg-surface-2 text-ink text-[13px] font-extrabold cursor-pointer"
                >
                    {t('common.cancel')}
                </button>
            </div>
        </div>
    );
};

export default DemoPickBanner;
