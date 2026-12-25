# Map tiles

`zrenjanin.pmtiles` is a vector-tile extract of Zrenjanin and its villages from the Protomaps daily planet build
(Protomaps basemap layout v4, OpenStreetMap data, © OpenStreetMap contributors, ODbL).
The Home map reads it directly through HTTP range requests (`pmtiles:///tiles/zrenjanin.pmtiles`).

- Build date: **2026-12-21** (`https://build.protomaps.com/20261221.pmtiles`)
- Bounding box: `19.94,45.05,20.84,45.71` (the city and every village of the municipality)
- Max zoom: 15 (MapLibre overzooms beyond that)
- Size: ~22 MB (browsers only download the tiles they show)

Keep the box centred on the city (`20.39,45.38`), or zooming out and in again drifts away from it. If you change it, also update `TILES_BOUNDS` in `src/components/Elements/Map/mapStyles.js`.

## Regenerate

```bash
# brew install pmtiles   (or https://github.com/protomaps/go-pmtiles/releases)
# latest build date: https://maps.protomaps.com/builds/
pmtiles extract https://build.protomaps.com/20261221.pmtiles frontend/public/tiles/zrenjanin.pmtiles \
  --bbox=19.94,45.05,20.84,45.71 --maxzoom=15
```

## Hosting

The production web server must serve this file with HTTP range support
(`Accept-Ranges: bytes`, `206 Partial Content`). The service worker does not precache it.
