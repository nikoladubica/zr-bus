import { getDistance } from '../helpers';

export const MAX_WAIT_MIN = 150;
export const MAX_HOP_MIN = 25;
export const BUS_M_PER_MIN = 330;

export const createRide = (rows, stopsById) => {
    let memo = new Map();

    const hopEstimate = (fromId, toId) => {
        const a = stopsById.get(fromId);
        const b = stopsById.get(toId);
        if (!a || !b) return 2;
        const meters = getDistance([a.lat, a.lng], [b.lat, b.lng]);
        return Math.max(1, Math.round(meters / BUS_M_PER_MIN));
    };

    const rideFrom = (lineId, i, tReady) => {
        const key = `${lineId}|${i}|${tReady}`;
        if (memo.has(key)) return memo.get(key);
        const seq = rows.get(lineId);
        const dep = seq?.[i]?.[1].find((time) => time >= tReady);
        let result = null;
        if (dep != null && dep <= tReady + MAX_WAIT_MIN) {
            const arr = [];
            arr[i] = dep;
            let cur = dep;
            for (let q = i + 1; q < seq.length; q += 1) {
                const next = seq[q][1].find((time) => time >= cur && time <= cur + MAX_HOP_MIN);
                cur = next != null ? next : cur + hopEstimate(seq[q - 1][0], seq[q][0]);
                arr[q] = cur;
            }
            result = { dep, arr };
        }
        memo.set(key, result);
        return result;
    };

    const clear = () => {
        memo = new Map();
    };

    return { rideFrom, clear };
};
