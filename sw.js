// Lets the story open without a connection. Always tries the network first, so
// a new version is never hidden behind an old copy.

const CACHE = "crosswinds-1";
const FILES = [
  "./",
  "manifest.webmanifest",
  "data/story.json",
  "assets/css/base.css",
  "assets/css/player.css",
  "assets/js/audio.js",
  "assets/js/dom.js",
  "assets/js/engine.js",
  "assets/js/panel.js",
  "assets/js/player.js",
  "assets/js/stage.js",
  "assets/js/store.js",
  "assets/js/art/portraits.js",
  "assets/js/art/scenery.js",
  "assets/fonts/phudu.woff2",
  "assets/fonts/phudu-vi.woff2",
  "assets/fonts/literata.woff2",
  "assets/fonts/literata-vi.woff2",
  "assets/fonts/literata-italic.woff2",
  "assets/icons/icon.svg",
  "assets/icons/icon-192.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith("crosswinds-") && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== location.origin) return;
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok && !new URL(request.url).search) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request, { ignoreSearch: true }).then((hit) => hit || (request.mode === "navigate" ? caches.match("./") : Response.error()))),
  );
});
