import { precacheAndRoute, cleanupOutdatedCaches, matchPrecache } from 'workbox-precaching';
import { registerRoute } from 'workbox-routing';
import { StaleWhileRevalidate } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';
import { CacheableResponsePlugin } from 'workbox-cacheable-response';

precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();

const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const { origin: apiOrigin, pathname: apiPathname } = new URL(apiBase, self.location.origin);
const apiPath = apiPathname.replace(/\/?$/, '/');

// Replaced 'api-data', which also kept pages: in production the API shares the site's origin.
const API_CACHE = 'api-responses';

// A new version takes over at once; a page still on the old one recovers through reloadOnce (index.html).
self.addEventListener('install', (event) => {
  self.skipWaiting();
  // A page that is closing cannot wait for this worker, and its last report (visit time) would be lost.
  // Browsers without static routing still send it through the worker.
  event.addRoutes?.({ condition: { requestMethod: 'POST' }, source: 'network' });
});
self.addEventListener('activate', (event) => {
  event.waitUntil(Promise.all([self.clients.claim(), caches.delete('api-data')]));
});

// Always fresh: a cached page points to script files that the next deploy deletes, and then no map or app starts.
registerRoute(
  ({ request }) => request.mode === 'navigate',
  async ({ request }) => {
    try {
      return await fetch(request);
    } catch {
      return (await matchPrecache('index.html')) ?? Response.error();
    }
  }
);

// Reminders and the admin's account, logs and visits must never come from the cache.
const UNCACHED = ['push/', 'auth/', 'logs', 'visits'].map((path) => `${apiPath}${path}`);

registerRoute(
  ({ url }) =>
    url.origin === apiOrigin &&
    url.pathname.startsWith(apiPath) &&
    !UNCACHED.some((path) => url.pathname.startsWith(path)),
  new StaleWhileRevalidate({
    cacheName: API_CACHE,
    plugins: [
      new ExpirationPlugin({ maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 7 }),
      new CacheableResponsePlugin({ statuses: [0, 200] }),
    ],
  })
);

// Planner data (addresses, walking graph): fetched on first use, then served from cache and refreshed.
registerRoute(
  ({ url }) => url.origin === self.location.origin && url.pathname.startsWith('/data/') && url.pathname.endsWith('.json'),
  new StaleWhileRevalidate({
    cacheName: 'planner-data',
    plugins: [new CacheableResponsePlugin({ statuses: [200] })],
  })
);

const showAlert = ({ tag, title, body, url, highAlert }) =>
  self.registration.showNotification(title, {
    body,
    tag,
    renotify: true,
    icon: '/android-chrome-192x192.png',
    badge: '/notification-badge.png',
    data: { url },
    requireInteraction: highAlert === true,
    vibrate: highAlert ? [500, 150, 500, 150, 500, 400, 500, 150, 500, 150, 500] : [200, 100, 200],
  });

self.addEventListener('push', (event) => {
  event.waitUntil(showAlert(event.data.json()));
});

// Fallback for when the server cannot send: these timers die with the service worker.
const pending = new Map();

const clearPending = (tag) => {
  clearTimeout(pending.get(tag));
  pending.delete(tag);
};

self.addEventListener('message', (event) => {
  if (!event.data) return;
  const { type, tag, fireAt } = event.data;

  if (type === 'SCHEDULE_NOTIFICATION') {
    const delay = fireAt - Date.now();
    if (delay <= 0) return;
    clearPending(tag);
    pending.set(tag, setTimeout(() => {
      pending.delete(tag);
      showAlert(event.data);
    }, delay));
  }

  if (type === 'CANCEL_NOTIFICATION') clearPending(tag);
});

const openTrip = async (url) => {
  const [client] = await self.clients.matchAll({ type: 'window' });
  if (!client) return self.clients.openWindow(url);
  try {
    await client.focus();
    return await client.navigate(url);
  } catch {
    return self.clients.openWindow(url);
  }
};

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(openTrip(event.notification.data?.url ?? '/'));
});
