# Map tiles

`zrenjanin.pmtiles` is a vector-tile extract of Zrenjanin from the Protomaps daily planet build
(Protomaps basemap layout v4, OpenStreetMap data, © OpenStreetMap contributors, ODbL).
The Home map reads it directly through HTTP range requests (`pmtiles:///tiles/zrenjanin.pmtiles`).

- Build date: **2026-12-21** (`https://build.protomaps.com/20261221.pmtiles`)
- Bounding box: `20.28,45.28,20.50,45.46` (the ticket bbox `20.30,45.30,20.48,45.44` plus a 0.02° margin)
- Max zoom: 15 (MapLibre overzooms beyond that)
- Size: ~4.4 MB

If you change the bbox, also update `TILES_BOUNDS` in `src/components/Elements/Map/mapStyles.js`.

## Regenerate

```bash
# brew install pmtiles   (or https://github.com/protomaps/go-pmtiles/releases)
# latest build date: https://maps.protomaps.com/builds/
pmtiles extract https://build.protomaps.com/20261221.pmtiles frontend/public/tiles/zrenjanin.pmtiles \
  --bbox=20.28,45.28,20.50,45.46 --maxzoom=15
```

## Hosting

The production web server must serve this file with HTTP range support
(`Accept-Ranges: bytes`, `206 Partial Content`). The service worker does not precache it.
