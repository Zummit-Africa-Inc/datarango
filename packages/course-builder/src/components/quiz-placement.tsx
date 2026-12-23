"use client";

import { useTranslations } from "next-intl";

import {
  Badge,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@datarango/ui";

import type { QuizPlacement } from "../hooks/assessment";

export const QUIZ_PLACEMENTS: readonly QuizPlacement[] = ["both", "standalone", "course"];

/** Narrows an API value; anything unknown reads as both, the server default. */
export const asQuizPlacement = (value: string | null | undefined): QuizPlacement =>
  QUIZ_PLACEMENTS.includes(value as QuizPlacement) ? (value as QuizPlacement) : "both";

/** Where a quiz can be taken: the quiz library, courses, or both. */
export const QuizPlacementSelect = ({
  id,
  value,
  onChange,
  disabled,
}: {
  id?: string;
  value: QuizPlacement;
  onChange: (value: QuizPlacement) => void;
  disabled?: boolean;
}) => {
  const t = useTranslations("courseBuilder.placement");
  return (
    <Select
      value={value}
      onValueChange={(v) => onChange(asQuizPlacement(v as string))}
      disabled={disabled}
    >
      <SelectTrigger id={id} className="w-full">
        <SelectValue>{t(value)}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {QUIZ_PLACEMENTS.map((p) => (
          <SelectItem key={p} value={p}>
            {t(p)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};

export const QuizPlacementBadge = ({ value }: { value: string | null | undefined }) => {
  const t = useTranslations("courseBuilder.placement");
  return (
    <Badge tone="neutral" appearance="outline">
      {t(asQuizPlacement(value))}
    </Badge>
  );
};
