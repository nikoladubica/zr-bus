import { clockLabel } from './departures';

const pointOf = (location) => ({
    lat: Number(location.lat),
    lng: Number(location.lng),
    lat_name: location.lat_name,
    cyr_name: location.cyr_name,
});

export const toPlannerPlace = (place) => {
    if (!place) return null;
    if (place.kind === 'stop') return { kind: 'stop', locationId: place.locationId };
    if (place.kind === 'me') return { kind: 'me', lat: place.lat, lng: place.lng };
    return { kind: 'point', lat: place.lat, lng: place.lng, label: place.label };
};

// walker (utils/walkGraph), when given, adds `path` ([[lng, lat], …] along streets) to walk legs.
export const buildJourney = ({ option, from, to, stopsById, routes, walker = null }) => {
    if (!option || !from || !to) return null;
    const locationOf = (id) => stopsById.get(id)?.location;
    const origin = { lat: from.lat, lng: from.lng, isUser: from.kind === 'me' };
    const destination = { lat: to.lat, lng: to.lng, label: to.label, time: clockLabel(option.arr) };
    const legs = [];

    const pushWalk = (a, b) => {
        if (a && b) legs.push({ type: 'walk', from: a, to: b, path: walker?.path(a, b) ?? null });
    };

    if (option.walkOnly) {
        pushWalk(origin, destination);
        return { origin, destination, legs };
    }

    const firstStop = locationOf(option.legs[0].fromLocationId);
    if (option.access?.from?.min > 0 && firstStop) pushWalk(origin, pointOf(firstStop));

    option.legs.forEach((leg, index) => {
        const sequence = leg.stops.map(locationOf).filter(Boolean).map(pointOf);
        if (sequence.length < 2) return;
        legs.push({
            type: 'bus',
            number: leg.number,
            color: leg.color,
            route: routes.get(Number(leg.lineId)) ?? null,
            sequence,
            i: 0,
            j: sequence.length - 1,
            boardLabel: sequence[0],
            boardTime: clockLabel(leg.dep),
            alightLabel: sequence[sequence.length - 1],
        });
        const transfer = option.transfersWalk[index];
        const next = option.legs[index + 1];
        if (transfer && next && transfer.fromLocationId !== transfer.toLocationId) {
            const a = locationOf(transfer.fromLocationId);
            const b = locationOf(transfer.toLocationId);
            if (a && b) pushWalk(pointOf(a), pointOf(b));
        }
    });

    const lastStop = locationOf(option.legs[option.legs.length - 1].toLocationId);
    if (option.access?.to?.min > 0 && lastStop) pushWalk(pointOf(lastStop), destination);

    return { origin, destination, legs };
};

export const leaveInfo = (option, nowMin, t) => {
    const mins = option.leave - nowMin;
    if (mins <= 0) return { text: t('planner.leaveNow'), soon: true };
    if (mins > 45) return { text: t('planner.leaveAt', { time: clockLabel(option.leave) }), soon: false };
    return { text: t('planner.leaveIn', { n: mins }), soon: mins <= 2 };
};
