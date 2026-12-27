const CACHE = "ale-nails-report-export-1";
const PRECACHE = [
  "./",
  "./assets/index-BdV4O6W0.css",
  "./assets/index-IkLj-DcJ.js",
  "./ios-install.js",
  "./report-export.js",
  "./assets/lora-latin-600-normal-DyFzY74w.woff2",
  "./assets/lora-latin-700-normal-DB6CGeNd.woff2",
  "./assets/plus-jakarta-sans-latin-400-normal-DltAH6JV.woff2",
  "./assets/plus-jakarta-sans-latin-500-normal-DrRwA2q0.woff2",
  "./assets/plus-jakarta-sans-latin-600-normal-De5baFTn.woff2",
  "./assets/plus-jakarta-sans-latin-700-normal-cFkvzEPX.woff2",
  "./icons/apple-touch-icon.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon.svg",
  "./manifest.json",
  "./og.jpg",
  "./index.html"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))),
    ).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put("./index.html", copy));
          return response;
        })
        .catch(() => caches.match("./index.html")),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      const fetched = fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);
      return cached || fetched;
    }),
  );
});
