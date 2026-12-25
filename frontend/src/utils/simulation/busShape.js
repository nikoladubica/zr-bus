import { luminance } from '../helpers';
import { toLngLat } from './path';

export const BUS_LENGTH_M = 12;
const BUS_WIDTH_M = 2.5;
const LANE_OFFSET_M = 1.8;
const MIN_LENGTH_PX = 26;
const METERS_PER_PIXEL_Z0 = 54980;

const GLASS = '#101828';
const SKIRT = '#1d2433';

const mix = (hex, target, amount) => {
    const channel = (value, i) => parseInt(value.slice(1 + i * 2, 3 + i * 2), 16);
    const mixed = [0, 1, 2].map((i) => Math.round(channel(hex, i) * (1 - amount) + channel(target, i) * amount));
    return `#${mixed.map((value) => value.toString(16).padStart(2, '0')).join('')}`;
};

export const metersPerPixel = (zoom) => METERS_PER_PIXEL_Z0 / 2 ** zoom;

// A real bus is about 3 px long at z14, so it is enlarged until it reaches true size around z17.
export const busScale = (zoom) => Math.max(1, (MIN_LENGTH_PX * metersPerPixel(zoom)) / BUS_LENGTH_M);

const slicesCache = new Map();

const slicesOf = (color) => {
    if (!slicesCache.has(color)) {
        const roof = luminance(color) > 0.6 ? mix(color, '#000000', 0.12) : mix(color, '#ffffff', 0.45);
        slicesCache.set(color, [
            { from: 0, to: 0.5, color: SKIRT },
            { from: 0.5, to: 1.4, color },
            { from: 1.4, to: 2.3, color: GLASS },
            { from: 2.3, to: 3, color },
            // Roof hatch, set back from the front so the direction of travel is readable from above.
            { from: 3, to: 3.25, color: roof, back: -0.42, front: 0.22, width: 0.56 },
        ]);
    }
    return slicesCache.get(color);
};

export const busFeatures = (bus, scale) => {
    const heading = (bus.bearing * Math.PI) / 180;
    const [fx, fy] = [Math.sin(heading) * scale, Math.cos(heading) * scale];
    const point = (along, right) => toLngLat(bus.x + fx * along + fy * right, bus.y + fy * along - fx * right);
    const properties = { tripId: bus.tripId, number: bus.number };

    const slices = slicesOf(bus.color).map(({ from, to, color, back = -0.5, front = 0.5, width = 1 }) => {
        const [tail, nose] = [back * BUS_LENGTH_M, front * BUS_LENGTH_M];
        const left = LANE_OFFSET_M - (width * BUS_WIDTH_M) / 2;
        const right = LANE_OFFSET_M + (width * BUS_WIDTH_M) / 2;
        const corner = point(tail, left);
        return {
            type: 'Feature',
            geometry: { type: 'Polygon', coordinates: [[corner, point(tail, right), point(nose, right), point(nose, left), corner]] },
            properties: { ...properties, color, base: from * scale, height: to * scale },
        };
    });

    return [
        ...slices,
        { type: 'Feature', geometry: { type: 'Point', coordinates: point(0, LANE_OFFSET_M) }, properties },
    ];
};
