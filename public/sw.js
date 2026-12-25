// Offline support: keeps the app's own pages and files so tickets and the gate scanner open with no signal.
// API answers are never cached here; the app saves the few it needs itself (src/lib/offline.ts).
const CACHE = 'swiftpass-v1';
const OFFLINE_PAGES = ['/tickets', '/ops', '/admin'];

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

async function warm() {
  const cache = await caches.open(CACHE);
  for (const page of OFFLINE_PAGES) {
    const res = await fetch(page);
    if (!res.ok) continue;
    await cache.put(page, res.clone());
    const files = new Set((await res.text()).match(/\/_next\/static\/[^"'\\\s)]+/g));
    await Promise.all([...files, '/logo.png'].map(async (url) => (await cache.match(url)) || cache.add(url).catch(() => {})));
  }
}
self.addEventListener('message', (e) => e.data === 'warm' && e.waitUntil(warm().catch(() => {})));

self.addEventListener('fetch', (e) => {
  const { request } = e;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin || /^\/(v1|agent)\//.test(url.pathname)) return;
  e.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      // Built files never change under the same name, so the saved copy is as good as the server's.
      const saved = url.pathname.startsWith('/_next/static/') && (await cache.match(request));
      if (saved) return saved;
      try {
        const res = await fetch(request);
        if (res.ok) cache.put(request, res.clone());
        return res;
      } catch (err) {
        const fallback = await cache.match(request, { ignoreSearch: request.mode === 'navigate' });
        if (fallback) return fallback;
        throw err;
      }
    })(),
  );
});
