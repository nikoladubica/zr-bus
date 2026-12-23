const toRadian = (degree) => {
    return (degree * Math.PI) / 180;
};

export const getDistance = (origin, destination) => {
    const [lon1, lat1, lon2, lat2] = [
        toRadian(origin[1]),
        toRadian(origin[0]),
        toRadian(destination[1]),
        toRadian(destination[0]),
    ];

    const [deltaLat, deltaLon] = [lat2 - lat1, lon2 - lon1];

    const a =
        Math.pow(Math.sin(deltaLat / 2), 2) +
        Math.cos(lat1) * Math.cos(lat2) * Math.pow(Math.sin(deltaLon / 2), 2);

    const c = 2 * Math.asin(Math.sqrt(a));

    const EARTH_RADIUS = 6371;

    return c * EARTH_RADIUS * 1000;
};

const CYR_TO_LAT = {
    'А':'A','Б':'B','В':'V','Г':'G','Д':'D','Ђ':'Đ','Е':'E','Ж':'Ž','З':'Z',
    'И':'I','Ј':'J','К':'K','Л':'L','Љ':'Lj','М':'M','Н':'N','Њ':'Nj',
    'О':'O','П':'P','Р':'R','С':'S','Т':'T','Ћ':'Ć','У':'U','Ф':'F','Х':'H',
    'Ц':'C','Ч':'Č','Џ':'Dž','Ш':'Š',
    'а':'a','б':'b','в':'v','г':'g','д':'d','ђ':'đ','е':'e','ж':'ž','з':'z',
    'и':'i','ј':'j','к':'k','л':'l','љ':'lj','м':'m','н':'n','њ':'nj',
    'о':'o','п':'p','р':'r','с':'s','т':'t','ћ':'ć','у':'u','ф':'f','х':'h',
    'ц':'c','ч':'č','џ':'dž','ш':'š',
};

export const normalizeForSearch = (str) => {
    if (!str) return '';
    const transliterated = str.split('').map((ch) => CYR_TO_LAT[ch] ?? ch).join('');
    return transliterated.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'dj').toLowerCase();
};

export const luminance = (hex) => {
    const clean = (hex || '').replace('#', '');
    if (clean.length !== 6) return 0;
    const [r, g, b] = [0, 2, 4]
        .map((i) => parseInt(clean.slice(i, i + 2), 16) / 255)
        .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
