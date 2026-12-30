import { isPwaInstalled } from '../hooks/usePwaInstall';
import { PUSH_KEY, PUSH_REMINDERS, REMINDER_FAILED } from './api';

const STORAGE_KEY = 'zrbus_reminders';
const READY_TIMEOUT_MS = 8000;
const REQUEST_TIMEOUT_MS = 8000;

export const isAppleMobile = () =>
    /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

// iOS stops the service worker soon after the app leaves the screen, so its timer cannot be relied on there.
const canRemindLocally = () => !isAppleMobile();

const load = () => {
    if (typeof localStorage === 'undefined') return {};
    try {
        const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
        const isPending = ({ fireAt, via }) => fireAt > Date.now() && (via === 'push' || canRemindLocally());
        return Object.fromEntries(Object.entries(stored).filter(([, entry]) => isPending(entry)));
    } catch {
        return {};
    }
};

const listeners = new Set();
let reminders = load();

const update = (next) => {
    reminders = next;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(reminders));
    listeners.forEach((listener) => listener());
};

const forget = (tag) => {
    const next = { ...reminders };
    delete next[tag];
    update(next);
};

/** Pending reminders by tag. `via` is 'push' (sent by the server) or 'local' (only while the app is alive). */
export const getReminders = () => reminders;

export const subscribeReminders = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};

/** 'ok', 'install' (iPhone and iPad allow notifications only in the installed app) or 'none'. */
export const notificationSupport = () => {
    if ('Notification' in window && 'serviceWorker' in navigator) return 'ok';
    return isAppleMobile() ? 'install' : 'none';
};

const withTimeout = (promise, ms) =>
    Promise.race([
        promise,
        new Promise((_, reject) => {
            setTimeout(() => reject(new Error('service worker not ready')), ms);
        }),
    ]);

const serviceWorkerReady = () => withTimeout(navigator.serviceWorker.ready, READY_TIMEOUT_MS);

const request = async (url, method = 'GET', body) => {
    const response = await fetch(url, {
        method,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        ...(body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    });
    if (!response.ok) throw new Error(`push: HTTP ${response.status}`);
    return response.json();
};

const decodeKey = (key) =>
    Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (char) => char.charCodeAt(0));

const sameKey = (buffer, key) => {
    if (!buffer) return false;
    const bytes = new Uint8Array(buffer);
    return bytes.length === key.length && bytes.every((byte, i) => byte === key[i]);
};

const subscribeToPush = async (registration) => {
    const { publicKey } = await request(PUSH_KEY);
    const key = decodeKey(publicKey);
    const existing = await registration.pushManager.getSubscription();
    if (existing) {
        if (sameKey(existing.options.applicationServerKey, key)) return existing;
        await existing.unsubscribe();
    }
    return registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
};

/** Tells the admin log why push did not work. Never disturbs the visitor. */
const reportFailure = (error) => {
    fetch(REMINDER_FAILED, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: `${error.name}: ${error.message}`, installed: isPwaInstalled() }),
        keepalive: true,
    }).catch(() => {});
};

/** Resolves to 'ok', 'blocked' (no permission), 'unavailable' (iPhone and iPad without push) or 'failed'. */
export const addReminder = async (tag, reminder) => {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') return 'blocked';

    let registration;
    try {
        registration = await serviceWorkerReady();
    } catch (error) {
        reportFailure(error);
        return 'failed';
    }

    let sent = {};
    try {
        const subscription = await subscribeToPush(registration);
        await request(PUSH_REMINDERS, 'POST', { ...reminder, tag, subscription });
        sent = { via: 'push', endpoint: subscription.endpoint };
    } catch (error) {
        reportFailure(error);
        if (!canRemindLocally()) return 'unavailable';
        registration.active.postMessage({ ...reminder, tag, type: 'SCHEDULE_NOTIFICATION' });
        sent = { via: 'local' };
    }
    update({ ...reminders, [tag]: { ...reminder, ...sent } });
    return 'ok';
};

/** False when the server could not be told: the alert will still arrive, so the reminder stays listed. */
export const removeReminder = async (tag) => {
    const entry = reminders[tag];
    if (!entry) return true;
    try {
        if (entry.via === 'push') await request(PUSH_REMINDERS, 'DELETE', { endpoint: entry.endpoint, tag });
        else (await serviceWorkerReady()).active.postMessage({ type: 'CANCEL_NOTIFICATION', tag });
    } catch {
        return false;
    }
    forget(tag);
    return true;
};

const restoreLocal = async () => {
    const local = Object.entries(reminders).filter(([, entry]) => entry.via !== 'push');
    if (!local.length) return;
    const { active } = await navigator.serviceWorker.ready;
    local.forEach(([tag, entry]) => active.postMessage({ ...entry, tag, type: 'SCHEDULE_NOTIFICATION' }));
};

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
    restoreLocal();
    navigator.serviceWorker.addEventListener('controllerchange', restoreLocal);
}
