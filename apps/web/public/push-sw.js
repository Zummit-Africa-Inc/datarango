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
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      // Every inbox entry is pushed. While a dashboard page is in view it
      // already toasts new entries (useNotificationToasts in the learner
      // shell), so a system banner on top would say the same thing twice.
      // Browsers allow a silent push while a page of ours is visible.
      const toasting = windows.some(
        (w) => w.visibilityState === "visible" && new URL(w.url).pathname.startsWith("/dashboard"),
      );
      if (toasting) return undefined;
      return self.registration.showNotification(title, {
        body: data.body || "",
        icon: "/favicon.ico",
        // The inbox entry's id, so a repeat about the same entry replaces it.
        tag: data.id || undefined,
        // Urgent ones stay until dismissed.
        requireInteraction: data.priority === "urgent",
        data: { href: data.href || "/dashboard/notifications" },
      });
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
