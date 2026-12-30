// SIGMA-MECTS Service Worker — PWA offline support + push notifications
const SHELL_CACHE = "sigma-shell-v1";
const SHELL_ASSETS = ["/", "/index.html", "/manifest.json"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== SHELL_CACHE && k !== "mects-chat-v1").map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Estratégia: network-first para navegação, cache-first para estáticos
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  // Ignora API calls do Base44 (dados sensíveis, auth, tokens) — nunca em cache
  if (url.hostname.includes("base44") || url.pathname.startsWith("/api/") || url.pathname.startsWith("/functions/")) {
    return;
  }

  // Navegação: network-first com fallback para shell em cache
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(SHELL_CACHE).then((c) => c.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match("/")))
    );
    return;
  }

  // Estáticos (JS, CSS, fontes): cache-first com actualização em segundo plano
  if (req.destination === "style" || req.destination === "script" || req.destination === "font" || req.destination === "image") {
    event.respondWith(
      caches.match(req).then((cached) => {
        const networkFetch = fetch(req)
          .then((res) => {
            if (res && res.status === 200) {
              const copy = res.clone();
              caches.open(SHELL_CACHE).then((c) => c.put(req, copy));
            }
            return res;
          })
          .catch(() => cached);
        return cached || networkFetch;
      })
    );
    return;
  }
});

// Notificações geradas pela app via reg.showNotification({ data: url })
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = event.notification.data || "/";

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url && "focus" in client) {
          client.postMessage({ type: "open-chat" });
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});

// Push
self.addEventListener("push", (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch (e) {}
  const title = data.title || "SIGMA-MECTS";
  const options = {
    body: data.body || "",
    icon: "https://media.base44.com/images/public/6996fba6fde677717ea5bea4/611ef03f8_MECTS1.jpg",
    badge: "https://media.base44.com/images/public/6996fba6fde677717ea5bea4/611ef03f8_MECTS1.jpg",
    data: data.url || "/",
    vibrate: [100, 50, 100],
  };
  event.waitUntil(self.registration.showNotification(title, options));
});
