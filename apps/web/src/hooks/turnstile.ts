"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

import { TURNSTILE_SITE_KEY, turnstileEnabledFor, type TurnstileAction } from "@/lib/turnstile";

interface TurnstileApi {
  render: (element: HTMLElement, options: Record<string, unknown>) => string;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT_URL = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

let scriptPromise: Promise<TurnstileApi> | null = null;

const loadTurnstile = () => {
  scriptPromise ??= new Promise<TurnstileApi>((resolve, reject) => {
    if (window.turnstile) {
      resolve(window.turnstile);
      return;
    }
    const script = document.createElement("script");
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () =>
      window.turnstile ? resolve(window.turnstile) : reject(new Error("Turnstile did not load"));
    script.onerror = () => {
      scriptPromise = null;
      script.remove();
      reject(new Error("Turnstile did not load"));
    };
    document.head.appendChild(script);
  });
  return scriptPromise;
};

const subscribe = () => () => undefined;

/** Renders Cloudflare's widget into `ref` and hands back the token it issues. */
export const useTurnstile = (action: TurnstileAction) => {
  const enabled = useSyncExternalStore(
    subscribe,
    () => turnstileEnabledFor(window.location.hostname),
    () => false,
  );
  const ref = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!enabled || !element) return;
    let cancelled = false;
    loadTurnstile()
      .then((api) => {
        if (cancelled) return;
        widgetId.current = api.render(element, {
          sitekey: TURNSTILE_SITE_KEY,
          action,
          size: "flexible",
          // Takes no room unless Cloudflare needs the visitor to do something.
          appearance: "interaction-only",
          callback: (value: string) => {
            setToken(value);
            setFailed(false);
          },
          "expired-callback": () => setToken(null),
          "error-callback": () => {
            setToken(null);
            setFailed(true);
          },
        });
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      if (widgetId.current) window.turnstile?.remove(widgetId.current);
      widgetId.current = null;
    };
  }, [enabled, action]);

  const reset = useCallback(() => {
    setToken(null);
    if (widgetId.current) window.turnstile?.reset(widgetId.current);
  }, []);

  return { ref, enabled, token, ready: !enabled || Boolean(token), failed, reset };
};

export type Turnstile = ReturnType<typeof useTurnstile>;
