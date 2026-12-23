import { readFileSync } from 'node:fs';
import { register } from 'node:module';

const hooks = `export async function resolve(specifier, context, next) {
    try { return await next(specifier, context); } catch (error) {
        if (specifier.startsWith('.')) return next(specifier + '.js', context);
        throw error;
    }
}`;
register(`data:text/javascript,${encodeURIComponent(hooks)}`);

const { createPlanner } = await import('../src/utils/planner/index.js');

const [timetablePath, locationsPath] = process.argv.slice(2);
if (!timetablePath || !locationsPath) {
    console.error('usage: node scripts/planner-check.mjs <timetable.json> <lines-locations.json>');
    process.exit(1);
}

const timetable = JSON.parse(readFileSync(timetablePath, 'utf8'));
const entries = JSON.parse(readFileSync(locationsPath, 'utf8'));

const stopsById = new Map();
const linesById = new Map();
entries.forEach((entry) => {
    const loc = entry.locations;
    if (loc && !stopsById.has(loc.id)) stopsById.set(loc.id, { id: loc.id, lat: loc.lat, lng: loc.lng, name: loc.lat_name });
    const line = entry.lines;
    if (line && !linesById.has(line.id)) linesById.set(line.id, { id: line.id, number: line.number, color: line.hex_color });
});

const planner = createPlanner({ timetable, stops: [...stopsById.values()], lines: [...linesById.values()] });

const hm = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const nameOf = (id) => stopsById.get(id)?.name ?? id;
const stop = (locationId) => ({ kind: 'stop', locationId });
const nearCentar = { kind: 'me', lat: stopsById.get(104).lat + 0.0006, lng: stopsById.get(104).lng + 0.0006 };

const describe = (option) => {
    if (option.walkOnly) return `  [${option.tag ?? ''}] walk ${option.dur} min (${option.m} m) ${hm(option.leave)} -> ${hm(option.arr)}`;
    const legs = option.legs
        .map((leg) => `${leg.number}: ${nameOf(leg.fromLocationId)} ${hm(leg.dep)} -> ${nameOf(leg.toLocationId)} ${hm(leg.arr)}`)
        .join(' | ');
    return `  [${option.tag ?? ''}] ${option.key} leave ${hm(option.leave)} arr ${hm(option.arr)} dur ${option.dur} walk ${option.walk} tr ${option.transfers} :: ${legs}`;
};

const run = (title, from, to, options) => {
    const started = performance.now();
    const results = planner.plan(from, to, options);
    const ms = (performance.now() - started).toFixed(1);
    console.log(`\n${title} (${ms} ms, ${results.length} options)`);
    results.forEach((option) => console.log(describe(option)));
    return results;
};

const now = 16 * 60 + 38;
console.log(`planner hasService=${planner.hasService}`);
run('near Centar -> Bolnica (17)', nearCentar, stop(17), { at: now, now });
run('near Centar -> Zeleznicka (38)', nearCentar, stop(38), { at: now, now });
run('near Centar -> TC Big (96)', nearCentar, stop(96), { at: now, now });
run('Glavna autobuska (20) -> TC Big', stop(20), stop(96), { at: now, now });
run('Berbersko (13) -> TC Big', stop(13), stop(96), { at: now, now });
run('Fabrika stanica (97) -> Klek 2 (45)', stop(97), stop(45), { at: now, now });
const arrive = run('near Centar -> Bolnica, arrive by 18:00', nearCentar, stop(17), { at: 18 * 60, mode: 'arrive', now });
const first = planner.plan(nearCentar, stop(17), { at: now, now })[0];
console.log('\nlater(first option):');
planner.later(first, 2).forEach((option) => console.log(describe(option)));
console.log(`\nnearby departures from near Centar at ${hm(now)}:`);
planner.nearbyDepartures(nearCentar, { at: now, limit: 5 }).forEach((d) =>
    console.log(`  ${d.number} at ${nameOf(d.locationId)} ${hm(d.mins)} (walk ${d.walkMin} min)`),
);

const loopCheck = [];
[[104, 17], [17, 104], [38, 104], [4, 104], [77, 38]].forEach(([a, b]) => {
    planner.plan(stop(a), stop(b), { at: 8 * 60, now: 8 * 60 }).forEach((option) =>
        option.legs.forEach((leg) => {
            const seen = new Set(leg.stops.slice(0, -1));
            if (seen.has(leg.stops[leg.stops.length - 1])) loopCheck.push({ a, b, key: option.key });
        }),
    );
});
console.log(`\nloop-line legs that end where they began: ${loopCheck.length}`);

const sample = [];
for (let i = 0; i < 30; i += 1) {
    const ids = [...stopsById.keys()];
    const from = stop(ids[(i * 7) % ids.length]);
    const to = stop(ids[(i * 13 + 5) % ids.length]);
    const t = performance.now();
    planner.plan(from, to, { at: 9 * 60 + i * 20, now: 9 * 60 });
    sample.push(performance.now() - t);
}
sample.sort((a, b) => a - b);
console.log(`\n30 random plans: median ${sample[15].toFixed(1)} ms, max ${sample[29].toFixed(1)} ms`);
if (arrive.length === 0) process.exitCode = 1;
