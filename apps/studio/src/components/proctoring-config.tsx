"use client";

import { ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";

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
} from "@/hooks/assessment";

const CHECKS: { key: keyof ProctoringPolicy; label: string; hint: string }[] = [
  {
    key: "fullscreen",
    label: "Fullscreen",
    hint: "The quiz runs fullscreen; leaving it is logged after the grace.",
  },
  {
    key: "tabSwitch",
    label: "Tab and window switches",
    hint: "Switching tab, minimizing or focusing another window.",
  },
  { key: "copyPaste", label: "Copy and paste", hint: "Blocked, and each try is logged." },
  {
    key: "extraDisplay",
    label: "Extra displays",
    hint: "A second screen connected, where the browser can tell.",
  },
  {
    key: "camera",
    label: "Camera",
    hint: "Must be on to start. Self-view only; nothing is recorded.",
  },
  { key: "microphone", label: "Microphone", hint: "Must be on to start. Nothing is recorded." },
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
      className="border-hairline bg-card space-y-3 rounded-xs border p-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) save.mutate({ policy: draft });
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <ShieldCheck className="text-muted-foreground size-4" strokeWidth={1.5} />
        <h2 className="font-heading text-ink text-sm font-medium">Proctoring</h2>
        <Switch
          aria-label="Proctor this quiz"
          checked={draft.enabled}
          onCheckedChange={(on) =>
            setDraft(on ? proctoringPreset(draft.preset) : { ...draft, enabled: false })
          }
        />
        <span className="text-muted-foreground text-xs">
          {draft.enabled ? "On: browser checks while learners take it" : "Off"}
        </span>
      </div>

      {draft.enabled && (
        <>
          <ToggleGroup
            type="single"
            variant="outline"
            value={draft.preset}
            onValueChange={(v) => v && setDraft(proctoringPreset(v as ProctoringPreset))}
          >
            <ToggleGroupItem value="standard">Standard</ToggleGroupItem>
            <ToggleGroupItem value="strict">Strict</ToggleGroupItem>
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
                  <span className="text-ink">{c.label}</span>
                  <span className="text-muted-foreground block text-xs">{c.hint}</span>
                </span>
              </label>
            ))}
          </div>

          <div className="w-40 space-y-1.5">
            <Label htmlFor="proctoring-grace">Grace (seconds)</Label>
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
          {save.isPending ? "Saving…" : "Save proctoring"}
        </Button>
        <p className="text-muted-foreground text-xs">
          Learners are told what&apos;s checked before they start. Reports are signals for you to
          review; nothing is marked down automatically.
        </p>
      </div>
    </form>
  );
};
