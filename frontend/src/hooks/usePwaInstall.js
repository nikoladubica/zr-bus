import { useSyncExternalStore } from 'react';

const listeners = new Set();
let deferredPrompt = null;
let installed = false;

const emit = () => listeners.forEach((listener) => listener());

if (typeof window !== 'undefined') {
    installed =
        window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;

    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredPrompt = e;
        emit();
    });
    window.addEventListener('appinstalled', () => {
        installed = true;
        deferredPrompt = null;
        emit();
    });
}

const subscribe = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};

export const isPwaInstalled = () => installed;

const getSnapshot = () => deferredPrompt !== null && !installed;

const install = async () => {
    const prompt = deferredPrompt;
    if (!prompt) return;
    deferredPrompt = null;
    emit();
    await prompt.prompt();
};

const usePwaInstall = () => {
    const canInstall = useSyncExternalStore(subscribe, getSnapshot, () => false);
    return { canInstall, install };
};

export default usePwaInstall;
