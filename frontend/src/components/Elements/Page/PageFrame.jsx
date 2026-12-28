import { Link, NavLink, Outlet } from 'react-router';

import LanguageMenu from '../LanguageMenu';
import Footer from '../Footer/Footer';
import LogoMark from '../Shell/LogoMark';
import TimeSwitch from '../Shell/TimeSwitch';
import { SHELL_ROUTES } from '../Shell/shellRoutes';
import { Icon } from '../../UI';
import { useTheme } from '../../../context/ThemeContext.jsx';
import useLanguage from '../../../hooks/useLanguage';

const PageFrame = () => {
    const { t } = useLanguage();
    const { theme, toggleTheme } = useTheme();
    const items = SHELL_ROUTES.filter((route) => route.nav);

    return (
        <div className="fixed inset-0 overflow-y-auto overscroll-contain bg-bg text-ink text-left">
            <header className="sticky top-0 z-20 border-b border-hair bg-surface/90 backdrop-blur-[18px]">
                <div className="mx-auto flex h-14 w-full max-w-[880px] items-center gap-2 px-3 lg:px-5">
                    <Link
                        to="/"
                        aria-label={t('page.back')}
                        className="grid h-10 w-10 flex-none place-items-center rounded-control bg-surface-2 text-ink! lg:hidden"
                    >
                        <Icon name="back" size={20} />
                    </Link>
                    <Link to="/" aria-label="ZR Bus" className="flex items-center gap-2.5 text-ink! no-underline">
                        <LogoMark size={34} />
                        <span className="text-base font-extrabold tracking-[-0.03em] whitespace-nowrap max-[400px]:hidden">ZR Bus</span>
                    </Link>
                    <nav aria-label={t('shell.mainNav')} className="ml-4 hidden gap-1 lg:flex">
                        {items.map((route) => (
                            <NavLink
                                key={route.key}
                                to={route.path}
                                end={route.end}
                                className="flex items-center gap-1.5 rounded-[11px] px-3 py-2 text-sm font-bold! text-ink-2! no-underline hover:bg-surface-2"
                            >
                                <Icon name={route.nav.icon} size={17} />
                                {t(route.nav.labelKey)}
                            </NavLink>
                        ))}
                    </nav>
                    <div className="ml-auto flex items-center gap-1.5">
                        <LanguageMenu />
                        <button
                            type="button"
                            aria-label={theme === 'dark' ? t('shell.themeToLight') : t('shell.themeToDark')}
                            onClick={toggleTheme}
                            className="grid h-9 w-10 cursor-pointer place-items-center rounded-full border-0 bg-surface-2 text-ink"
                        >
                            <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={17} />
                        </button>
                        <TimeSwitch />
                    </div>
                </div>
            </header>
            <main className="mx-auto w-full max-w-[680px] px-4 pb-12 pt-6 lg:px-5">
                <Outlet />
                <Footer />
            </main>
        </div>
    );
};

export default PageFrame;
