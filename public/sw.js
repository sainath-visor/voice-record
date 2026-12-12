// The network always comes first, so a new version shows at once. The saved copy is only for when there is none.
const CACHE = "voca-v1";
const PAGES = ["/", "/students", "/settings"];

self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(async (cache) => {
    // each page and the scripts it needs, so the first visit is enough
    for (const page of PAGES) {
      const res = await fetch(page);
      if (!res.ok) continue;
      const html = await res.clone().text();
      await cache.put(page, res);
      const files = [...new Set(html.match(/\/_next\/static\/[^"'\\ )]+/g) || [])];
      await Promise.all(files.map((f) => cache.add(f).catch(() => {})));
    }
  }));
});

self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(e.request);
      if (res.ok) cache.put(e.request, res.clone());
      return res;
    } catch (err) {
      const saved = (await cache.match(e.request, { ignoreVary: true })) || (e.request.mode === "navigate" && ((await cache.match(url.pathname)) || (await cache.match("/"))));
      if (saved) return saved;
      throw err;
    }
  })());
});
