"use client";

import { useTranslations } from "next-intl";

import { Badge } from "../ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";

/**
 * How demanding a course, quiz, competition or dataset is. One vocabulary
 * everywhere; the API sends and accepts these lowercase strings.
 */
export type Difficulty = "beginner" | "intermediate" | "advanced";

export const DIFFICULTIES: readonly Difficulty[] = ["beginner", "intermediate", "advanced"];

export type DifficultyLabels = Record<Difficulty, string>;

/** English labels, for places outside a translation provider. */
export const DIFFICULTY_LABELS: DifficultyLabels = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
};

const TONE = { beginner: "success", intermediate: "warning", advanced: "danger" } as const;

/** The labels in the reader's language (English underneath every locale). */
export const useDifficultyLabels = (): DifficultyLabels => {
  const t = useTranslations("difficulty");
  return { beginner: t("beginner"), intermediate: t("intermediate"), advanced: t("advanced") };
};

/** Narrows an API value; anything unknown reads as beginner, the server default. */
export const asDifficulty = (value: string | null | undefined): Difficulty =>
  DIFFICULTIES.includes(value as Difficulty) ? (value as Difficulty) : "beginner";

export const DifficultySelect = ({
  id,
  value,
  onChange,
  disabled,
  labels,
}: {
  id?: string;
  value: Difficulty;
  onChange: (value: Difficulty) => void;
  disabled?: boolean;
  labels?: DifficultyLabels;
}) => {
  const translated = useDifficultyLabels();
  const names = labels ?? translated;
  return (
    <Select
      value={value}
      onValueChange={(v) => onChange(asDifficulty(v as string))}
      disabled={disabled}
    >
      <SelectTrigger id={id} className="w-full">
        <SelectValue>{names[value]}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {DIFFICULTIES.map((d) => (
          <SelectItem key={d} value={d}>
            {names[d]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};

export const DifficultyBadge = ({
  value,
  labels,
  className,
}: {
  value: string | null | undefined;
  labels?: DifficultyLabels;
  className?: string;
}) => {
  const translated = useDifficultyLabels();
  const names = labels ?? translated;
  const level = asDifficulty(value);
  return (
    <Badge tone={TONE[level]} appearance="soft" className={className}>
      {names[level]}
    </Badge>
  );
};
