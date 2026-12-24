"use client";

import { useSyncExternalStore } from "react";

import { appOrigin, resolveAppOrigin, type DatarangoApp } from "../lib/app-url";

const subscribe = () => () => {};

/**
 * The origin of another Datarango app on the deployment this page is served
 * from, for links in markup: `${useAppOrigin("web")}/signup`.
 *
 * The page's address is only known in the browser, so the server render uses
 * the configured `NEXT_PUBLIC_*_URL` (or nothing) and the browser's answer
 * replaces it at hydration. That keeps a hosted app from linking to the
 * `localhost` default it was built with. See `resolveAppOrigin`.
 */
export const useAppOrigin = (app: DatarangoApp): string =>
  useSyncExternalStore(
    subscribe,
    () => appOrigin(app),
    () => resolveAppOrigin(app, undefined, appOrigin(app)),
  );
