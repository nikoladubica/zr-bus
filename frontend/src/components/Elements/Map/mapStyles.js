import * as maplibregl from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { Protocol } from 'pmtiles';
import { layers, namedFlavor } from '@protomaps/basemaps';

// maplibre-gl resolves its worker relative to import.meta.url, which bundlers don't emit.
maplibregl.setWorkerUrl(workerUrl);
const pmtiles = new Protocol();
maplibregl.addProtocol('pmtiles', pmtiles.tile);

// Passed as `mapLib` so react-map-gl renders with this configured instance, not its own copy.
export { maplibregl };

// Half of MapLibre's defaults (0.8 / -0.5); shared by native Ctrl+drag and our Cmd+drag.
export const ORBIT_ROTATE_SPEED = 0.4;
export const ORBIT_PITCH_SPEED = -0.25;

// Must match the bbox the .pmtiles file was extracted with (see public/tiles/README.md).
// Centred on the city: at the lowest zoom maxBounds pins the camera to the middle of this box.
export const TILES_BOUNDS = [[19.94, 45.05], [20.84, 45.71]];
// Any lower and a phone screen spans the whole box, which locks the city behind the bottom sheet.
export const MIN_ZOOM = 10;

const OSM_ATTRIBUTION = '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors';
const PROTOMAPS_ATTRIBUTION = `<a href="https://protomaps.com" target="_blank" rel="noopener">Protomaps</a> ${OSM_ATTRIBUTION}`;

// Copied into public/map-assets: MapLibre holds a tile back until its label fonts arrive, so a slow third-party host blanks the map.
const ASSETS = `${typeof window === 'undefined' ? '' : window.location.origin}/map-assets`;

export const BASEMAP_SOURCE_ID = 'protomaps';
const BASEMAP_URL = 'pmtiles:///tiles/zrenjanin.pmtiles';

const tilesInView = (map) => {
    const manager = map.style?.tileManagers?.[BASEMAP_SOURCE_ID];
    return (manager?.getIds() ?? []).map((id) => manager.getTileByID(id));
};

// pmtiles remembers a failed first request forever, so it needs a fresh start. MapLibre never retries a failed source,
// and reloading the source leaves its failed tiles waiting forever, so those are reloaded one by one.
export const reloadBasemap = (map) => {
    pmtiles.tiles.clear();
    const tiles = tilesInView(map);
    const failed = tiles.filter((tile) => tile.state === 'errored').map((tile) => tile.tileID.canonical);
    if (failed.length) map.refreshTiles(BASEMAP_SOURCE_ID, failed);
    else if (!tiles.length) map.getSource(BASEMAP_SOURCE_ID)?.setUrl(BASEMAP_URL);
};

/** Whether the part of the basemap on screen is complete. MapLibre's own checks count failed tiles as loaded. */
export const isBasemapVisible = (map) => {
    const tiles = tilesInView(map);
    return tiles.length > 0 && tiles.every((tile) => tile.state === 'loaded');
};

export const MAP_COLORS = {
    light: { surface: '#ffffff', ink: '#0e1726', ink3: '#5f697d', accent: '#2f5bff', casing: '#ffffff' },
    dark: { surface: '#131a2b', ink: '#eef2f8', ink3: '#8590a6', accent: '#7391ff', casing: '#131a2b' },
};

const mute = (colors) => Object.fromEntries(
    Object.entries(colors).flatMap(([keys, value]) => keys.split(' ').map((key) => [key, value])),
);

const LIGHT_TUNING = mute({
    'background earth sand beach aerodrome': '#eef1f5',
    'park_a park_b wood_a wood_b scrub_a scrub_b zoo': '#e3eae7',
    'water': '#d3deec',
    'hospital school pedestrian industrial military glacier runway': '#e9ecf1',
    'buildings pier': '#e1e5eb',
    'other minor_service minor_a minor_b link major highway': '#ffffff',
    'minor_service_casing minor_casing link_casing major_casing_late major_casing_early highway_casing_late highway_casing_early': '#dfe3ea',
    'tunnel_other_casing tunnel_minor_casing tunnel_link_casing tunnel_major_casing tunnel_highway_casing': '#e4e8ee',
    'tunnel_other tunnel_minor tunnel_link tunnel_major tunnel_highway': '#f4f6f9',
    'bridges_other_casing bridges_minor_casing bridges_link_casing bridges_major_casing bridges_highway_casing': '#dfe3ea',
    'bridges_other bridges_minor bridges_link bridges_major bridges_highway': '#ffffff',
    'railway': '#d5dae3',
    'boundaries': '#cdd3de',
    'roads_label_minor roads_label_major ocean_label subplace_label city_label state_label country_label address_label': '#5f697d',
    'roads_label_minor_halo roads_label_major_halo subplace_label_halo city_label_halo state_label_halo address_label_halo': '#eef1f5',
});

const DARK_TUNING = mute({
    'background earth sand beach aerodrome': '#0e1424',
    'park_a park_b wood_a wood_b scrub_a scrub_b zoo': '#111c2a',
    'water': '#16233d',
    'hospital school pedestrian industrial military glacier runway': '#121a2c',
    'buildings pier': '#182036',
    'other minor_service minor_a minor_b link': '#1b2338',
    'major highway': '#222c45',
    'minor_service_casing minor_casing link_casing major_casing_late major_casing_early highway_casing_late highway_casing_early': '#0e1424',
    'tunnel_other_casing tunnel_minor_casing tunnel_link_casing tunnel_major_casing tunnel_highway_casing': '#0e1424',
    'tunnel_other tunnel_minor tunnel_link tunnel_major tunnel_highway': '#161d31',
    'bridges_other_casing bridges_minor_casing bridges_link_casing bridges_major_casing bridges_highway_casing': '#0e1424',
    'bridges_other bridges_minor bridges_link bridges_major bridges_highway': '#222c45',
    'railway': '#263050',
    'boundaries': '#2a3452',
    'roads_label_minor roads_label_major ocean_label subplace_label city_label state_label country_label address_label': '#8590a6',
    'roads_label_minor_halo roads_label_major_halo subplace_label_halo city_label_halo state_label_halo address_label_halo': '#0e1424',
});

const tunedFlavor = (theme) => {
    const base = namedFlavor(theme);
    const tuning = theme === 'dark' ? DARK_TUNING : LIGHT_TUNING;
    // `pois` is a per-category colour map, not a single colour; mute every category to the label ink.
    const pois = Object.fromEntries(Object.keys(base.pois).map((key) => [key, tuning.roads_label_minor]));
    return { ...base, ...tuning, pois };
};

const buildings3d = (theme) => ({
    id: 'buildings-3d',
    type: 'fill-extrusion',
    source: 'protomaps',
    'source-layer': 'buildings',
    minzoom: 14,
    paint: {
        'fill-extrusion-color': theme === 'dark' ? '#1f2842' : '#dde1e8',
        'fill-extrusion-height': ['coalesce', ['get', 'height'], 6],
        'fill-extrusion-base': ['coalesce', ['get', 'min_height'], 0],
        'fill-extrusion-opacity': 0.9,
    },
});

const vectorStyle = (theme) => {
    const baseLayers = layers('protomaps', tunedFlavor(theme), { lang: 'sr' }).flatMap((layer) =>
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
                url: BASEMAP_URL,
                attribution: PROTOMAPS_ATTRIBUTION,
            },
        },
        layers: baseLayers,
    };
};

const OSM_TILES = ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'];

const DARK_RASTER_PAINT = {
    'raster-brightness-max': 0.45,
    'raster-saturation': -0.6,
    'raster-contrast': 0.2,
};

const rasterStyle = (paint = {}) => ({
    version: 8,
    sources: {
        basemap: { type: 'raster', tiles: OSM_TILES, tileSize: 256, maxzoom: 19, attribution: OSM_ATTRIBUTION },
    },
    layers: [{ id: 'basemap', type: 'raster', source: 'basemap', paint }],
});

const cache = {};
const memo = (key, build) => (cache[key] ??= build());

export const getHomeStyle = (theme) => {
    const flavor = theme === 'dark' ? 'dark' : 'light';
    return memo(`home-${flavor}`, () => vectorStyle(flavor));
};

// Corridors leave the PMTiles extract; keyless OSM raster tiles (dimmed in dark mode) cover them.
export const getCorridorStyle = (theme) => {
    if (theme === 'dark') return memo('corridor-dark', () => rasterStyle(DARK_RASTER_PAINT));
    return memo('corridor-light', () => rasterStyle());
};
