# Planner data files

Static files the trip planner loads on demand (not on app start). The service worker caches them at runtime
(stale-while-revalidate); they are not precached.

## `addresses.json`: street addresses

Every active house number in opština Zrenjanin (the city and its 22 villages) from the RGZ address register.

- Source: [RGZ Adresni registar](https://data.gov.rs/sr/datasets/adresni-registar/), layer `kucni_broj_ar`
  (CSV, updated weekly by RGZ), licensed under the Open Data Licence of the Republic of Serbia 1.0
  (attribution: Republički geodetski zavod). Credited on the About page.
- Built: 2026-12-23 from the RGZ export of 2026-12-23 (43,632 addresses, 976 streets, 22 places).
- Size: ~489 KB raw, ~176 KB gzip.
- Loaded the first time someone types 2+ characters in a planner place field or the desktop search.

Format: `places: [[latin, cyrillic]]` (index 0 is Zrenjanin) and
`streets: [[rgzStreetId, latin, cyrillic, placeIndex, "1|2|2A|…", [dLat, dLng, …]]]`. Coordinates are
1e-5° deltas, the first one from 0, in the same order as the house numbers. Planner links use
`addr:<rgzStreetId>-<houseNumber>`; RGZ street ids stay the same across refreshes.

```bash
cd frontend
node scripts/build-addresses.mjs            # downloads the ~150 MB national zip (needs `unzip`)
node scripts/build-addresses.mjs path/to/kucni_br_csv.zip
```

## `walk-graph.json`: walking network

The OpenStreetMap streets and footpaths within ~1–2 km of any address in `addresses.json`, so it covers the
city and every village but not the fields between them. Farm tracks, motorways and ways closed to pedestrians
are left out, as are islands shorter than 300 m. The planner uses it for the walk to the first stop,
between stops on a transfer, from the last stop, and for walk-only trips, and draws those walks along real
streets. Without it (still loading, failed, or a point more than 150 m from any street) the planner falls
back to the straight-line estimate in `src/utils/walking.js`.

- Source: © OpenStreetMap contributors (ODbL), queried through Overpass.
- Built: 2026-12-23 (7,140 junctions, 10,197 edges, ~1,280 km).
- Size: ~319 KB raw, ~116 KB gzip.

Format: `n` junction coordinates as 1e-5° deltas; `e` flat `[a, b, metres]` per edge; `g` per edge, the
intermediate points as 1e-5° deltas starting from junction `a` (`0` for a straight edge).

Build `addresses.json` first: the coverage area comes from it.

```bash
cd frontend
node scripts/build-walk-graph.mjs           # queries Overpass, saves the raw response to $TMPDIR/walk-graph-overpass.json
node scripts/build-walk-graph.mjs "$TMPDIR/walk-graph-overpass.json"   # rebuild from a saved response
```
