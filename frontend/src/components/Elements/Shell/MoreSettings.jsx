import { Link } from 'react-router';

import { Icon, SegmentedControl } from '../../UI';
import { useTheme } from '../../../context/ThemeContext.jsx';
import useHydrated from '../../../hooks/useHydrated';
import useLanguage from '../../../hooks/useLanguage';
import usePwaInstall from '../../../hooks/usePwaInstall';

const MoreSettings = () => {
    const { t, lang, setLang } = useLanguage();
    const { theme, setTheme } = useTheme();
    const { canInstall, install } = usePwaInstall();
    const hydrated = useHydrated();

    const options = [
        { value: 'light', label: t('theme.light') },
        { value: 'dark', label: t('theme.dark') },
    ];

    const languages = [
        { value: 'lat', label: 'LAT' },
        { value: 'cyr', label: 'ЋИР' },
        { value: 'en', label: 'EN' },
    ];

    return (
        <section aria-labelledby="more-settings-title" className="mt-6 flex flex-col gap-3">
            <h2 id="more-settings-title" className="text-[11px] font-bold tracking-widest uppercase text-ink-3">
                {t('settings.title')}
            </h2>
            <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-bold text-ink">{t('lang.label')}</span>
                <SegmentedControl options={languages} value={lang} onChange={setLang} className="max-w-[180px]" />
            </div>
            <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-bold text-ink">{t('settings.theme')}</span>
                <SegmentedControl options={options} value={hydrated ? theme : 'light'} onChange={setTheme} className="max-w-[180px]" />
            </div>
            {canInstall && (
                <button
                    type="button"
                    onClick={install}
                    className="flex items-center gap-2 h-11 px-3.5 rounded-control border-0 bg-surface-2 text-ink text-sm font-bold"
                >
                    <Icon name="download" size={18} />
                    {t('settings.install')}
                </button>
            )}
            <Link
                to="/o-nama"
                className="flex items-center justify-between h-11 px-3.5 rounded-control bg-surface-2 text-ink! text-sm font-bold!"
            >
                {t('common.aboutUs')}
                <Icon name="chev" size={18} />
            </Link>
        </section>
    );
};

export default MoreSettings;
