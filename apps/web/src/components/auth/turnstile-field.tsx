"use client";

import { useTranslations } from "next-intl";

import type { Turnstile } from "@/hooks/turnstile";

export const TurnstileField = ({ turnstile }: { turnstile: Turnstile }) => {
  const t = useTranslations("auth.turnstile");
  if (!turnstile.enabled) return null;
  return (
    <div className="space-y-1.5">
      <div ref={turnstile.ref} />
      {turnstile.failed && (
        <p role="alert" className="text-danger text-sm">
          {t("unavailable")}
        </p>
      )}
    </div>
  );
};
