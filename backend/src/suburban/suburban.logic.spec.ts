import { planVillages, StopRow, villageSlug } from './suburban.logic';

let llId = 0;
const stop = (
    line: {
        id: number;
        number: string;
        category: string;
        direction: string | null;
        name: string;
    },
    n: number,
    loc: { id: number; name: string; city: string },
): StopRow => ({
    ll_id: ++llId,
    stop_number: n,
    line_id: line.id,
    location_id: loc.id,
    loc_lat_name: loc.name,
    loc_cyr_name: loc.name,
    city: loc.city,
    lat: 45.3,
    lng: 20.4,
    number: line.number,
    line_lat_name: line.name,
    line_cyr_name: line.name,
    hex_color: '#000000',
    direction: line.direction,
    category: line.category,
    operator: 'Net bus',
});

const AS = { id: 20, name: 'Autobuska Stanica', city: 'Zrenjanin' };
const ECKA = { id: 30, name: 'Ečka glavni put', city: 'Ečka' };
const ECKA_I = { id: 31, name: 'Ečka I', city: 'Ečka' };
const PERLEZ = { id: 40, name: 'Perlez', city: 'Perlez' };
const CENTRUM = { id: 1, name: 'Centar', city: 'Zrenjanin' };

const perlezA = {
    id: 100,
    number: '',
    category: 'suburban',
    direction: 'A',
    name: 'Zrenjanin – Perlez',
};
const perlezB = {
    id: 101,
    number: '',
    category: 'suburban',
    direction: 'B',
    name: 'Perlez – Zrenjanin',
};
const line12 = {
    id: 11,
    number: '12',
    category: 'city',
    direction: null,
    name: 'Lukićevo – Kapetanija – Lukićevo',
};

const rows = (): StopRow[] => [
    stop(perlezB, 1, PERLEZ),
    stop(perlezB, 2, ECKA),
    stop(perlezB, 3, AS),
    stop(perlezA, 1, AS),
    stop(perlezA, 2, ECKA),
    stop(perlezA, 3, PERLEZ),
    stop(line12, 1, CENTRUM),
    stop(line12, 2, ECKA_I),
];

describe('villageSlug', () => {
    it('folds Serbian Latin letters and spaces', () => {
        expect(villageSlug('Banatski Despotovac')).toBe('banatski-despotovac');
        expect(villageSlug('Čenta')).toBe('centa');
        expect(villageSlug('Knićanin')).toBe('knicanin');
        expect(villageSlug('Farkaždin')).toBe('farkazdin');
        expect(villageSlug('Botoš')).toBe('botos');
    });
});

describe('planVillages', () => {
    it('lists every village outside Zrenjanin, sorted', () => {
        const plans = planVillages(rows(), () => true);
        expect(plans.map((p) => p.name)).toEqual(['Ečka', 'Perlez']);
    });

    it("puts the village's own lines first, A before B, then city lines, then lines passing through", () => {
        const plans = planVillages(rows(), () => true);
        const perlez = plans.find((p) => p.name === 'Perlez');
        expect(perlez.lines.map((l) => [l.id, l.own])).toEqual([
            [100, true],
            [101, true],
        ]);
        const ecka = plans.find((p) => p.name === 'Ečka');
        expect(ecka.lines.map((l) => [l.id, l.own])).toEqual([
            [11, false],
            [100, false],
            [101, false],
        ]);
    });

    it('shows departures at the first stop in the village, else at the first timed stop of the line', () => {
        const timed = new Set<number>();
        const all = rows();
        // suburban lines only have times on stop 1; line 12 has times everywhere
        for (const r of all)
            if (r.stop_number === 1 || r.line_id === 11) timed.add(r.ll_id);
        const plans = planVillages(all, (id) => timed.has(id));

        const ecka = plans.find((p) => p.name === 'Ečka');
        const board = (id: number) =>
            ecka.lines.find((l) => l.id === id).boardStop.location.lat_name;
        expect(board(11)).toBe('Ečka I');
        expect(board(100)).toBe('Autobuska Stanica');
        expect(board(101)).toBe('Perlez');

        const perlez = plans.find((p) => p.name === 'Perlez');
        expect(
            perlez.lines.find((l) => l.id === 101).boardStop.location.lat_name,
        ).toBe('Perlez');
    });

    it('has no board when a line has no departures at all', () => {
        const plans = planVillages(rows(), () => false);
        expect(plans[0].lines.every((l) => l.boardStop === null)).toBe(true);
    });
});
