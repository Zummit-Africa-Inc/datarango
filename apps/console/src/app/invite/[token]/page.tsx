"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { useApi } from "@datarango/api";
import { createAuthClient, useAuthStatus, useSessionStore, useUser } from "@datarango/auth";
import {
  AuthSplitLayout,
  InviteAccept,
  Loader,
  type AcceptedInvite,
  type InvitePreview,
} from "@datarango/ui";

const auth = createAuthClient();
const WEB_URL = process.env.NEXT_PUBLIC_WEB_URL || "http://localhost:4000";

/**
 * Accepting an invitation to a staff role (manager, instructor, admin or a
 * custom role with org permissions). Open to guests, who see the invitation
 * and sign in or sign up to accept; joining opens the organization here.
 */
export default function ConsoleInvitePage() {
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

  // A learner invitation opened here belongs to the web app.
  const elsewhere = otherApp(preview.data?.acceptUrl);
  useEffect(() => {
    if (elsewhere) window.location.replace(elsewhere);
  }, [elsewhere]);

  const here = `/invite/${token}`;
  return (
    <AuthSplitLayout
      audience="org"
      footer={
        <a className="hover:text-foreground" href={`${WEB_URL}/terms-of-use`}>
          Terms
        </a>
      }
      homeHref={`${WEB_URL}/for-teams`}
    >
      {elsewhere ? (
        <Loader />
      ) : (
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
          signUpHref={`${WEB_URL}/signup?invite=${encodeURIComponent(token)}`}
          homeHref="/overview"
          homeLabel="Go to the console"
          done={{
            label: `Open ${joined?.orgName ?? "the organization"}`,
            description: "You can start managing it from the console now.",
            onClick: () => {
              // Land in the org just joined; the reload brings its membership in.
              if (joined) useSessionStore.setState({ activeOrgId: joined.orgId });
              window.location.assign("/overview");
            },
          }}
        />
      )}
    </AuthSplitLayout>
  );
}

/** The accept URL when it belongs to another app (the web app), else null. */
const otherApp = (acceptUrl: string | undefined): string | null => {
  if (!acceptUrl) return null;
  try {
    return new URL(acceptUrl).origin === window.location.origin ? null : acceptUrl;
  } catch {
    return null;
  }
};
