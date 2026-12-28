import { useCallback, useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router';

import LanguageMenu from '../LanguageMenu';
import DemoPickBanner from './DemoPickBanner';
import LocationPill from './LocationPill';
import LogoMark from './LogoMark';
import MapRetryNotice from './MapRetryNotice';
import SimulationNotice from './SimulationNotice';
import TimeSwitch from './TimeSwitch';
import BottomSheet from '../../UI/BottomSheet';
import { Icon } from '../../UI';
import { SHELL_ROUTES, TAB_BAR_HEIGHT } from './shellRoutes';
import useHydrated from '../../../hooks/useHydrated';
import useLanguage from '../../../hooks/useLanguage';
import useStore from '../../../store/client/useStore';

// Keeps the location marker clear of the demo location pill.
const PILL_SPACE = 44;

const mapButton =
    'pointer-events-auto relative w-[46px] h-[46px] p-0 grid place-items-center rounded-[15px] border-0 bg-surface shadow-pop cursor-pointer';

const MobileChrome = ({ children }) => {
    const { t } = useLanguage();
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const hydrated = useHydrated();
    const sheetSnap = useStore((state) => state.sheetSnap);
    const snapSheetTo = useStore((state) => state.snapSheetTo);
    const setMapInsets = useStore((state) => state.setMapInsets);
    const getCurrentLocationWithRecenter = useStore((state) => state.getCurrentLocationWithRecenter);
    const isDemo = useStore((state) => state.demoLocation !== null);
    const busesShown = useStore((state) => state.busesShown);
    const toggleBuses = useStore((state) => state.toggleBuses);

    const topRef = useRef(null);
    const [topInset, setTopInset] = useState(78);
    const [sheetHeight, setSheetHeight] = useState(0);

    useEffect(() => {
        const measure = () => {
            const rect = topRef.current?.getBoundingClientRect();
            if (rect) setTopInset(Math.round(rect.bottom) + 12);
        };
        measure();
        window.addEventListener('resize', measure);
        return () => window.removeEventListener('resize', measure);
    }, []);

    useEffect(() => {
        setMapInsets({ top: topInset, right: 0, bottom: sheetHeight + (isDemo ? PILL_SPACE : 0), left: 0 });
    }, [topInset, sheetHeight, isDemo, setMapInsets]);

    const openPlanner = useCallback(() => {
        navigate('/planer', { state: { focusField: 'to' } });
    }, [navigate]);

    const isFull = sheetSnap === 'full';
    const busesOn = !hydrated || busesShown;
    const tabs = SHELL_ROUTES.filter((route) => route.tab);

    return (
        <>
            <div
                ref={topRef}
                className="absolute z-30 has-[[aria-expanded=true]]:z-[800] left-3.5 right-3.5 top-[calc(env(safe-area-inset-top,0px)+14px)] flex gap-2"
            >
                <button
                    type="button"
                    onClick={openPlanner}
                    className="flex-1 min-w-0 h-[52px] flex items-center gap-[11px] pl-[9px] pr-3.5 rounded-[17px] border-0 bg-surface shadow-pop text-ink-3 text-[16.5px] font-medium text-left"
                >
                    <LogoMark />
                    <span className="truncate">{t('shell.where')}</span>
                </button>
                <LanguageMenu variant="floating" />
                <TimeSwitch variant="floating" />
            </div>

            <div
                className="absolute z-[40] left-3.5 right-[72px] flex flex-col pointer-events-none"
                style={{ top: topInset }}
            >
                <DemoPickBanner />
                {/* On its own it stays below the map attribution. */}
                <MapRetryNotice className="mt-2.5 first:mt-[38px]" />
                <SimulationNotice covered={isFull} />
            </div>

            <div
                className={`absolute z-[500] left-3.5 right-3.5 flex items-end justify-between gap-2 pointer-events-none transition-opacity ${
                    isFull ? 'opacity-0 invisible' : ''
                }`}
                style={{ bottom: sheetHeight + 14 }}
            >
                <LocationPill demoOnly={pathname === '/'} />
                <div className="ml-auto flex flex-col gap-2.5">
                    <button
                        type="button"
                        aria-label={t('legend.busesTitle')}
                        aria-pressed={busesOn}
                        onClick={toggleBuses}
                        className={`${mapButton} ${busesOn ? 'text-accent' : 'text-ink-3'}`}
                    >
                        <Icon name="bus" size={22} />
                        {!busesOn && <span className="absolute w-[26px] h-[2.5px] rounded-full bg-ink-3 rotate-45" />}
                    </button>
                    <button
                        type="button"
                        aria-label={t('header.locate')}
                        onClick={getCurrentLocationWithRecenter}
                        className={`${mapButton} text-accent`}
                    >
                        <Icon name="locate" size={22} />
                    </button>
                </div>
            </div>

            <BottomSheet
                snapTo={sheetSnap}
                onSnapChange={snapSheetTo}
                onHeightChange={setSheetHeight}
                topOffset={topInset + 52}
                bottomInset={TAB_BAR_HEIGHT}
            >
                <main>{children}</main>
            </BottomSheet>

            <nav
                aria-label={t('shell.tabs')}
                className="absolute z-[700] left-0 right-0 bottom-0 grid grid-cols-4 px-2.5 pt-2 pb-[env(safe-area-inset-bottom,0px)] bg-surface/90 backdrop-blur-[18px] border-t border-hair"
                style={{ height: TAB_BAR_HEIGHT }}
            >
                {tabs.map((route) => (
                    <NavLink
                        key={route.key}
                        to={route.path}
                        end={route.end}
                        className={({ isActive }) =>
                            `flex flex-col items-center gap-[3px] text-[11px] font-bold! text-center ${
                                isActive ? 'text-accent! ' : 'text-ink-3! '
                            }`
                        }
                    >
                        <Icon name={route.tab.icon} size={24} />
                        {t(route.tab.labelKey)}
                    </NavLink>
                ))}
            </nav>
        </>
    );
};

export default MobileChrome;
