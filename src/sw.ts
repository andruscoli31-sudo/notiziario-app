/// <reference lib="webworker" />
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { CacheFirst } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';

declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: { url: string; revision: string | null }[] };

precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();
registerRoute(new NavigationRoute(createHandlerBoundToURL('index.html')));
registerRoute(
  ({ url }) => /^[abc]\.tile\.openstreetmap\.org$/.test(url.hostname),
  new CacheFirst({ cacheName: 'osm-tiles', plugins: [new ExpirationPlugin({ maxEntries: 200, maxAgeSeconds: 7 * 86400 })] }),
);

self.addEventListener('install', () => void self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

interface PushData {
  title?: string;
  body?: string;
  url?: string;
  tag?: string;
}

// Notifica «bollettino pronto». Su iOS ogni push deve mostrare una notifica.
self.addEventListener('push', (event) => {
  let d: PushData = {};
  try {
    d = (event.data?.json() ?? {}) as PushData;
  } catch {
    d = { title: 'Notiziario', body: event.data?.text() };
  }
  event.waitUntil(
    self.registration.showNotification(String(d.title ?? 'Notiziario').slice(0, 100), {
      body: String(d.body ?? '').slice(0, 200),
      tag: d.tag,
      icon: 'icon-192.png',
      badge: 'icon-192.png',
      data: { url: d.url },
    }),
  );
});

/** Solo percorsi interni dell'app (#/...): mai URL esterni. */
function safeTarget(url: unknown): string {
  return typeof url === 'string' && url.startsWith('#/') ? url : '#/bulletins';
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const hash = safeTarget((event.notification.data as { url?: string } | null)?.url);
  event.waitUntil(
    (async () => {
      const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const open = wins.find((w) => w.url.startsWith(self.registration.scope));
      if (open) {
        await open.focus();
        open.postMessage({ type: 'open-hash', hash });
      } else {
        await self.clients.openWindow(new URL(hash, self.registration.scope).href);
      }
    })(),
  );
});
