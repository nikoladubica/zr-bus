const KEEP = new Set(['TC', 'MZ', 'NIS', 'ZR', 'BEK', 'ТЦ', 'МЗ', 'НИС', 'ЗР', 'БЕК']);

const cap = (word) =>
    word
        .toLocaleLowerCase('sr')
        .replace(/(^|[-–.(,/])(\p{L})/gu, (_, a, b) => a + b.toLocaleUpperCase('sr'));

// Only all-caps names (older data) are re-cased; names already written in normal case,
// such as those imported from OSM ("Ečka II", "BEK", "Temišvarsko groblje"), are kept as is.
export const titleCase = (raw) => {
    if (!raw) return '';
    if (/\p{Ll}/u.test(raw)) return raw;
    return raw
        .split(/(\s+)/)
        .map((w) => {
            if (KEEP.has(w.replace(/[,.()]/g, ''))) return w;
            if (/\d/.test(w)) return w;
            return cap(w);
        })
        .join('');
};

export const pluralCategory = (lang, n) => {
    if (lang === 'en') return n === 1 ? 'one' : 'other';
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return 'one';
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'few';
    return 'other';
};

export const formatNumber = (lang, value) => {
    if (value === null || value === undefined || Number.isNaN(Number(value))) return '';
    const [intPart, decPart] = String(value).split('.');
    const thousands = lang === 'en' ? ',' : '.';
    const decimal = lang === 'en' ? '.' : ',';
    const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, thousands);
    return decPart ? `${grouped}${decimal}${decPart}` : grouped;
};

export const formatDistance = (lang, meters) => {
    if (meters === null || meters === undefined) return '';
    if (meters < 1000) return `${formatNumber(lang, Math.round(meters))} m`;
    const km = Math.round(meters / 100) / 10;
    return `${formatNumber(lang, km.toFixed(1))} km`;
};
