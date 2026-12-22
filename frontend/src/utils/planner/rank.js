const MAX_OPTIONS = 5;
const MAX_LATE_VS_BEST_MIN = 30;
const TRANSFER_MARGIN_MIN = 3;
const MAX_LATE_VS_WALK_MIN = 8;

export const rankDeparture = (options, walk) => {
    let list = walk ? [...options, walk] : [...options];
    list.sort((a, b) => a.arr - b.arr || a.transfers - b.transfers || a.walk - b.walk);
    if (!list.length) return [];

    const top = list[0];
    const directs = list.filter((o) => !o.walkOnly && !o.transfers);
    const bestDirect = directs.length ? Math.min(...directs.map((o) => o.arr)) : Infinity;
    list = list.filter((o) => o.arr <= top.arr + MAX_LATE_VS_BEST_MIN && !(o.transfers && o.arr >= bestDirect - TRANSFER_MARGIN_MIN));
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
    list.sort((a, b) => b.leave - a.leave || a.transfers - b.transfers);
    const out = list.slice(0, MAX_OPTIONS);
    if (out[0]) out[0].tag = 'latest';
    const direct = out.find((o) => !o.walkOnly && !o.transfers && !o.tag);
    if (direct && out[0]?.transfers) direct.tag = 'direct';
    return out;
};
