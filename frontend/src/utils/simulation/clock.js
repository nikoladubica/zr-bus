import { appNow, subscribeAppClock } from '../appClock';
import { belgradeMinuteOfDay } from '../planner/clock';

export const DAY_S = 24 * 60 * 60;

const wrap = (seconds) => ((seconds % DAY_S) + DAY_S) % DAY_S;

export const belgradeSecondOfDay = (date = appNow()) => belgradeMinuteOfDay(date) * 60 + date.getSeconds();

/** Simulated time of day in seconds. Knows nothing about vehicles, so any layer can share it. */
export const createSimClock = () => {
    const listeners = new Set();
    let base = 0;
    let anchor = 0;
    let state = { playing: false, speed: 1, started: false };
    let suspended = false;

    const running = () => state.playing && !suspended;
    const time = () => wrap(running() ? base + ((performance.now() - anchor) / 1000) * state.speed : base);

    const rebase = (seconds = time()) => {
        base = wrap(seconds);
        anchor = performance.now();
    };
    const update = (patch) => {
        state = { ...state, ...patch };
        listeners.forEach((listener) => listener());
    };

    const setPlaying = (playing) => {
        rebase();
        update({ playing });
    };
    const setSpeed = (speed) => {
        rebase();
        update({ speed });
    };
    const seek = (seconds) => {
        rebase(seconds);
        update({});
    };
    const goToNow = () => {
        rebase(belgradeSecondOfDay());
        update({ speed: 1, playing: true });
    };
    const start = ({ paused = false } = {}) => {
        if (state.started) return;
        rebase(belgradeSecondOfDay());
        update({ started: true, playing: !paused });
    };

    // While nobody is watching, real-time playback keeps up with the wall clock but
    // fast playback waits, otherwise hours would pass in a hidden tab.
    const setSuspended = (value) => {
        const next = value && state.speed > 1;
        if (next === suspended) return;
        rebase();
        suspended = next;
    };

    const subscribe = (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
    };

    return { time, getState: () => state, subscribe, setPlaying, setSpeed, seek, goToNow, start, setSuspended };
};

export const simClock = createSimClock();

subscribeAppClock(() => simClock.seek(belgradeSecondOfDay()));
