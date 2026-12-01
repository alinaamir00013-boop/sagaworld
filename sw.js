// SagaWorld service worker — Web Push only (no caching, no offline shell).
// Scope: / (this file lives at the site root). Registered by main.js when a
// reader taps Follow. The Worker (sagaworld-push) sends JSON payloads:
//   {title, body, url, tag}  — tag is the story slug, so a re-send replaces
//   the earlier notification instead of stacking a second one.
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = {};
  }
  const title = typeof data.title === "string" && data.title ? data.title : "SagaWorld";
  const body = typeof data.body === "string" && data.body ? data.body : "A new story is waiting for you.";
  const url = typeof data.url === "string" && data.url ? data.url : "/";
  const tag = typeof data.tag === "string" && data.tag ? data.tag : "sagaworld-story";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: body,
      tag: tag,
      icon: "/favicon.svg",
      badge: "/favicon.svg",
      data: { url: url },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    (async () => {
      const target = new URL(url, self.location.origin);
      const clientsList = await clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of clientsList) {
        try {
          if (new URL(client.url).pathname === target.pathname) {
            await client.focus();
            return;
          }
        } catch (e) {
          /* ignore unparseable client URLs */
        }
      }
      if (clients.openWindow) {
        await clients.openWindow(url);
      }
    })()
  );
});
