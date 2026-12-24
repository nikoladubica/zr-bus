const MAX_OPTIONS = 5;
const MAX_LATE_VS_BEST_MIN = 30;
const TRANSFER_MARGIN_MIN = 3;
const MAX_LATE_VS_WALK_MIN = 8;

// An extra transfer has to earn its keep: TRANSFER_MARGIN_MIN better per transfer than every option with fewer.
const worthTransfers = (list, gain) => {
    const best = [];
    list.forEach((o) => {
        if (!o.walkOnly && (best[o.transfers] == null || gain(o) > best[o.transfers])) best[o.transfers] = gain(o);
    });
    return (o) => {
        for (let k = 0; k < o.transfers; k += 1) {
            if (best[k] != null && gain(o) <= best[k] + TRANSFER_MARGIN_MIN * (o.transfers - k)) return false;
        }
        return true;
    };
};

export const rankDeparture = (options, walk) => {
    let list = walk ? [...options, walk] : [...options];
    list.sort((a, b) => a.arr - b.arr || a.transfers - b.transfers || a.walk - b.walk || b.leave - a.leave);
    if (!list.length) return [];

    const top = list[0];
    const worth = worthTransfers(list, (o) => -o.arr);
    list = list.filter((o) => o.arr <= top.arr + MAX_LATE_VS_BEST_MIN && worth(o));
    if (walk) list = list.filter((o) => o.walkOnly || o.arr <= walk.arr + MAX_LATE_VS_WALK_MIN);
    list = list.slice(0, MAX_OPTIONS);

    list[0].tag = 'fast';
    const direct = list.find((o) => !o.walkOnly && !o.transfers);
    if (direct && !direct.tag) direct.tag = 'direct';
    const leastWalk = list.filter((o) => !o.walkOnly && !o.tag).sort((a, b) => a.walk - b.walk)[0];
    const taggedWalks = list.filter((o) => o.tag && !o.walkOnly).map((o) => o.walk);
    if (leastWalk && leastWalk.walk < Math.min(...taggedWalks)) leastWalk.tag = 'walk';
    return list;
};

export const rankArrival = (options, walk) => {
    const list = walk ? [...options, walk] : [...options];
    const worth = worthTransfers(list, (o) => o.leave);
    const kept = list.filter(worth);
    kept.sort((a, b) => b.leave - a.leave || a.transfers - b.transfers);
    const out = kept.slice(0, MAX_OPTIONS);
    if (out[0]) out[0].tag = 'latest';
    const direct = out.find((o) => !o.walkOnly && !o.transfers && !o.tag);
    if (direct && out[0]?.transfers) direct.tag = 'direct';
    return out;
};
