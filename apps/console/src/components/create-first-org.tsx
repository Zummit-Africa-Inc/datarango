"use client";

import { useTranslations } from "next-intl";

import { getApi } from "@datarango/api";
import { useUser } from "@datarango/auth";
import { Loader, Logo, OrgOnboarding, type EmailCodeState } from "@datarango/ui";

import { useOrgNameCheck, type OrgSummary } from "@/hooks/orgs";

/**
 * Shown when the signed-in user belongs to no organization: confirm the email,
 * describe the organization, then open its plans. The backend makes the
 * creator the owner.
 */
export const CreateFirstOrg = () => {
  const t = useTranslations("console.createOrg");
  const user = useUser();
  if (!user) return <Loader />;

  return (
    <div className="grid min-h-screen w-full place-items-center p-4">
      <div className="w-full max-w-md space-y-6">
        <Logo />
        <div className="space-y-1">
          <h1 className="font-display text-foreground text-2xl">{t("title")}</h1>
          <p className="text-muted-foreground text-sm">{t("body")}</p>
        </div>
        <OrgOnboarding
          email={user.email}
          emailVerified={user.emailVerified}
          useNameStatus={useOrgNameCheck}
          onSendCode={() => getApi().post<EmailCodeState>("/auth/verify-email/code")}
          onConfirmCode={(code) => getApi().post("/auth/verify-email/code/confirm", { code })}
          onCreate={async (org) => {
            const created = await getApi().post<OrgSummary>("/orgs", org);
            // A full load: the session has to hear of the new membership.
            window.location.assign(`/billing?org=${created.id}`);
          }}
        />
      </div>
    </div>
  );
};
