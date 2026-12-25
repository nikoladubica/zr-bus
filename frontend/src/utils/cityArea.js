import { position } from './enums';

// Zrenjanin and the nearest villages. Must match the bbox the .pmtiles file was extracted with
// (see public/tiles/README.md): anything outside it cannot be drawn on the map.
export const CITY_BOUNDS = [[20.28, 45.28], [20.50, 45.46]];

export const CITY_CENTER = position;

export const isInCityArea = (lat, lng) => {
    const [[west, south], [east, north]] = CITY_BOUNDS;
    return lat >= south && lat <= north && lng >= west && lng <= east;
};
