import { useEffect, useState } from 'react';

import DesktopMapControls from './DesktopMapControls';
import DesktopTopBar from './DesktopTopBar';
import MapLegend from './MapLegend';
import { DESKTOP_INSETS } from './shellRoutes';
import useLanguage from '../../../hooks/useLanguage';
import useStore from '../../../store/client/useStore';

const HINT_KEY = 'zrbus_hint_explore_seen';

const DesktopChrome = ({ route, children }) => {
    const { t } = useLanguage();
    const is3d = useStore((state) => state.mapIs3d);
    const setMapInsets = useStore((state) => state.setMapInsets);

    const highlightLine = useStore((state) => state.mapView.highlightLine);
    const [hintSeen, setHintSeen] = useState(
        () => typeof localStorage !== 'undefined' && localStorage.getItem(HINT_KEY) === '1',
    );

    useEffect(() => {
        setMapInsets(DESKTOP_INSETS);
    }, [setMapInsets]);

    if (!hintSeen && route.key === 'explore' && highlightLine) setHintSeen(true);

    useEffect(() => {
        if (hintSeen) localStorage.setItem(HINT_KEY, '1');
    }, [hintSeen]);

    return (
        <>
            <DesktopTopBar />

            {is3d && (
                <p
                    role="status"
                    className="absolute z-30 top-[78px] left-1/2 -translate-x-1/2 m-0 px-3.5 py-1.5 rounded-full bg-ink text-surface text-[12.5px] font-bold whitespace-nowrap"
                >
                    {t('shell.building3d')}
                </p>
            )}

            <div className="absolute z-20 top-[84px] left-4 bottom-4 w-[420px] flex flex-col overflow-hidden bg-surface rounded-panel shadow-pop">
                <main className="flex-1 min-h-0 overflow-y-auto overscroll-contain">{children}</main>
            </div>

            <DesktopMapControls />
            <MapLegend />

            {!(route.key === 'explore' && hintSeen) && (
                <p className="absolute z-[15] left-[calc(50%+218px)] -translate-x-1/2 bottom-5 m-0 px-4 py-[9px] rounded-full bg-surface shadow-pop text-[13px] font-semibold text-ink-2 whitespace-nowrap">
                    {t(route.hintKey)}
                </p>
            )}
        </>
    );
};

export default DesktopChrome;
