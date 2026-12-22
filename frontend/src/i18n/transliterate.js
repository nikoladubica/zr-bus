const L2C = {
    A: 'А', B: 'Б', C: 'Ц', Č: 'Ч', Ć: 'Ћ', D: 'Д', Đ: 'Ђ', E: 'Е', F: 'Ф', G: 'Г', H: 'Х', I: 'И', J: 'Ј', K: 'К', L: 'Л', M: 'М', N: 'Н', O: 'О', P: 'П', R: 'Р', S: 'С', Š: 'Ш', T: 'Т', U: 'У', V: 'В', Z: 'З', Ž: 'Ж',
    a: 'а', b: 'б', c: 'ц', č: 'ч', ć: 'ћ', d: 'д', đ: 'ђ', e: 'е', f: 'ф', g: 'г', h: 'х', i: 'и', j: 'ј', k: 'к', l: 'л', m: 'м', n: 'н', o: 'о', p: 'п', r: 'р', s: 'с', š: 'ш', t: 'т', u: 'у', v: 'в', z: 'з', ž: 'ж',
    Lj: 'Љ', LJ: 'Љ', lj: 'љ', Nj: 'Њ', NJ: 'Њ', nj: 'њ', Dž: 'Џ', DŽ: 'Џ', dž: 'џ',
};

const PROTECTED = /\{\w+\}|ZR[ -]?Bus|NetBus|Gea Tours|OpenStreetMap|PMTiles|MapLibre|[23]D|\d+[A-Z]\b|\bkm\b|\bA\b(?= → )/g;

const LETTERS = /Lj|LJ|lj|Nj|NJ|nj|Dž|DŽ|dž|[A-Za-zČčĆćĐđŠšŽž]/g;

// Letter pairs that look like a digraph but are two separate letters (ko|nj|ugacija, na|dž|upan).
const SPLIT_PAIRS = /(?:ko|i|sub)n(?=j(?:ug|unkt|ekc))|(?:na|po)d(?=ž(?:up|et|ak))/gi;

const SPLIT_MARK = '\u200b';

const convert = (s) =>
    s
        .replace(SPLIT_PAIRS, (m) => `${m}${SPLIT_MARK}`)
        .replace(LETTERS, (m) => L2C[m] ?? m)
        .replaceAll(SPLIT_MARK, '');

const cache = new Map();

export const transliterate = (text) => {
    if (!text) return text;
    const hit = cache.get(text);
    if (hit !== undefined) return hit;

    let out = '';
    let last = 0;
    for (const match of text.matchAll(PROTECTED)) {
        out += convert(text.slice(last, match.index)) + match[0];
        last = match.index + match[0].length;
    }
    out += convert(text.slice(last));

    cache.set(text, out);
    return out;
};

export default transliterate;
