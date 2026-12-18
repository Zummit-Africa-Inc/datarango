/* Datarango push service worker: shows a push and opens its link when clicked. */
/* global self, URL */

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "Datarango";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      icon: "/favicon.ico",
      tag: data.id || undefined,
      // Urgent ones stay until dismissed.
      requireInteraction: data.priority === "urgent",
      data: { href: data.href || "/dashboard/notifications" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const href =
    (event.notification.data && event.notification.data.href) || "/dashboard/notifications";
  // Our pages or https only; the server already enforces this.
  const url =
    href.startsWith("/") && !href.startsWith("//")
      ? new URL(href, self.location.origin).href
      : href;
  if (!url.startsWith(self.location.origin) && !url.startsWith("https://")) return;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      for (const w of windows) {
        if (w.url === url && "focus" in w) return w.focus();
      }
      return self.clients.openWindow(url);
    }),
  );
});
