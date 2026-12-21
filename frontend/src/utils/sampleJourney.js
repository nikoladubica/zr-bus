const toStop = (entry) => ({
    lat: Number(entry?.locations?.lat),
    lng: Number(entry?.locations?.lng),
    lat_name: entry?.locations?.lat_name,
    cyr_name: entry?.locations?.cyr_name,
});

export const buildSampleJourney = (data, allLinesLocations, number = '1') => {
    const route = data.flat().find((item) => String(item?.number) === number && item?.direction !== 'B');
    if (!route?.route?.coordinates) return null;

    const sequence = allLinesLocations
        .filter((entry) => entry?.lines?.id === route.line_id)
        .sort((a, b) => a.stop_number - b.stop_number);
    if (sequence.length < 4) return null;

    const find = (needle, fallback) => {
        const index = sequence.findIndex((entry) => entry?.locations?.lat_name?.toLowerCase().includes(needle));
        return index >= 0 ? index : fallback;
    };
    const i = find('centar', 0);
    let j = find('bolnica', Math.floor(sequence.length / 2));
    if (j <= i) j = Math.min(sequence.length - 1, i + Math.max(3, Math.floor(sequence.length / 3)));

    const stops = sequence.map(toStop);
    return {
        origin: { lat: stops[i].lat - 0.0016, lng: stops[i].lng - 0.0016, isUser: true },
        destination: { lat: stops[j].lat + 0.0012, lng: stops[j].lng + 0.0012, lat_name: stops[j].lat_name, cyr_name: stops[j].cyr_name },
        legs: [
            { type: 'walk', from: { lat: stops[i].lat - 0.0016, lng: stops[i].lng - 0.0016 }, to: stops[i] },
            { type: 'bus', number, color: route.hex_color, route: route.route, sequence: stops, i, j, boardLabel: stops[i], alightLabel: stops[j] },
            { type: 'walk', from: stops[j], to: { lat: stops[j].lat + 0.0012, lng: stops[j].lng + 0.0012 } },
        ],
    };
};
