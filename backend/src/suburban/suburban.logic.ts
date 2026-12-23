// Pure helpers for the village ("prigradska mesta") pages, kept free of the database for tests.

export const CITY = 'Zrenjanin';

export type StopRow = {
    ll_id: number;
    stop_number: number;
    line_id: number;
    location_id: number;
    loc_lat_name: string;
    loc_cyr_name: string;
    city: string | null;
    lat: number | null;
    lng: number | null;
    number: string;
    line_lat_name: string;
    line_cyr_name: string;
    hex_color: string;
    direction: string | null;
    category: string;
    operator: string | null;
};

export type VillageStop = {
    id: number;
    stop_number: number;
    location: {
        id: number;
        lat_name: string;
        cyr_name: string;
        city: string | null;
        lat: number | null;
        lng: number | null;
    };
};

export type VillageLine = {
    id: number;
    number: string;
    category: string;
    direction: string | null;
    lat_name: string;
    cyr_name: string;
    hex_color: string;
    operator: string | null;
    // the village's own suburban line (it ends or starts there), not one passing through
    own: boolean;
    stops: VillageStop[];
    // the stop whose departures the village page shows for this line
    boardStop: VillageStop | null;
};

export type VillagePlan = { slug: string; name: string; lines: VillageLine[] };

const LATIN_FOLD: Record<string, string> = {
    č: 'c',
    ć: 'c',
    š: 's',
    ž: 'z',
    đ: 'dj',
};

export const villageSlug = (name: string): string =>
    name
        .toLowerCase()
        .replace(/[čćšžđ]/g, (ch) => LATIN_FOLD[ch])
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

const byName = (a: string, b: string) => a.localeCompare(b, 'sr-Latn');

/**
 * Groups the stop rows of city + suburban lines into one plan per village.
 * A village is the `city` of any stop outside Zrenjanin; every line with a stop there serves it.
 * `hasDepartures(llId)` tells whether a line stop has any departure times.
 */
export const planVillages = (
    rows: StopRow[],
    hasDepartures: (llId: number) => boolean,
): VillagePlan[] => {
    const lines = new Map<number, Omit<VillageLine, 'own' | 'boardStop'>>();
    for (const r of rows) {
        let line = lines.get(r.line_id);
        if (!line) {
            line = {
                id: r.line_id,
                number: r.number,
                category: r.category,
                direction: r.direction,
                lat_name: r.line_lat_name,
                cyr_name: r.line_cyr_name,
                hex_color: r.hex_color,
                operator: r.operator,
                stops: [],
            };
            lines.set(r.line_id, line);
        }
        line.stops.push({
            id: r.ll_id,
            stop_number: r.stop_number,
            location: {
                id: r.location_id,
                lat_name: r.loc_lat_name,
                cyr_name: r.loc_cyr_name,
                city: r.city,
                lat: r.lat == null ? null : Number(r.lat),
                lng: r.lng == null ? null : Number(r.lng),
            },
        });
    }
    for (const line of lines.values()) {
        line.stops.sort((a, b) => a.stop_number - b.stop_number || a.id - b.id);
    }

    const villages = new Set<string>();
    for (const line of lines.values()) {
        for (const s of line.stops) {
            if (s.location.city && s.location.city !== CITY)
                villages.add(s.location.city);
        }
    }

    const rank = (l: VillageLine) =>
        l.own ? 0 : l.category === 'city' ? 1 : 2;
    const terminus = (l: Omit<VillageLine, 'own' | 'boardStop'>) =>
        (l.direction === 'B' ? l.stops[0] : l.stops[l.stops.length - 1])
            ?.location.city ?? '';

    return [...villages].sort(byName).map((name) => {
        const serving: VillageLine[] = [];
        for (const line of lines.values()) {
            const here = line.stops.filter((s) => s.location.city === name);
            if (here.length === 0) continue;
            const own = line.category === 'suburban' && terminus(line) === name;
            const boardStop =
                here.find((s) => hasDepartures(s.id)) ??
                line.stops.find((s) => hasDepartures(s.id)) ??
                null;
            serving.push({ ...line, own, boardStop });
        }
        serving.sort(
            (a, b) =>
                rank(a) - rank(b) ||
                (a.category === 'city'
                    ? a.number.localeCompare(b.number, 'sr-Latn', {
                          numeric: true,
                      })
                    : byName(terminus(a), terminus(b))) ||
                (a.direction ?? '').localeCompare(b.direction ?? '') ||
                a.id - b.id,
        );
        return { slug: villageSlug(name), name, lines: serving };
    });
};
