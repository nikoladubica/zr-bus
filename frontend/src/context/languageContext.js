import { createContext } from 'react';

import messages from '../i18n/messages';
import { transliterate } from '../i18n/transliterate';
import { titleCase, pluralCategory, formatNumber, formatDistance } from '../i18n/format';

export const LANGS = ['lat', 'cyr', 'en'];

export const LANG_TAGS = { lat: 'sr-Latn', cyr: 'sr-Cyrl', en: 'en' };

const warned = new Set();

const pick = (value, lang, vars) => {
    if (value && typeof value === 'object') {
        const n = Number(vars?.n);
        const category = Number.isFinite(n) ? pluralCategory(lang, n) : 'other';
        return value[category] ?? value.other;
    }
    return value;
};

const interpolate = (text, lang, vars) => {
    if (!vars) return text;
    return text.replace(/\{(\w+)\}/g, (match, k) => {
        if (!(k in vars)) return match;
        const v = vars[k];
        return typeof v === 'number' ? formatNumber(lang, v) : String(v);
    });
};

export const translate = (lang, key, vars) => {
    const entry = messages[key];
    if (!entry) {
        if (import.meta.env.DEV && !warned.has(key)) {
            warned.add(key);
            console.warn(`[i18n] missing key "${key}"`);
        }
        return key;
    }

    let text;
    if (lang === 'en') {
        text = pick(entry.en ?? entry.lat, 'en', vars);
        if (entry.en === undefined && import.meta.env.DEV && !warned.has(`${key}:en`)) {
            warned.add(`${key}:en`);
            console.warn(`[i18n] missing en for "${key}"`);
        }
    } else if (lang === 'cyr') {
        const override = pick(entry.cyr, 'cyr', vars);
        text = override ?? transliterate(pick(entry.lat, 'cyr', vars));
    } else {
        text = pick(entry.lat, 'lat', vars);
    }

    return interpolate(text, lang, vars);
};

export const entityName = (lang, entity) => {
    if (!entity) return '';
    const raw = lang === 'cyr' ? entity.cyr_name || entity.lat_name : entity.lat_name;
    return titleCase(raw || '');
};

export const buildLanguageValue = (lang, setLang) => ({
    lang,
    setLang,
    isCyrillic: lang === 'cyr',
    t: (key, vars) => translate(lang, key, vars),
    name: (entity) => entityName(lang, entity),
    local: (text) => (lang === 'cyr' ? transliterate(text) : text),
    fmtNumber: (value) => formatNumber(lang, value),
    fmtDistance: (meters) => formatDistance(lang, meters),
});

export const LanguageContext = createContext(buildLanguageValue('lat', () => {}));
