import * as maplibregl from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { Protocol } from 'pmtiles';
import { layers, namedFlavor } from '@protomaps/basemaps';

// maplibre-gl resolves its worker relative to import.meta.url, which bundlers don't emit.
maplibregl.setWorkerUrl(workerUrl);
maplibregl.addProtocol('pmtiles', new Protocol().tile);

// Passed as `mapLib` so react-map-gl renders with this configured instance, not its own copy.
export { maplibregl };

// Half of MapLibre's defaults (0.8 / -0.5); shared by native Ctrl+drag and our Cmd+drag.
export const ORBIT_ROTATE_SPEED = 0.4;
export const ORBIT_PITCH_SPEED = -0.25;

// Must match the bbox the .pmtiles file was extracted with (see public/tiles/README.md).
export const TILES_BOUNDS = [[20.28, 45.28], [20.50, 45.46]];

const OSM_ATTRIBUTION = '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors';
const PROTOMAPS_ATTRIBUTION = `<a href="https://protomaps.com" target="_blank" rel="noopener">Protomaps</a> ${OSM_ATTRIBUTION}`;

const ASSETS = 'https://protomaps.github.io/basemaps-assets';

const buildings3d = (theme) => ({
    id: 'buildings-3d',
    type: 'fill-extrusion',
    source: 'protomaps',
    'source-layer': 'buildings',
    minzoom: 14,
    paint: {
        'fill-extrusion-color': theme === 'dark' ? '#2a2a2e' : '#d9d6d0',
        'fill-extrusion-height': ['coalesce', ['get', 'height'], 6],
        'fill-extrusion-base': ['coalesce', ['get', 'min_height'], 0],
        'fill-extrusion-opacity': 0.9,
    },
});

const vectorStyle = (theme) => {
    const baseLayers = layers('protomaps', namedFlavor(theme), { lang: 'sr' }).flatMap((layer) =>
        // Flat footprints stay below z14 where the extrusion layer is hidden.
        layer.id === 'buildings' ? [{ ...layer, maxzoom: 14 }, buildings3d(theme)] : [layer],
    );

    return {
        version: 8,
        glyphs: `${ASSETS}/fonts/{fontstack}/{range}.pbf`,
        sprite: `${ASSETS}/sprites/v4/${theme}`,
        sources: {
            protomaps: {
                type: 'vector',
                url: 'pmtiles:///tiles/zrenjanin.pmtiles',
                attribution: PROTOMAPS_ATTRIBUTION,
            },
        },
        layers: baseLayers,
    };
};

const rasterStyle = (tiles, attribution = OSM_ATTRIBUTION) => ({
    version: 8,
    sources: {
        basemap: { type: 'raster', tiles, tileSize: 256, maxzoom: 19, attribution },
    },
    layers: [{ id: 'basemap', type: 'raster', source: 'basemap' }],
});

const OSM_TILES = ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'];

const cache = {};
const memo = (key, build) => (cache[key] ??= build());

export const getHomeStyle = (theme, retro) => {
    if (retro) return memo('home-retro', () => rasterStyle(OSM_TILES));
    const flavor = theme === 'dark' ? 'dark' : 'light';
    return memo(`home-${flavor}`, () => vectorStyle(flavor));
};

// Intercity corridors leave the PMTiles extract, so they need a world-wide raster basemap.
export const getCorridorStyle = (theme, retro) => {
    if (retro) return memo('corridor-retro', () => rasterStyle(OSM_TILES));
    if (theme === 'dark') {
        return memo('corridor-dark', () => rasterStyle(
            ['https://tiles.stadiamaps.com/tiles/alidade_smooth_dark/{z}/{x}/{y}.png'],
            `© <a href="https://stadiamaps.com" target="_blank" rel="noopener">Stadia Maps</a> ${OSM_ATTRIBUTION}`,
        ));
    }
    return memo('corridor-light', () => rasterStyle(
        ['a', 'b', 'c'].map((s) => `https://cartodb-basemaps-${s}.global.ssl.fastly.net/light_all/{z}/{x}/{y}.png`),
        `© <a href="https://carto.com/attributions" target="_blank" rel="noopener">CARTO</a> ${OSM_ATTRIBUTION}`,
    ));
};
