import { useCallback, useEffect, useRef, useState } from 'react';
import { NavLink, useNavigate } from 'react-router';

import LanguageMenu from '../LanguageMenu';
import LogoMark from './LogoMark';
import BottomSheet from '../../UI/BottomSheet';
import { Icon } from '../../UI';
import { SHELL_ROUTES, TAB_BAR_HEIGHT } from './shellRoutes';
import useLanguage from '../../../hooks/useLanguage';
import useStore from '../../../store/client/useStore';

const MobileChrome = ({ children }) => {
    const { t } = useLanguage();
    const navigate = useNavigate();
    const sheetSnap = useStore((state) => state.sheetSnap);
    const snapSheetTo = useStore((state) => state.snapSheetTo);
    const setMapInsets = useStore((state) => state.setMapInsets);
    const getCurrentLocationWithRecenter = useStore((state) => state.getCurrentLocationWithRecenter);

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
        setMapInsets({ top: topInset, right: 0, bottom: sheetHeight, left: 0 });
    }, [topInset, sheetHeight, setMapInsets]);

    const openPlanner = useCallback(() => {
        navigate('/planer', { state: { focusField: 'to' } });
    }, [navigate]);

    const tabs = SHELL_ROUTES.filter((route) => route.tab);

    return (
        <>
            <div
                ref={topRef}
                className="absolute z-30 left-3.5 right-3.5 top-[calc(env(safe-area-inset-top,0px)+14px)] flex gap-2"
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
            </div>

            <button
                type="button"
                aria-label={t('header.locate')}
                onClick={getCurrentLocationWithRecenter}
                tabIndex={sheetSnap === 'full' ? -1 : 0}
                className={`absolute z-[500] right-3.5 w-[46px] h-[46px] p-0 grid place-items-center rounded-[15px] border-0 bg-surface shadow-pop text-accent transition-opacity ${
                    sheetSnap === 'full' ? 'opacity-0 pointer-events-none' : ''
                }`}
                style={{ bottom: sheetHeight + 14 }}
            >
                <Icon name="locate" size={22} />
            </button>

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
