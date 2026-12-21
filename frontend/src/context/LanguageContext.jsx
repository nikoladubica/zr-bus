import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';

import { LANGS, LANG_TAGS, LanguageContext, buildLanguageValue } from './languageContext';

const LEGACY_SCRIPT = { latin: 'lat', cyrillic: 'cyr' };

const listeners = new Set();

const readStoredLang = () => {
    if (typeof window === 'undefined' || typeof localStorage === 'undefined') return 'lat';
    const stored = localStorage.getItem('lang');
    if (LANGS.includes(stored)) return stored;

    const legacy = LEGACY_SCRIPT[localStorage.getItem('script')];
    localStorage.removeItem('script');
    if (legacy) {
        localStorage.setItem('lang', legacy);
        return legacy;
    }
    return 'lat';
};

const subscribe = (callback) => {
    listeners.add(callback);
    window.addEventListener('storage', callback);
    return () => {
        listeners.delete(callback);
        window.removeEventListener('storage', callback);
    };
};

const getServerSnapshot = () => 'lat';

export const LanguageProvider = ({ children }) => {
    const lang = useSyncExternalStore(subscribe, readStoredLang, getServerSnapshot);

    useEffect(() => {
        document.documentElement.lang = LANG_TAGS[lang];
    }, [lang]);

    const setLang = useCallback((next) => {
        if (!LANGS.includes(next)) return;
        localStorage.setItem('lang', next);
        listeners.forEach((listener) => listener());
    }, []);

    const value = useMemo(() => buildLanguageValue(lang, setLang), [lang, setLang]);

    return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export default LanguageProvider;
