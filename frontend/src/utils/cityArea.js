import { position } from './enums';

// Zrenjanin and the nearest villages: who counts as being in the city. The map itself reaches further
// (`TILES_BOUNDS` in Map/mapStyles.js), so widening that must not widen this.
export const CITY_BOUNDS = [[20.28, 45.28], [20.50, 45.46]];

export const CITY_CENTER = position;

export const isInCityArea = (lat, lng) => {
    const [[west, south], [east, north]] = CITY_BOUNDS;
    return lat >= south && lat <= north && lng >= west && lng <= east;
};
