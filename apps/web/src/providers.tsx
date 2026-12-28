"use client";

import { type ReactNode } from "react";

import { ApiProvider, configureApi, getApi } from "@datarango/api";
import {
  SessionProvider,
  createAuthClient,
  tokenStore,
  useSessionStore,
  type SessionPayload,
} from "@datarango/auth";
import { CookieConsent, ThemeProvider, Toaster } from "@datarango/ui";

import { GoogleAnalytics } from "@/components/google-analytics";
import { GA_ID } from "@/lib/analytics";

const auth = createAuthClient();

configureApi({
  baseUrl: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080",
  getAccessToken: () => tokenStore.get(),
  getOrgId: () => useSessionStore.getState().activeOrgId,
  onUnauthorized: async () => (await auth.refresh()) !== null,
  onSessionExpired: () => useSessionStore.getState().clearSession(),
});

const loadSession = async (): Promise<SessionPayload | null> => {
  const token = await auth.refresh();
  if (!token) return null;
  return getApi().get<SessionPayload>("/me");
};

export const Providers = ({ children }: { children: ReactNode }) => {
  const activeOrgId = useSessionStore((s) => s.activeOrgId);

  return (
    <ThemeProvider>
      <ApiProvider orgId={activeOrgId}>
        <SessionProvider loadSession={loadSession}>
          {children}
          <CookieConsent categories={GA_ID ? ["embeds", "analytics"] : ["embeds"]} />
          {GA_ID && <GoogleAnalytics id={GA_ID} />}
          <Toaster />
        </SessionProvider>
      </ApiProvider>
    </ThemeProvider>
  );
};
