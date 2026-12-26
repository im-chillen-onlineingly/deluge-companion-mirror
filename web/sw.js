// Serves the saved copy first, so it opens instantly with or without a signal.
// A new build changes VERSION, which makes the browser save the new copy.
const VERSION = "companion-%VERSION%"
const FILES = ["./", "manifest.webmanifest", "icon-192.png", "icon-512.png"]
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()))
})
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("companion-") && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()))
})
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return
  const u = new URL(e.request.url)
  if (u.origin !== location.origin || /\.(pdf|html)$/.test(u.pathname) && !u.pathname.endsWith("/index.html")) return
  const key = e.request.mode === "navigate" ? "./" : e.request
  e.respondWith(caches.match(key, { ignoreSearch: true }).then((r) => r || fetch(e.request)))
})
