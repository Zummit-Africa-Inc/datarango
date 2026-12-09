"use client";

import { useCallback, useEffect, useState } from "react";

import { getApi } from "@datarango/api";
import { Label, Switch } from "@datarango/ui";

/**
 * Browser push for this device. The app's service worker (public/push-sw.js)
 * shows the notification; this registers it, subscribes with the server's
 * VAPID key and tells the platform where to send. Each browser is its own
 * device, so turning it off here leaves the user's other devices alone.
 */

export type PushState = "loading" | "unsupported" | "unconfigured" | "denied" | "off" | "on";

const SW_PATH = "/push-sw.js";

const vapidKey = () => process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

const supported = () =>
  typeof window !== "undefined" &&
  "serviceWorker" in navigator &&
  "PushManager" in window &&
  "Notification" in window;

/** The base64url VAPID key as the bytes PushManager wants. */
const keyBytes = (base64url: string) => {
  const padded = (base64url + "=".repeat((4 - (base64url.length % 4)) % 4))
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
};

/** "Chrome on Windows"-style, for the device list; nothing identifying. */
const deviceLabel = () => {
  const ua = navigator.userAgent;
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /Firefox\//.test(ua)
      ? "Firefox"
      : /Chrome\//.test(ua)
        ? "Chrome"
        : /Safari\//.test(ua)
          ? "Safari"
          : "Browser";
  const os = /Windows/.test(ua)
    ? "Windows"
    : /Mac OS X/.test(ua)
      ? "macOS"
      : /Android/.test(ua)
        ? "Android"
        : /iPhone|iPad/.test(ua)
          ? "iOS"
          : /Linux/.test(ua)
            ? "Linux"
            : "";
  return os ? `${browser} on ${os}` : browser;
};

const toBase64 = (buffer: ArrayBuffer | null) =>
  buffer ? btoa(String.fromCharCode(...new Uint8Array(buffer))) : "";

export const useWebPush = () => {
  const [state, setState] = useState<PushState>("loading");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!supported()) return setState("unsupported");
    if (!vapidKey()) return setState("unconfigured");
    if (Notification.permission === "denied") return setState("denied");
    const registration = await navigator.serviceWorker.getRegistration(SW_PATH);
    const subscription = await registration?.pushManager.getSubscription();
    setState(subscription ? "on" : "off");
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const enable = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      if ((await Notification.requestPermission()) !== "granted") {
        setState(Notification.permission === "denied" ? "denied" : "off");
        return;
      }
      const registration = await navigator.serviceWorker.register(SW_PATH);
      await navigator.serviceWorker.ready;
      const subscription =
        (await registration.pushManager.getSubscription()) ??
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: keyBytes(vapidKey()),
        }));
      await getApi().post("/platform/notifications/push-devices", {
        kind: "web",
        token: subscription.endpoint,
        p256dh: toBase64(subscription.getKey("p256dh")),
        auth: toBase64(subscription.getKey("auth")),
        label: deviceLabel(),
      });
      setState("on");
    } catch {
      setError("Push couldn't be turned on in this browser.");
    } finally {
      setBusy(false);
    }
  }, []);

  const disable = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const registration = await navigator.serviceWorker.getRegistration(SW_PATH);
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        await getApi()
          .post("/platform/notifications/push-devices/remove", { token: subscription.endpoint })
          .catch(() => undefined);
        await subscription.unsubscribe();
      }
      setState("off");
    } catch {
      setError("Push couldn't be turned off. Try again.");
    } finally {
      setBusy(false);
    }
  }, []);

  return { state, busy, error, enable, disable };
};

const HINT: Record<PushState, string> = {
  loading: "",
  unsupported: "This browser doesn't support push notifications.",
  unconfigured: "Push notifications aren't set up on this server yet.",
  denied: "Notifications are blocked for this site. Allow them in your browser's site settings.",
  off: "Get notifications on this device even when Datarango isn't open.",
  on: "This device gets push notifications. Other devices are set separately.",
};

/** The on/off switch for push on this browser, for a settings page. */
export const WebPushToggle = () => {
  const { state, busy, error, enable, disable } = useWebPush();
  const usable = state === "on" || state === "off";
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="space-y-0.5">
        <Label htmlFor="web-push" className="text-sm font-medium">
          Push notifications on this device
        </Label>
        <p className="text-muted-foreground text-sm">{error ?? HINT[state]}</p>
      </div>
      <Switch
        id="web-push"
        checked={state === "on"}
        disabled={!usable || busy}
        onCheckedChange={(on) => void (on ? enable() : disable())}
      />
    </div>
  );
};
