// Worn In works offline: page files come from the network first, photos and fonts from the cache first.
const CACHE = "worn-in-v1";
const SHELL = ["./", "index.html", "manifest.webmanifest", "app/style.css", "app/main.js", "app/store.js", "app/wrapped.js", "app/poster.js", "app/outfit.js", "app/tags.js", "app/seed.js",
  "tiers/items.js", "tiers/logic.js", "tiers/fonts/anybody.woff2", "tiers/fonts/barlow-500.woff2", "tiers/fonts/barlow-700.woff2"];
self.addEventListener("install", (e) => e.waitUntil(
  caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  // The old Fynn app served itself from this cache first. Clear it and reload its open pages, or they keep showing the old app.
  const old = (await caches.keys()).filter((k) => k.startsWith("fynn-") || (k.startsWith("worn-in-") && k !== CACHE));
  await Promise.all(old.map((k) => caches.delete(k)));
  await self.clients.claim();
  if (old.some((k) => k.startsWith("fynn-"))) for (const c of await self.clients.matchAll({ type: "window" })) c.navigate(c.url).catch(() => {});
})()));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  const keep = (res) => { if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy))); } return res; };
  if (/\/(img|fonts)\//.test(url.pathname)) e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then(keep)));
  // Always ask the server: its 10-minute browser cache could mix files from before and after an update.
  else e.respondWith(fetch(e.request, { cache: "no-cache" }).then(keep).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
