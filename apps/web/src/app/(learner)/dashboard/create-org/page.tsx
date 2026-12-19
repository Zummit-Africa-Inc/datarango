"use client";

import { useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useApi } from "@datarango/api";
import { Button, Input, Label, PageLayout } from "@datarango/ui";

import { consoleUrl } from "@/lib/console-url";

/**
 * Creates an organization owned by the signed-in person, then opens it in the
 * console. Organization signup lands here with `?name=…&auto=1` once the
 * account exists, so the name typed at signup is used without asking again;
 * if it's taken, the form stays up to pick another.
 */
export default function CreateOrgPage() {
  const t = useTranslations("auth.org");
  const params = useSearchParams();
  const router = useRouter();
  const [name, setName] = useState(params.get("name") ?? "");
  const [error, setError] = useState<string | null>(null);
  const create = useApi.mutation<{ name: string }, unknown>("/orgs", {
    toast: { error: false },
  });
  const autoRan = useRef(false);

  const submit = async (value: string) => {
    setError(null);
    try {
      await create.mutateAsync({ name: value.trim() });
      window.location.assign(consoleUrl("/"));
    } catch (e) {
      setError(e instanceof Error ? e.message : t("failed"));
    }
  };

  useEffect(() => {
    if (autoRan.current || params.get("auto") !== "1" || !name.trim()) return;
    autoRan.current = true;
    // Drop `auto` first so a reload can't create a second organization.
    router.replace(`/dashboard/create-org?name=${encodeURIComponent(name)}`);
    void submit(name);
  }, []);

  return (
    <PageLayout title={t("title")} subtitle={t("subtitle")}>
      <form
        className="max-w-md space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit(name);
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="org-name">{t("name")}</Label>
          <Input
            id="org-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t("namePlaceholder")}
            required
            maxLength={120}
          />
        </div>
        {error && (
          <p role="alert" className="text-danger text-sm">
            {error}
          </p>
        )}
        <Button type="submit" disabled={create.isPending || !name.trim()}>
          {create.isPending ? t("creating") : t("submit")}
        </Button>
      </form>
    </PageLayout>
  );
}
