"use client";

import { useIsMutating, useMutationState } from "@tanstack/react-query";
import { Check, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

/** How long ago, as a key under courseBuilder.save.ago and its value. */
const relative = (since: number, now: number) => {
  const seconds = Math.round((now - since) / 1000);
  if (seconds < 10) return { key: "now", value: 0 } as const;
  if (seconds < 60) return { key: "seconds", value: seconds } as const;
  const minutes = Math.round(seconds / 60);
  return minutes < 60
    ? ({ key: "minutes", value: minutes } as const)
    : ({ key: "while", value: 0 } as const);
};

/**
 * "Saving…" / "Saved · just now" (§7.6). Every builder edit is a server
 * mutation that saves as it goes, so the indicator reads the mutation cache
 * rather than keeping a draft store of its own.
 */
export const SaveIndicator = () => {
  const t = useTranslations("courseBuilder.save");
  const saving = useIsMutating() > 0;
  const savedAt = useMutationState({
    filters: { status: "success" },
    select: (mutation) => mutation.state.submittedAt,
  });
  const failed = useMutationState({
    filters: { status: "error" },
    select: (mutation) => mutation.state.submittedAt,
  });
  const lastSaved = Math.max(0, ...savedAt);
  const lastFailed = Math.max(0, ...failed);

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(id);
  }, []);

  if (saving) {
    return (
      <span role="status" className="text-foreground-muted flex items-center gap-1.5 text-xs">
        <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
        {t("saving")}
      </span>
    );
  }
  if (lastFailed > lastSaved) {
    return (
      <span role="status" className="text-danger text-xs font-medium">
        {t("failed")}
      </span>
    );
  }
  if (!lastSaved) return null;
  const ago = relative(lastSaved, Math.max(now, lastSaved));
  return (
    <span role="status" className="text-foreground-muted flex items-center gap-1.5 text-xs">
      <Check aria-hidden="true" className="text-success size-3.5" />
      {t("saved", {
        ago: t(`ago.${ago.key}`, { count: ago.value }),
      })}
    </span>
  );
};
