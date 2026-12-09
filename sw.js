/* Elora — service worker (v18.6, caché v21.18).
   El documento HTML siempre se pide a la red (network-first): la página
   nunca debe servirse en caché vieja. Solo si la red falla se usa la
   copia en caché. Los iconos y el manifiesto usan cache-first.
   La caché se versiona por versión publicada y al activar se borran
   las cachés viejas. */
var CACHE = "elora-v21-18";
var ESTATICOS = [
  "/elora/manifest.webmanifest",
  "/elora/icon-192.png",
  "/elora/icon-512.png",
  "/elora/icon-180.png",
  "/elora/en.html",
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches
      .open(CACHE)
      .then(function (cache) {
        return cache.addAll(ESTATICOS);
      })
      .then(function () {
        return self.skipWaiting();
      })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches
      .keys()
      .then(function (nombres) {
        return Promise.all(
          nombres
            .filter(function (nombre) {
              return nombre !== CACHE;
            })
            .map(function (nombre) {
              return caches.delete(nombre);
            })
        );
      })
      .then(function () {
        return self.clients.claim();
      })
  );
});

function esDocumento(request) {
  var url = new URL(request.url);
  return (
    request.mode === "navigate" ||
    request.destination === "document" ||
    url.pathname === "/elora/" ||
    url.pathname === "/elora/index.html" ||
    url.pathname === "/elora/en.html"
  );
}

function esEstatico(request) {
  var url = new URL(request.url);
  return ESTATICOS.some(function (ruta) {
    return url.pathname === ruta;
  });
}

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;

  if (esDocumento(req)) {
    // network-first para el HTML: siempre a la red; la caché solo si falla.
    event.respondWith(
      fetch(req)
        .then(function (res) {
          var copia = res.clone();
          caches.open(CACHE).then(function (cache) {
            cache.put(req, copia);
          });
          return res;
        })
        .catch(function () {
          return caches.match(req);
        })
    );
    return;
  }

  if (esEstatico(req)) {
    // cache-first para iconos y manifiesto.
    event.respondWith(
      caches.match(req).then(function (res) {
        if (res) return res;
        return fetch(req).then(function (r) {
          var copia = r.clone();
          caches.open(CACHE).then(function (cache) {
            cache.put(req, copia);
          });
          return r;
        });
      })
    );
  }
  // Todo lo demás (fuentes, Firebase, Worker) sigue su curso normal,
  // sin intervención del service worker.
});
