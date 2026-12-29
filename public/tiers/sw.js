// Top Drawer works offline: page files come from the network first, photos and fonts from the cache first.
const CACHE = "top-drawer-v1";
const SHELL = ["./", "index.html", "style.css", "app.js", "logic.js", "items.js", "manifest.webmanifest", "fonts/anybody.woff2", "fonts/barlow-500.woff2", "fonts/barlow-700.woff2"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
// Only this app's own caches: the main Fynn app shares this site
self.addEventListener("activate", (e) => e.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("top-drawer-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  const keep = (res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return res; };
  if (/\/(img|fonts)\//.test(url.pathname)) e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then(keep)));
  else e.respondWith(fetch(e.request).then(keep).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
