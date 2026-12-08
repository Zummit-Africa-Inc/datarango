"use client";

import { useParams, useSearchParams } from "next/navigation";
import { useEffect } from "react";

import { getApi, useApi } from "@datarango/api";
import { createAuthClient, useAuthStatus, useUser } from "@datarango/auth";
import { InviteAccept, Loader, type AcceptedInvite, type InvitePreview } from "@datarango/ui";

const auth = createAuthClient();
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080";

/**
 * Accepting an organization invitation as a learner. Open to guests: they
 * accept with a code emailed to the invited address. A staff role is
 * accepted in the console, so an invitation that belongs there is handed over.
 */
export default function InvitePage() {
  const { token } = useParams<{ token: string }>();
  const params = useSearchParams();
  const status = useAuthStatus();
  const user = useUser();

  const preview = useApi.query<InvitePreview>(
    ["invite-preview", token, user?.id ?? "guest"],
    `/invites/${token}`,
    { orgScoped: false, enabled: !!token && status !== "loading" },
  );

  const elsewhere = otherApp(preview.data?.acceptUrl);
  useEffect(() => {
    if (elsewhere) window.location.replace(`${elsewhere}${window.location.search}`);
  }, [elsewhere]);

  if (elsewhere) return <Loader />;

  const welcome = params.get("welcome");
  return (
    <InviteAccept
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
      homeHref="/dashboard"
      homeLabel="Go to your dashboard"
      done={{
        label: "Go to your dashboard",
        description: "Courses they assign you will show on your dashboard.",
        onClick: () => window.location.assign("/dashboard"),
      }}
    />
  );
}

/** The accept URL when it belongs to another app (the console), else null. */
const otherApp = (acceptUrl: string | undefined): string | null => {
  if (!acceptUrl) return null;
  try {
    return new URL(acceptUrl).origin === window.location.origin ? null : acceptUrl;
  } catch {
    return null;
  }
};
