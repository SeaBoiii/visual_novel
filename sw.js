// Lets the story open without a connection. Always tries the network first, so
// a new version is never hidden behind an old copy.

const CACHE = "crosswinds-3";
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

// The paintings are fetched once the story is running, so they never hold it up.
const PLACES = [
  "terraces", "terraces_clear", "pass", "pass_clear", "guesthouse", "bedroom", "bedroom_dawn", "office", "office_dawn", "office_alert",
  "preschool", "preschool_evening", "hawker", "kitchen", "kitchen_day", "hospital", "haram", "corridor", "corridor_night",
  "gala", "airport", "airport_dawn", "waterfront", "waterfront_dawn", "busstop", "seoul", "almaty",
];
const PEOPLE = [
  "kira", "kira-formal", "kira-faces", "jannah", "jannah-formal", "jannah-faces", "dasha", "dasha-formal", "dasha-faces",
  "xinyi", "xinyi-formal", "xinyi-faces", "suhaila", "suhaila-white", "suhaila-home", "suhaila-faces",
];
const ART = [
  ...PEOPLE.map((name) => `assets/art/people/${name}.webp`),
  ...PLACES.flatMap((name) => [`assets/art/places/small/${name}.webp`, `assets/art/places/${name}.webp`]),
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

self.addEventListener("message", (event) => {
  if (event.data !== "art") return;
  event.waitUntil(caches.open(CACHE).then(async (cache) => {
    for (const file of ART) {
      if (!(await cache.match(file))) await cache.add(file).catch(() => {});
    }
  }));
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== location.origin) return;
  // A painting that's already here is shown at once, and refreshed for next time.
  if (new URL(request.url).pathname.includes("/assets/art/")) {
    const fresh = fetch(request).then(async (response) => {
      if (response.ok) await (await caches.open(CACHE)).put(request, response.clone());
      return response;
    });
    event.waitUntil(fresh.catch(() => {}));
    event.respondWith(caches.match(request).then((hit) => hit || fresh));
    return;
  }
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
