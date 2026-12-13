// Guarda solo los archivos de la app para abrirla sin conexión. Nunca guarda datos de GitHub.
const VERSION = "radar-v3";
const SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./css/app.css",
  "./icons/icon.svg",
  "./icons/icon-192.png",
  "./icons/apple-touch-icon.png",
  "./js/app.js",
  "./js/charts.js",
  "./js/config.js",
  "./js/crypto.js",
  "./js/data.js",
  "./js/db.js",
  "./js/dom.js",
  "./js/filters.js",
  "./js/format.js",
  "./js/github.js",
  "./js/motion.js",
  "./js/profile-defaults.js",
  "./js/session.js",
  "./js/ui.js",
  "./js/views/detail.js",
  "./js/views/home.js",
  "./js/views/list.js",
  "./js/views/profile.js",
  "./js/views/settings.js",
  "./js/views/unlock.js",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;
  // Red primero para tener siempre la última versión; caché si no hay conexión.
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(event.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(event.request).then((r) => r || caches.match("./index.html"))),
  );
});
