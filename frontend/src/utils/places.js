export const PLACES_KEY = 'zrbus_places';
export const PLACES_VERSION = 1;
export const MAX_CUSTOM_PLACES = 8;
export const PLACE_ICONS = ['pin', 'star', 'bookmark', 'shop', 'hospital', 'city', 'train', 'ticket'];

export const placeIcon = (place) => {
    if (place?.kind === 'home') return 'home';
    if (place?.kind === 'work') return 'work';
    return place?.icon || 'pin';
};

export const placeLabelKey = (place) => {
    if (place?.kind === 'home') return 'saved.home';
    if (place?.kind === 'work') return 'saved.work';
    return null;
};

const validTarget = (target) => {
    if (target?.type === 'stop') return target.locationId != null;
    if (target?.type === 'point') return Number.isFinite(Number(target.lat)) && Number.isFinite(Number(target.lng));
    return false;
};

export const sanitizePlaces = (list) => {
    const seen = new Set();
    let home = false;
    let work = false;
    let custom = 0;
    const out = [];
    (Array.isArray(list) ? list : []).forEach((place) => {
        if (!place?.id || seen.has(place.id) || !validTarget(place.target)) return;
        if (place.kind === 'home') {
            if (home) return;
            home = true;
        } else if (place.kind === 'work') {
            if (work) return;
            work = true;
        } else if (place.kind === 'custom') {
            if (custom >= MAX_CUSTOM_PLACES) return;
            custom += 1;
        } else return;
        seen.add(place.id);
        out.push(place);
    });
    return out;
};

export const placeTargetParam = (place) => {
    const target = place?.target;
    if (target?.type === 'stop') return `stop:${target.locationId}`;
    if (target?.type === 'point') return `pt:${Number(target.lat).toFixed(5)},${Number(target.lng).toFixed(5)}`;
    return null;
};

export const placeTargetCoords = (place, stopsById) => {
    const target = place?.target;
    if (target?.type === 'point') return { lat: Number(target.lat), lng: Number(target.lng) };
    if (target?.type === 'stop') {
        const location = stopsById?.get(target.locationId)?.location;
        if (location) return { lat: Number(location.lat), lng: Number(location.lng) };
    }
    return null;
};
