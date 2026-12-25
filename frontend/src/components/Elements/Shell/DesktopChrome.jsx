import { useEffect, useState } from 'react';

import DemoPickBanner from './DemoPickBanner';
import DesktopMapControls from './DesktopMapControls';
import DesktopTopBar from './DesktopTopBar';
import LocationPill from './LocationPill';
import MapLegend from './MapLegend';
import MapRetryNotice from './MapRetryNotice';
import SimulationBar from './SimulationBar';
import SimulationNotice from './SimulationNotice';
import { DESKTOP_INSETS } from './shellRoutes';
import useLanguage from '../../../hooks/useLanguage';
import useStore from '../../../store/client/useStore';

const HINT_KEY = 'zrbus_hint_explore_seen';

const DesktopChrome = ({ route, children }) => {
    const { t } = useLanguage();
    const city3d = useStore((state) => state.city3d);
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

            <div className="absolute z-[15] top-[84px] left-[452px] right-[140px] flex flex-col items-center gap-2.5 pointer-events-none">
                {city3d && <SimulationBar />}
                <DemoPickBanner />
                <MapRetryNotice />
                <SimulationNotice />
            </div>

            <div className="absolute z-20 top-[84px] left-4 bottom-4 w-[420px] flex flex-col overflow-hidden bg-surface rounded-panel shadow-pop">
                <main className="flex-1 min-h-0 overflow-y-auto overscroll-contain">{children}</main>
            </div>

            <DesktopMapControls />
            <MapLegend />

            <div className="absolute z-[15] left-[calc(50%+218px)] -translate-x-1/2 bottom-5 flex flex-col items-center gap-2.5 pointer-events-none">
                <LocationPill />
                {!(route.key === 'explore' && hintSeen) && (
                    <p className="m-0 px-4 py-[9px] rounded-full bg-surface shadow-pop text-[13px] font-semibold text-ink-2 whitespace-nowrap">
                        {t(route.hintKey)}
                    </p>
                )}
            </div>
        </>
    );
};

export default DesktopChrome;
