const HOSTS = ["cdn.jsdelivr.net", "rawcdn.githack.com", "raw.githack.com", "raw.githubusercontent.com"];
const okHost = (h) => HOSTS.includes(h) || h.endsWith(".public.blob.vercel-storage.com");
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const r = e.request, u = new URL(r.url);
  // Game pages served at a real address (/__g/<id>.html)
  if (u.origin === self.location.origin && u.pathname.startsWith("/__g/")) {
    e.respondWith(
      caches.open("sx-games").then((c) => c.match(u.pathname)).then((x) =>
        x || new Response("This game isn't loaded. Close it and open it again from the site.", { status: 404, headers: { "content-type": "text/plain" } })
      )
    );
    return;
  }
  // Game files from known CDNs: cache after the first download so later plays load from disk
  if (r.method !== "GET" || r.headers.has("range") || !okHost(u.hostname)) return;
  e.respondWith((async () => {
    const c = await caches.open("sx-assets-v1");
    const hit = await c.match(r, { ignoreVary: true });
    if (hit) return hit;
    const res = await fetch(r);
    try {
      const len = +res.headers.get("content-length") || 0;
      if (res.status === 200 && res.type !== "opaque" && len < 80e6) {
        const q = await navigator.storage.estimate();
        if (!q.quota || q.usage < q.quota * 0.6) e.waitUntil(c.put(r, res.clone()).catch(() => {}));
      }
    } catch (_) {}
    return res;
  })());
});
