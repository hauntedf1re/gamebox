self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (u.origin !== self.location.origin || !u.pathname.startsWith("/__g/")) return;
  e.respondWith(
    caches.open("sx-games").then((c) => c.match(u.pathname)).then((r) =>
      r || new Response("This game isn't loaded. Close it and open it again from the site.", { status: 404, headers: { "content-type": "text/plain" } })
    )
  );
});
