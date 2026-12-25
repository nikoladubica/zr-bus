import { parseAddressParam } from './addresses';

export const PLANNER_PATH = '/planer';

export const clockToMinutes = (value) => {
    const match = /^(\d{1,2}):(\d{2})$/.exec(value ?? '');
    if (!match) return null;
    const hours = Number(match[1]);
    const minutes = Number(match[2]);
    return hours > 23 || minutes > 59 ? null : hours * 60 + minutes;
};

export const minutesToClock = (mins) => {
    const h = Math.floor(mins / 60) % 24;
    return `${String(h).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
};

export const parsePlaceParam = (raw) => {
    if (!raw) return null;
    if (raw === 'me') return { type: 'me' };
    const split = raw.indexOf(':');
    if (split < 0) return null;
    const kind = raw.slice(0, split);
    const rest = raw.slice(split + 1);
    if (kind === 'stop' && /^\d+$/.test(rest)) return { type: 'stop', locationId: Number(rest) };
    if (kind === 'place' && rest) return { type: 'place', id: rest };
    if (kind === 'addr') {
        const address = parseAddressParam(rest);
        if (address) return { type: 'addr', ...address };
    }
    if (kind === 'pt') {
        const [lat, lng] = rest.split(',').map(Number);
        if (Number.isFinite(lat) && Number.isFinite(lng)) return { type: 'pt', lat, lng };
    }
    return null;
};

export const pointParam = (lat, lng) => `pt:${Number(lat).toFixed(5)},${Number(lng).toFixed(5)}`;
