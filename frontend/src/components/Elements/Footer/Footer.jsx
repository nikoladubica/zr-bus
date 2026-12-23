import { Link } from 'react-router';

import useLanguage from '../../../hooks/useLanguage';

const linkClass = 'text-[13px] font-bold! text-ink-2! no-underline hover:text-ink!';

const Footer = () => {
    const { t } = useLanguage();

    return (
        <footer className="mt-10 border-t border-hair pt-4">
            <nav aria-label={t('page.links')} className="flex flex-wrap gap-x-5 gap-y-2">
                <Link to="/o-nama" className={linkClass}>{t('common.aboutUs')}</Link>
                <Link to="/red-voznje" className={linkClass}>{t('page.timetables')}</Link>
                <Link to="/prigradski" className={linkClass}>{t('page.suburban')}</Link>
                <Link to="/autobus/novi-sad-zrenjanin" className={linkClass}>{t('page.intercity')}</Link>
            </nav>
            <p className="mt-3 mb-0 text-xs font-medium text-ink-3">© 2025 ZR-Bus</p>
        </footer>
    );
};

export default Footer;
