"use client";

import { useTranslations } from "next-intl";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";

import { getApi, useApi } from "@datarango/api";
import { createAuthClient, useAuthStatus, useSessionStore, useUser } from "@datarango/auth";
import {
  AuthSplitLayout,
  InviteAccept,
  Loader,
  type AcceptedInvite,
  type InvitePreview,
  useAppOrigin,
} from "@datarango/ui";

const auth = createAuthClient();
const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

/**
 * Accepting an invitation to a staff role (manager, instructor, admin or a
 * custom role with org permissions). Open to guests, who accept with a code
 * emailed to the invited address; joining opens the organization here.
 */
export default function ConsoleInvitePage() {
  const t = useTranslations("console.signin");
  const WEB_URL = useAppOrigin("web");
  return (
    <AuthSplitLayout
      audience="org"
      footer={
        <a className="hover:text-foreground" href={`${WEB_URL}/terms-of-use`}>
          {t("terms")}
        </a>
      }
      homeHref={`${WEB_URL}/for-teams`}
    >
      <Suspense fallback={<Loader />}>
        <Invite />
      </Suspense>
    </AuthSplitLayout>
  );
}

const Invite = () => {
  const { token } = useParams<{ token: string }>();
  const t = useTranslations("console.inviteDone");
  const params = useSearchParams();
  const status = useAuthStatus();
  const user = useUser();
  const WEB_URL = useAppOrigin("web");

  const preview = useApi.query<InvitePreview>(
    ["invite-preview", token, user?.id ?? "guest"],
    `/invites/${token}`,
    { orgScoped: false, enabled: !!token && status !== "loading" },
  );

  // A learner invitation opened here belongs to the web app.
  const elsewhere = otherApp(preview.data?.acceptUrl);
  useEffect(() => {
    if (elsewhere) window.location.replace(`${elsewhere}${window.location.search}`);
  }, [elsewhere]);

  if (elsewhere) return <Loader />;

  const welcome = params.get("welcome");
  return (
    <InviteAccept
      legalBaseUrl={WEB_URL}
      token={token}
      apiUrl={API_URL}
      preview={preview.data}
      loading={status === "loading" || preview.isLoading}
      invalid={!!preview.error}
      signedIn={status === "authenticated"}
      signedInEmail={user?.email}
      onSwitchAccount={() => auth.signOut(`/invite/${token}`)}
      signInHref={`/signin?returnTo=${encodeURIComponent(`/invite/${token}`)}`}
      joinSignedIn={(acceptPolicy) =>
        getApi().post<AcceptedInvite>(
          `/invites/${token}/accept${acceptPolicy ? "?acceptPolicy=true" : ""}`,
        )
      }
      setPassword={(password) => getApi().post<void>("/auth/password/set", { password })}
      finishSignIn={(path) =>
        window.location.assign(`/api/auth/signin?returnTo=${encodeURIComponent(path)}`)
      }
      welcome={welcome ? { orgId: welcome, offerPassword: params.get("pw") === "1" } : null}
      autoAccept={
        params.get("accept") === "1" ? { acceptPolicy: params.get("policy") === "1" } : null
      }
      homeHref="/overview"
      homeLabel={t("home")}
      done={{
        label: t("open"),
        description: t("ready"),
        onClick: (joined) => {
          // Land in the org just joined; the reload brings its membership in.
          useSessionStore.setState({ activeOrgId: joined.orgId });
          window.location.assign("/overview");
        },
      }}
    />
  );
};

/** The accept URL when it belongs to another app (the web app), else null. */
const otherApp = (acceptUrl: string | undefined): string | null => {
  if (!acceptUrl) return null;
  try {
    return new URL(acceptUrl).origin === window.location.origin ? null : acceptUrl;
  } catch {
    return null;
  }
};
