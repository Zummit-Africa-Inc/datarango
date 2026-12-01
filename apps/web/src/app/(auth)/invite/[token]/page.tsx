"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { useApi } from "@datarango/api";
import { createAuthClient, useAuthStatus, useUser } from "@datarango/auth";
import { InviteAccept, Loader, type AcceptedInvite, type InvitePreview } from "@datarango/ui";

const auth = createAuthClient();

/**
 * Accepting an organization invitation as a learner. Open to guests, who see
 * the invitation and sign in or sign up to accept. A staff role is accepted in
 * the console, so an invitation that belongs there is handed over to it.
 */
export default function InvitePage() {
  const { token } = useParams<{ token: string }>();
  const status = useAuthStatus();
  const user = useUser();
  const [joined, setJoined] = useState<AcceptedInvite | null>(null);

  const preview = useApi.query<InvitePreview>(
    ["invite-preview", token, user?.id ?? "guest"],
    `/invites/${token}`,
    { orgScoped: false, enabled: !!token && status !== "loading" },
  );
  const accept = useApi.mutation<{ acceptPolicy: boolean }, AcceptedInvite>(
    (v) => `/invites/${token}/accept${v.acceptPolicy ? "?acceptPolicy=true" : ""}`,
    { toast: { error: false } },
  );

  const elsewhere = otherApp(preview.data?.acceptUrl);
  useEffect(() => {
    if (elsewhere) window.location.replace(elsewhere);
  }, [elsewhere]);

  if (elsewhere) return <Loader />;

  const here = `/invite/${token}`;
  return (
    <InviteAccept
      preview={preview.data}
      loading={status === "loading" || preview.isLoading}
      invalid={!!preview.error}
      joined={joined}
      accepting={accept.isPending}
      acceptError={accept.error?.message}
      onAccept={(acceptPolicy) => accept.mutate({ acceptPolicy }, { onSuccess: setJoined })}
      signedInEmail={user?.email}
      onSwitchAccount={() => auth.signOut()}
      signInHref={`/signin?returnTo=${encodeURIComponent(here)}`}
      signUpHref={`/signup?invite=${encodeURIComponent(token)}`}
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
