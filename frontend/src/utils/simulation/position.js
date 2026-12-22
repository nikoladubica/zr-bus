const DWELL_S = 15;
const MAX_DWELL_SHARE = 0.25;
const MIN_SPEED_M_PER_S = 4;
const RAMP_S = 8;
const MAX_RAMP_SHARE = 0.3;

// Timetable times are whole minutes; stops sharing one are spread evenly inside it.
const arrivalSeconds = (stops) => {
    const seconds = [];
    let i = 0;
    while (i < stops.length) {
        let end = i;
        while (end < stops.length && stops[end].arr === stops[i].arr) end += 1;
        for (let k = i; k < end; k += 1) seconds.push(stops[i].arr * 60 + ((k - i) * 60) / (end - i));
        i = end;
    }
    return seconds;
};

/** `legBetween(from, to)` returns `{ path, start, end }` for two consecutive trip stops. */
export const scheduleTrip = (trip, legBetween) => {
    const arrivals = arrivalSeconds(trip.stops);
    const legs = trip.stops.slice(1).map((stop, i) => {
        const leg = legBetween(trip.stops[i], stop);
        const available = arrivals[i + 1] - arrivals[i];
        const dwell = Math.min(DWELL_S, available * MAX_DWELL_SHARE);
        // A long gap over a short hop means waiting at the stop, not crawling along the street.
        const travel = Math.min(available - dwell, Math.max(RAMP_S, (leg.end - leg.start) / MIN_SPEED_M_PER_S));
        return { ...leg, arrive: arrivals[i + 1], depart: arrivals[i + 1] - travel };
    });
    return { ...trip, legs, start: arrivals[0], end: arrivals[arrivals.length - 1] + DWELL_S };
};

const eased = (u, travel) => {
    const ramp = Math.min(MAX_RAMP_SHARE, RAMP_S / travel);
    const peak = 1 / (1 - ramp);
    if (u < ramp) return (peak * u * u) / (2 * ramp);
    if (u > 1 - ramp) return 1 - (peak * (1 - u) * (1 - u)) / (2 * ramp);
    return peak * (u - ramp / 2);
};

/** Position of a scheduled trip at `t` (seconds since midnight), or null when it is not running. */
export const positionAt = (trip, t, headingWindow) => {
    if (t < trip.start || t >= trip.end) return null;
    const { legs } = trip;
    let i = legs.findIndex((leg) => t < leg.arrive);
    const arrived = i < 0;
    if (arrived) i = legs.length - 1;
    const leg = legs[i];
    const u = arrived ? 1 : Math.max(0, (t - leg.depart) / (leg.arrive - leg.depart));
    const { x, y, heading } = leg.path.at(leg.start + eased(u, leg.arrive - leg.depart) * (leg.end - leg.start), headingWindow);
    return { x, y, heading, atStop: u <= 0 || u >= 1, nextIndex: arrived ? -1 : i + 1 };
};
