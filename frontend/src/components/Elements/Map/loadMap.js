const RETRY_DELAYS_MS = [1000, 3000];

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// After a deploy the script this page asks for may no longer exist; only a page reload brings the new name.
const loadMap = async () => {
    for (const delay of RETRY_DELAYS_MS) {
        try {
            return await import('./Map');
        } catch {
            await wait(delay);
        }
    }
    try {
        return await import('./Map');
    } catch (error) {
        if (navigator.onLine && window.zrbusReload?.()) return new Promise(() => {});
        throw error;
    }
};

export default loadMap;
