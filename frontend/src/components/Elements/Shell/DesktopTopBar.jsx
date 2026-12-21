import { useEffect, useRef } from 'react';
import { NavLink } from 'react-router';

import LanguageMenu from '../LanguageMenu';
import LogoMark from './LogoMark';
import { Icon } from '../../UI';
import { SHELL_ROUTES } from './shellRoutes';
import { useTheme } from '../../../context/ThemeContext.jsx';
import useLanguage from '../../../hooks/useLanguage';
import usePwaInstall from '../../../hooks/usePwaInstall';
import useStore from '../../../store/client/useStore';

const navItem = 'flex items-center gap-[7px] px-[13px] py-[9px] rounded-[11px] border-0 text-[14.5px] font-bold!';

const DesktopTopBar = () => {
    const { t } = useLanguage();
    const { theme, toggleTheme } = useTheme();
    const { canInstall, install } = usePwaInstall();
    const is3d = useStore((state) => state.mapIs3d);
    const setMapIs3d = useStore((state) => state.setMapIs3d);
    const searchRef = useRef(null);

    useEffect(() => {
        const onKeyDown = (e) => {
            if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
            const el = e.target;
            if (el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
            e.preventDefault();
            searchRef.current?.focus();
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, []);

    const items = SHELL_ROUTES.filter((route) => route.nav);

    return (
        <header className="absolute z-30 top-0 left-0 right-0 h-[68px] flex items-center gap-7 pl-[22px] pr-5 bg-surface border-b border-hair">
            <NavLink to="/" className="flex items-center gap-2.5 text-ink! font-normal!">
                <LogoMark size={38} />
                <span className="text-left text-lg font-extrabold tracking-[-0.03em] leading-tight">
                    ZR Bus
                    <small className="block -mt-px text-[11.5px] font-semibold text-ink-3 tracking-normal">
                        {t('shell.brandSubtitle')}
                    </small>
                </span>
            </NavLink>

            <nav aria-label={t('shell.mainNav')} className="flex gap-1">
                {items.map((route) => (
                    <NavLink
                        key={route.key}
                        to={route.path}
                        end={route.end}
                        className={({ isActive }) =>
                            `${navItem} ${isActive ? 'bg-accent-soft text-accent!' : 'text-ink-2! hover:bg-surface-2'}`
                        }
                    >
                        <Icon name={route.nav.icon} size={18} />
                        {t(route.nav.labelKey)}
                    </NavLink>
                ))}
                <button
                    type="button"
                    aria-pressed={is3d}
                    onClick={() => setMapIs3d(!is3d)}
                    className={`${navItem} cursor-pointer ${
                        is3d ? 'bg-accent-soft text-accent' : 'bg-transparent text-ink-2 hover:bg-surface-2'
                    }`}
                >
                    <Icon name="cube" size={18} />
                    {t('nav.city3d')}
                    <span className="px-[5px] py-0.5 rounded-[5px] bg-surface-3 text-ink-2 text-[10px] font-extrabold tracking-[0.04em]">
                        BETA
                    </span>
                </button>
            </nav>

            <label className="flex-1 max-w-[440px] ml-auto h-11 flex items-center gap-2.5 px-3.5 rounded-[13px] bg-surface-2 text-ink-3 focus-within:ring-2 focus-within:ring-accent">
                <Icon name="search" size={18} />
                <input
                    ref={searchRef}
                    type="search"
                    placeholder={t('shell.searchPlaceholder')}
                    aria-label={t('shell.searchPlaceholder')}
                    className="flex-1 min-w-0 p-0 border-0 bg-transparent outline-none text-ink text-[14.5px] font-medium placeholder:text-ink-3"
                />
                <kbd className="px-1.5 py-0.5 rounded-md bg-surface border border-hair text-ink-3 text-[11.5px] font-bold font-[inherit]">
                    /
                </kbd>
            </label>

            <div className="flex items-center gap-1.5">
                <LanguageMenu />
                <button
                    type="button"
                    aria-label={theme === 'dark' ? t('shell.themeToLight') : t('shell.themeToDark')}
                    onClick={toggleTheme}
                    className="h-10 px-3 grid place-items-center rounded-xl border-0 bg-surface-2 text-ink cursor-pointer"
                >
                    <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={18} />
                </button>
                {canInstall && (
                    <button
                        type="button"
                        onClick={install}
                        className="h-10 px-3 flex items-center gap-[7px] rounded-xl border-0 bg-accent text-accent-ink text-[13px] font-bold cursor-pointer"
                    >
                        <Icon name="download" size={17} />
                        {t('shell.app')}
                    </button>
                )}
            </div>
        </header>
    );
};

export default DesktopTopBar;
