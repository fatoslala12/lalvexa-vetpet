const CACHE = "lalvexa-portal-v1";
const PRECACHE = ["/portali", "/icons/icon-192.png", "/icons/icon-512.png", "/brand/lalvexa-vetpet-stacked.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  event.respondWith(
    fetch(request)
      .then((response) => {
        const copy = response.clone();
        if (response.ok && new URL(request.url).origin === self.location.origin) {
          caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => undefined);
        }
        return response;
      })
      .catch(() => caches.match(request).then((cached) => cached || caches.match("/portali"))),
  );
});

self.addEventListener("push", (event) => {
  const data = event.data ? event.data.json() : { title: "LalVexa VetPet", body: "Ke një njoftim të ri." };
  event.waitUntil(self.registration.showNotification(data.title || "LalVexa VetPet", {
    body: data.body || "",
    data: { href: data.href || "/portali" },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const href = event.notification.data?.href || "/portali";
  event.waitUntil(self.clients.openWindow(href));
});
