"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";

import { getApi, useApi } from "@datarango/api";
import { useUser } from "@datarango/auth";
import {
  ORG_NAME_MAX,
  ORG_NAME_MIN,
  OrgOnboarding,
  PageLayout,
  Skeleton,
  normalizeOrgName,
  orgNameKey,
  orgNameStatus,
  useDebounce,
  type EmailCodeState,
  type OrgNameCheck,
} from "@datarango/ui";

import { consoleUrl } from "@/lib/console-url";

const useNameStatus = (name: string) => {
  const debounced = useDebounce(normalizeOrgName(name), 350);
  const { data, isFetching } = useApi.query<OrgNameCheck>(
    ["org-name-check", orgNameKey(debounced)],
    "/orgs/name-check",
    {
      orgScoped: false,
      enabled: debounced.length >= ORG_NAME_MIN && debounced.length <= ORG_NAME_MAX,
      params: { name: debounced },
    },
  );
  return orgNameStatus({
    name,
    checked: data,
    checkedFor: data?.name ?? "",
    loading: isFetching,
  });
};

/**
 * Creates an organization owned by the signed-in person, then opens its plans
 * in the console. Organization signup lands here with `?name=…` once the
 * account exists, so the name typed at signup is filled in.
 */
export default function CreateOrgPage() {
  const t = useTranslations("auth.org");
  const params = useSearchParams();
  const user = useUser();

  return (
    <PageLayout title={t("title")} subtitle={t("subtitle")}>
      <div className="max-w-md">
        {user ? (
          <OrgOnboarding
            email={user.email}
            emailVerified={user.emailVerified}
            initialName={params.get("name") ?? ""}
            useNameStatus={useNameStatus}
            onSendCode={() => getApi().post<EmailCodeState>("/auth/verify-email/code")}
            onConfirmCode={(code) => getApi().post("/auth/verify-email/code/confirm", { code })}
            onCreate={async (org) => {
              const created = await getApi().post<{ id: string }>("/orgs", org);
              window.location.assign(consoleUrl(`/billing?org=${created.id}`));
            }}
          />
        ) : (
          <Skeleton skeleton="list" rows={3} />
        )}
      </div>
    </PageLayout>
  );
}
