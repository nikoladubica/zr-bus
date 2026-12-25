// Builds public/data/addresses.json from the RGZ address register (house numbers of opština Zrenjanin).
// usage: node scripts/build-addresses.mjs [kucni_br_csv.zip]   (downloads the zip when no path is given; needs `unzip`)
import { spawn } from 'node:child_process';
import { createWriteStream, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const SOURCE_URL =
    'https://download.geosrbija.rs/download-api/opendata-proxy/export?category=ar&layer=kucni_broj_ar&geometry=true&fileName=kucni_br_csv&format=csv';
const OPSTINA = 'ZRENJANIN';
const OUT = fileURLToPath(new URL('../public/data/addresses.json', import.meta.url));

const download = async () => {
    const path = join(mkdtempSync(join(tmpdir(), 'rgz-')), 'kucni_br_csv.zip');
    console.log(`downloading ${SOURCE_URL}`);
    const response = await fetch(SOURCE_URL);
    if (!response.ok) throw new Error(`download failed: HTTP ${response.status}`);
    await pipeline(Readable.fromWeb(response.body), createWriteStream(path));
    return path;
};

const parseLine = (line) => {
    const out = [];
    let field = '';
    let quoted = false;
    for (let i = 0; i < line.length; i += 1) {
        const ch = line[i];
        if (quoted) {
            if (ch === '"' && line[i + 1] === '"') {
                field += '"';
                i += 1;
            } else if (ch === '"') quoted = false;
            else field += ch;
        } else if (ch === '"') quoted = true;
        else if (ch === ',') {
            out.push(field);
            field = '';
        } else field += ch;
    }
    out.push(field);
    return out;
};

// RGZ stores coordinates in UTM zone 34N (metres); convert to WGS84 degrees.
const utm34ToWgs = (easting, northing) => {
    const a = 6378137;
    const f = 1 / 298.257223563;
    const k0 = 0.9996;
    const lon0 = (21 * Math.PI) / 180;
    const e2 = f * (2 - f);
    const ep2 = e2 / (1 - e2);
    const x = easting - 500000;
    const mu = northing / k0 / (a * (1 - e2 / 4 - (3 * e2 ** 2) / 64 - (5 * e2 ** 3) / 256));
    const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
    const p1 =
        mu +
        ((3 * e1) / 2 - (27 * e1 ** 3) / 32) * Math.sin(2 * mu) +
        ((21 * e1 ** 2) / 16 - (55 * e1 ** 4) / 32) * Math.sin(4 * mu) +
        ((151 * e1 ** 3) / 96) * Math.sin(6 * mu) +
        ((1097 * e1 ** 4) / 512) * Math.sin(8 * mu);
    const c1 = ep2 * Math.cos(p1) ** 2;
    const t1 = Math.tan(p1) ** 2;
    const n1 = a / Math.sqrt(1 - e2 * Math.sin(p1) ** 2);
    const r1 = (a * (1 - e2)) / (1 - e2 * Math.sin(p1) ** 2) ** 1.5;
    const d = x / (n1 * k0);
    const lat =
        p1 -
        ((n1 * Math.tan(p1)) / r1) *
            (d ** 2 / 2 -
                ((5 + 3 * t1 + 10 * c1 - 4 * c1 ** 2 - 9 * ep2) * d ** 4) / 24 +
                ((61 + 90 * t1 + 298 * c1 + 45 * t1 ** 2 - 252 * ep2 - 3 * c1 ** 2) * d ** 6) / 720);
    const lon =
        lon0 +
        (d - ((1 + 2 * t1 + c1) * d ** 3) / 6 + ((5 - 2 * c1 + 28 * t1 + 24 * ep2 - 3 * c1 ** 2 + 8 * t1 ** 2) * d ** 5) / 120) /
            Math.cos(p1);
    return [(lat * 180) / Math.PI, (lon * 180) / Math.PI];
};

const ACRONYMS = new Set(['JNA', 'SKOJ', 'NOB', 'SFRJ', 'ЈНА', 'СКОЈ', 'НОБ', 'СФРЈ']);
const SMALL = new Set(['i', 'u', 'na', 'od', 'do', 'za', 'kod', 'pod', 'sa', 'iz', 'и', 'у', 'на', 'од', 'до', 'за', 'код', 'под', 'са', 'из']);
const ROMAN = /^[IVXL]+$/;

const capPart = (part) => {
    const lower = part.toLocaleLowerCase('sr');
    return lower.charAt(0).toLocaleUpperCase('sr') + lower.slice(1);
};

const caseWord = (word, twin, first) => {
    if (/^\d/.test(word)) return word;
    // A lone Latin "I" is a Roman numeral when the Cyrillic name also writes it in Latin, and "i" (and) when it is "И".
    if (ROMAN.test(word) && (!twin || ROMAN.test(twin))) return word;
    const lower = word.toLocaleLowerCase('sr');
    if (!first && SMALL.has(lower)) return lower;
    return word
        .split('-')
        .map((part, index, parts) => {
            if (ACRONYMS.has(part)) return part;
            if (index > 0 && ACRONYMS.has(parts[index - 1]) && part.length <= 2) return part.toLocaleLowerCase('sr');
            return capPart(part);
        })
        .join('-');
};

const tidy = (raw) =>
    raw
        .trim()
        .replace(/\s+/g, ' ')
        .replace(/\.(?=[\p{L}\d])/gu, '. ');

const caseName = (raw, twinRaw) => {
    const words = tidy(raw).split(' ');
    const twins = twinRaw ? tidy(twinRaw).split(' ') : [];
    const aligned = twins.length === words.length;
    return words.map((word, i) => caseWord(word, aligned ? twins[i] : null, i === 0)).join(' ');
};

const numberKey = (num) => {
    const match = /^(\d+)(.*)$/.exec(num);
    return match ? [Number(match[1]), match[2]] : [Infinity, num];
};

const main = async () => {
    const zip = process.argv[2] ?? (await download());
    const unzip = spawn('unzip', ['-p', zip, 'kucni_broj.csv']);
    unzip.on('error', (error) => {
        throw new Error(`could not run unzip: ${error.message}`);
    });
    const lines = createInterface({ input: unzip.stdout, crlfDelay: Infinity });

    let header = null;
    let col = null;
    let total = 0;
    const places = new Map();
    const streets = new Map();

    for await (const line of lines) {
        if (!header) {
            header = parseLine(line);
            col = Object.fromEntries(header.map((name, i) => [name, i]));
            continue;
        }
        total += 1;
        const row = parseLine(line);
        if (row[col.opstina_ime_lat] !== OPSTINA) continue;
        if (row[col.retired] || row[col.vrsta_stanja_lat] !== 'AKTIVAN') continue;
        const point = /POINT\(([\d.]+) ([\d.]+)\)/.exec(row[col.wkt] ?? '');
        const num = row[col.kucni_broj_lat]?.trim();
        const streetLat = row[col.ulica_ime_lat]?.trim();
        if (!point || !num || !streetLat) continue;

        const placeLat = row[col.naselje_ime_lat].trim();
        if (!places.has(placeLat)) places.set(placeLat, { lat: caseName(placeLat), cyr: caseName(row[col.naselje_ime].trim()) });
        const streetId = row[col.ulica_maticni_broj].trim();
        if (!streets.has(streetId)) {
            streets.set(streetId, {
                id: streetId,
                lat: caseName(streetLat, row[col.ulica_ime]),
                cyr: caseName(row[col.ulica_ime].trim(), row[col.ulica_ime]),
                place: placeLat,
                houses: new Map(),
            });
        }
        const [lat, lng] = utm34ToWgs(Number(point[1]), Number(point[2]));
        streets.get(streetId).houses.set(num.toUpperCase(), [Math.round(lat * 1e5), Math.round(lng * 1e5)]);
    }
    if (!header) throw new Error('empty CSV');

    // Zrenjanin first, so place index 0 is the city.
    const placeKeys = [...places.keys()].sort((a, b) => (a === OPSTINA ? -1 : b === OPSTINA ? 1 : a.localeCompare(b, 'sr')));
    const placeIndex = new Map(placeKeys.map((key, i) => [key, i]));
    const streetRows = [...streets.values()]
        .sort((a, b) => placeIndex.get(a.place) - placeIndex.get(b.place) || a.lat.localeCompare(b.lat, 'sr'))
        .map((street) => {
            const houses = [...street.houses.entries()].sort(([a], [b]) => {
                const [na, sa] = numberKey(a);
                const [nb, sb] = numberKey(b);
                return na - nb || sa.localeCompare(sb);
            });
            const coords = [];
            let prevLat = 0;
            let prevLng = 0;
            houses.forEach(([, [lat, lng]]) => {
                coords.push(lat - prevLat, lng - prevLng);
                prevLat = lat;
                prevLng = lng;
            });
            return [street.id, street.lat, street.cyr, placeIndex.get(street.place), houses.map(([num]) => num).join('|'), coords];
        });

    const data = {
        v: 1,
        source: 'RGZ Adresni registar - data.gov.rs/sr/datasets/adresni-registar (Licenca za otvorene podatke Republike Srbije 1.0)',
        generated: new Date().toISOString().slice(0, 10),
        // street: [rgzStreetId, latinName, cyrillicName, placeIndex, "num|num|…", [dLat, dLng, …] in 1e-5° deltas]
        places: placeKeys.map((key) => [places.get(key).lat, places.get(key).cyr]),
        streets: streetRows,
    };
    const json = JSON.stringify(data);
    writeFileSync(OUT, json);
    const count = streetRows.reduce((sum, row) => sum + row[4].split('|').length, 0);
    console.log(`read ${total} rows; wrote ${count} addresses on ${streetRows.length} streets in ${placeKeys.length} places`);
    console.log(`${OUT}: ${(json.length / 1024).toFixed(0)} KB raw, ${(gzipSync(json, { level: 9 }).length / 1024).toFixed(0)} KB gzip`);
};

await main();
