"use client";

import { ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

import {
  Button,
  Checkbox,
  Input,
  Label,
  Switch,
  ToggleGroup,
  ToggleGroupItem,
} from "@datarango/ui";

import {
  proctoringPreset,
  useSetQuizProctoring,
  type ProctoringPolicy,
  type ProctoringPreset,
} from "../hooks/assessment";

/** Policy switches in display order; labels come from courseBuilder.proctoring.checks. */
const CHECKS: {
  key: "fullscreen" | "tabSwitch" | "copyPaste" | "extraDisplay" | "camera" | "microphone";
}[] = [
  { key: "fullscreen" },
  { key: "tabSwitch" },
  { key: "copyPaste" },
  { key: "extraDisplay" },
  { key: "camera" },
  { key: "microphone" },
];

/**
 * Proctoring for this quiz: browser checks only. Editable after publishing,
 * like the reward: it is how the quiz is taken, not how it is graded, and
 * every attempt keeps the policy it ran under.
 */
export const ProctoringConfig = ({
  quizId,
  policy,
}: {
  quizId: string;
  policy: ProctoringPolicy | undefined;
}) => {
  const t = useTranslations("courseBuilder.proctoring");
  const save = useSetQuizProctoring(quizId);
  const [draft, setDraft] = useState<ProctoringPolicy>(
    policy ?? { ...proctoringPreset("standard"), enabled: false },
  );

  useEffect(() => {
    if (policy)
      setDraft(policy.enabled ? policy : { ...proctoringPreset("standard"), enabled: false });
  }, [policy]);

  const anyCheck = CHECKS.some((c) => draft[c.key]);
  const changed =
    JSON.stringify(draft) !==
      JSON.stringify(
        policy?.enabled ? policy : { ...proctoringPreset("standard"), enabled: false },
      ) &&
    (draft.enabled || policy?.enabled);
  const valid = !draft.enabled || (anyCheck && draft.graceSeconds >= 0 && draft.graceSeconds <= 60);

  return (
    <form
      className="border-border bg-card space-y-3 rounded-xs border p-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) save.mutate({ policy: draft });
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <ShieldCheck className="text-muted-foreground size-4" strokeWidth={1.5} />
        <h2 className="font-display text-foreground text-sm font-medium">{t("title")}</h2>
        <Switch
          aria-label={t("toggle")}
          checked={draft.enabled}
          onCheckedChange={(on) =>
            setDraft(on ? proctoringPreset(draft.preset) : { ...draft, enabled: false })
          }
        />
        <span className="text-muted-foreground text-xs">{draft.enabled ? t("on") : t("off")}</span>
      </div>

      {draft.enabled && (
        <>
          <ToggleGroup
            type="single"
            variant="outline"
            value={draft.preset}
            onValueChange={(v) => v && setDraft(proctoringPreset(v as ProctoringPreset))}
          >
            <ToggleGroupItem value="standard">{t("standard")}</ToggleGroupItem>
            <ToggleGroupItem value="strict">{t("strict")}</ToggleGroupItem>
          </ToggleGroup>

          <div className="grid gap-2 sm:grid-cols-2">
            {CHECKS.map((c) => (
              <label key={c.key} className="flex items-start gap-2 text-sm">
                <Checkbox
                  className="mt-0.5"
                  checked={!!draft[c.key]}
                  onCheckedChange={(on) => setDraft({ ...draft, [c.key]: on === true })}
                />
                <span>
                  <span className="text-foreground">{t(`checks.${c.key}.label`)}</span>
                  <span className="text-muted-foreground block text-xs">
                    {t(`checks.${c.key}.hint`)}
                  </span>
                </span>
              </label>
            ))}
          </div>

          <div className="w-40 space-y-1.5">
            <Label htmlFor="proctoring-grace">{t("grace")}</Label>
            <Input
              id="proctoring-grace"
              type="number"
              min={0}
              max={60}
              value={draft.graceSeconds}
              onChange={(e) => setDraft({ ...draft, graceSeconds: Number(e.target.value) })}
            />
          </div>
        </>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="submit"
          size="sm"
          variant="outline"
          disabled={!valid || !changed || save.isPending}
        >
          {save.isPending ? t("saving") : t("save")}
        </Button>
        <p className="text-muted-foreground text-xs">{t("hint")}</p>
      </div>
    </form>
  );
};
