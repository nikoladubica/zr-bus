import { useState } from 'react';

import { Icon } from '../../UI';
import useHydrated from '../../../hooks/useHydrated';
import useLanguage from '../../../hooks/useLanguage';
import usePwaInstall, { isPwaInstalled } from '../../../hooks/usePwaInstall';
import { isAppleMobile } from '../../../utils/reminders';

const DISMISSED_KEY = 'zrbus_install_dismissed';

const readDismissed = () => typeof localStorage !== 'undefined' && localStorage.getItem(DISMISSED_KEY) === '1';

// Apps like Instagram show pages in their own browser, whose user agent has no "Safari" and which cannot install.
const needsShareSteps = () => isAppleMobile() && /Safari\//.test(navigator.userAgent);

/** Offers installation: a button where the browser allows it, the Share steps on iPhone and iPad. */
const InstallCard = () => {
    const { t } = useLanguage();
    const { canInstall, install } = usePwaInstall();
    const hydrated = useHydrated();
    const [dismissed, setDismissed] = useState(readDismissed);

    if (!hydrated || dismissed || isPwaInstalled()) return null;
    if (!canInstall && !needsShareSteps()) return null;

    const dismiss = () => {
        localStorage.setItem(DISMISSED_KEY, '1');
        setDismissed(true);
    };

    return (
        <section
            aria-labelledby="install-title"
            className="mb-3.5 flex items-center gap-2.5 rounded-card bg-accent-soft py-2.5 pl-3.5 pr-1.5 text-ink"
        >
            <Icon name={canInstall ? 'download' : 'share'} size={22} className="text-accent" />
            <div className="min-w-0 flex-1">
                <h2 id="install-title" className="m-0 text-[14.5px]! leading-tight font-extrabold tracking-normal">
                    {t('install.title')}
                </h2>
                <p className="mt-0.5 mb-0 text-[13px] leading-snug font-medium text-ink-2">
                    {t(canInstall ? 'install.body' : 'install.bodyApple')}
                </p>
            </div>
            {canInstall && (
                <button
                    type="button"
                    onClick={install}
                    className="h-11 flex-none px-3.5 py-0 rounded-control border-0 bg-accent text-accent-ink text-sm font-extrabold cursor-pointer"
                >
                    {t('install.button')}
                </button>
            )}
            <button
                type="button"
                aria-label={t('popup.close')}
                onClick={dismiss}
                className="grid h-11 w-9 flex-none p-0 place-items-center rounded-control border-0 bg-transparent text-ink-2 cursor-pointer"
            >
                <Icon name="x" size={18} />
            </button>
        </section>
    );
};

export default InstallCard;
