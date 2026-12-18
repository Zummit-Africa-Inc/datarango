"use client";

import { useFormatter, useTranslations } from "next-intl";
import { RotateCcw } from "lucide-react";

import { formatMoney, fromMinorUnits, toMinorUnits } from "../../lib/pricing";
import { cn } from "../../lib/utils";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { ToggleGroup, ToggleGroupItem } from "../ui/toggle-group";

// ── API shapes (arena) ──────────────────────────────────────────────────────

export type PrizeKind = "none" | "token" | "cash";
export type PrizeAllocation = "split" | "manual";
export type GradingMode = "automatic" | "manual";

/** A competition's prize as arena returns it: `amounts[i]` is what place i+1 receives. */
export interface CompetitionPrize {
  kind: PrizeKind;
  /** ISO 4217, cash only. */
  currency: string | null;
  allocation: PrizeAllocation;
  /** Tokens, or minor currency units for cash. */
  total: number;
  splitPercents: number[];
  amounts: number[];
}

export interface GradingWeights {
  metric: number;
  speed: number;
  readability: number;
}

export interface CompetitionGrading {
  mode: GradingMode;
  weights: GradingWeights;
}

/** The prize as arena accepts it on create/update. */
export interface PrizeInput {
  kind: PrizeKind;
  currency?: string;
  allocation?: PrizeAllocation;
  total?: number;
  places?: number;
  splitPercents?: number[];
  amounts?: number[];
}

export const PRIZE_CURRENCIES = ["NGN", "USD"] as const;
export const MAX_PRIZE_PLACES = 20;
export const DEFAULT_GRADING: CompetitionGrading = {
  mode: "automatic",
  weights: { metric: 70, speed: 15, readability: 15 },
};

// ── Split rules (mirror arena's PrizeRules) ─────────────────────────────────

const HEAD = [50, 30, 20];
const DECAY = 0.75;

/**
 * The default percentages for `places` paid places: 50/30/20, each later place
 * 0.75× the one before; every place gets at least 1 and the rest is shared by
 * weight (largest remainder, ties to the higher place). Same rule as arena.
 */
export const defaultSplit = (places: number): number[] => {
  if (places < 1) return [];
  const weights: number[] = [];
  for (let i = 0; i < places; i++)
    weights.push(i < HEAD.length ? HEAD[i]! : weights[i - 1]! * DECAY);
  const sum = weights.reduce((a, b) => a + b, 0);
  const pool = 100 - places;
  const exact = weights.map((w) => (w * pool) / sum);
  const whole = exact.map(Math.floor);
  let left = pool - whole.reduce((a, b) => a + b, 0);
  const order = exact
    .map((e, i) => ({ i, r: e - whole[i]! }))
    .sort((a, b) => b.r - a.r || a.i - b.i);
  for (const { i } of order) {
    if (left-- <= 0) break;
    whole[i]! += 1;
  }
  return whole.map((w) => w + 1);
};

/** Each place's share, rounded down; the remainder goes to first place. */
export const allocate = (total: number, percents: number[]): number[] => {
  const amounts = percents.map((p) => Math.floor((total * p) / 100));
  if (amounts.length) amounts[0]! += total - amounts.reduce((a, b) => a + b, 0);
  return amounts;
};

// ── Form state ──────────────────────────────────────────────────────────────

/**
 * What the prize form holds. Cash amounts are in whole currency units here
 * (what the creator types) and converted to minor units on the way out.
 */
export interface PrizeDraft {
  kind: PrizeKind;
  currency: string;
  allocation: PrizeAllocation;
  total: number;
  places: number;
  /** The creator's split, or null for the default for `places`. */
  percents: number[] | null;
  amounts: number[];
}

export const emptyPrizeDraft = (): PrizeDraft => ({
  kind: "none",
  currency: "NGN",
  allocation: "split",
  total: 0,
  places: 3,
  percents: null,
  amounts: [0, 0, 0],
});

const toUnits = (minor: number, d: { kind: PrizeKind; currency: string }) =>
  d.kind === "cash" ? fromMinorUnits(minor, d.currency) : minor;
const toApi = (units: number, d: { kind: PrizeKind; currency: string }) =>
  d.kind === "cash" ? toMinorUnits(units, d.currency) : Math.round(units);

/** The form state for an existing prize. */
export const prizeDraftFrom = (prize: CompetitionPrize | null | undefined): PrizeDraft => {
  if (!prize || prize.kind === "none") return emptyPrizeDraft();
  const base = { kind: prize.kind, currency: prize.currency ?? "NGN" };
  const isDefault = prize.splitPercents.join() === defaultSplit(prize.splitPercents.length).join();
  return {
    ...base,
    allocation: prize.allocation,
    total: toUnits(prize.total, base),
    places: prize.amounts.length,
    percents: prize.allocation === "split" && !isDefault ? prize.splitPercents : null,
    amounts: prize.amounts.map((a) => toUnits(a, base)),
  };
};

export const draftPercents = (d: PrizeDraft) => d.percents ?? defaultSplit(d.places);

/** The request body for a draft. */
export const prizeInputFrom = (d: PrizeDraft): PrizeInput => {
  if (d.kind === "none") return { kind: "none" };
  const common = { kind: d.kind, currency: d.kind === "cash" ? d.currency : undefined };
  return d.allocation === "manual"
    ? { ...common, allocation: "manual", amounts: d.amounts.map((a) => toApi(a, d)) }
    : {
        ...common,
        allocation: "split",
        total: toApi(d.total, d),
        places: d.places,
        splitPercents: draftPercents(d),
      };
};

/** What each place would receive, in API units (tokens or minor units). */
export const draftAmounts = (d: PrizeDraft): number[] =>
  d.allocation === "manual"
    ? d.amounts.map((a) => toApi(a, d))
    : allocate(toApi(d.total, d), draftPercents(d));

/** The draft as the server will store it, for a review step before saving. */
export const previewPrize = (d: PrizeDraft): CompetitionPrize => {
  if (d.kind === "none") {
    return {
      kind: "none",
      currency: null,
      allocation: "split",
      total: 0,
      splitPercents: [],
      amounts: [],
    };
  }
  const amounts = draftAmounts(d);
  return {
    kind: d.kind,
    currency: d.kind === "cash" ? d.currency : null,
    allocation: d.allocation,
    total: amounts.reduce((a, b) => a + b, 0),
    splitPercents: d.allocation === "split" ? draftPercents(d) : [],
    amounts,
  };
};

export type PrizeDraftProblem = "places" | "total" | "amounts" | "splitSum" | "order" | "tooSmall";

/** Why the draft can't be saved, or null. Same rules as arena. */
export const prizeDraftProblem = (d: PrizeDraft): PrizeDraftProblem | null => {
  if (d.kind === "none") return null;
  if (d.places < 1 || d.places > MAX_PRIZE_PLACES) return "places";
  const nonIncreasing = (xs: number[]) => xs.every((x, i) => i === 0 || x <= xs[i - 1]!);
  if (d.allocation === "manual") {
    if (d.amounts.some((a) => !(a > 0))) return "amounts";
    return nonIncreasing(d.amounts) ? null : "order";
  }
  if (!(d.total > 0)) return "total";
  const percents = draftPercents(d);
  if (percents.some((p) => !(p > 0)) || percents.reduce((a, b) => a + b, 0) !== 100) {
    return "splitSum";
  }
  if (!nonIncreasing(percents)) return "order";
  return draftAmounts(d).some((a) => a <= 0) ? "tooSmall" : null;
};

export const gradingProblem = (g: CompetitionGrading): "weights" | null => {
  const { metric, speed, readability } = g.weights;
  const ok = metric >= 1 && speed >= 0 && readability >= 0 && metric + speed + readability === 100;
  return ok ? null : "weights";
};

// ── Display ─────────────────────────────────────────────────────────────────

/** Formats a prize amount (tokens or minor units) for reading. */
export const usePrizeAmount = () => {
  const t = useTranslations("competitionPrize");
  const format = useFormatter();
  return (amount: number, prize: Pick<CompetitionPrize, "kind" | "currency">, locale?: string) =>
    prize.kind === "cash" && prize.currency
      ? formatMoney(amount, prize.currency, locale)
      : t("tokens", { count: amount, formatted: format.number(amount) });
};

/** One line for list cells and cards: "₦100,000 · top 3", or "No prize". */
export const PrizeShort = ({ prize }: { prize: CompetitionPrize | null | undefined }) => {
  const t = useTranslations("competitionPrize");
  const amount = usePrizeAmount();
  if (!prize || prize.kind === "none" || prize.amounts.length === 0) return <>{t("noPrize")}</>;
  return <>{t("short", { total: amount(prize.total, prize), places: prize.amounts.length })}</>;
};

/** "1st: ₦50,000 · 2nd: ₦30,000 · …" as a compact list. */
export const PrizeSummary = ({
  prize,
  className,
}: {
  prize: CompetitionPrize | null | undefined;
  className?: string;
}) => {
  const t = useTranslations("competitionPrize");
  const amount = usePrizeAmount();
  if (!prize || prize.kind === "none" || prize.amounts.length === 0) {
    return <span className={cn("text-muted-foreground", className)}>{t("noPrize")}</span>;
  }
  return (
    <div className={cn("space-y-1", className)}>
      <p className="text-ink font-medium">
        {t(prize.kind === "cash" ? "cashTotal" : "tokenTotal", {
          total: amount(prize.total, prize),
        })}
      </p>
      <ol className="text-muted-foreground flex flex-wrap gap-x-3 gap-y-0.5 text-sm">
        {prize.amounts.map((a, i) => (
          <li key={i} className="tabular-nums">
            {t("placeAmount", { place: i + 1, amount: amount(a, prize) })}
          </li>
        ))}
      </ol>
    </div>
  );
};

// ── Editors ─────────────────────────────────────────────────────────────────

const Row = ({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  children: React.ReactNode;
}) => (
  <div className="space-y-1.5">
    <Label htmlFor={htmlFor}>{label}</Label>
    {children}
    {hint && <p className="text-muted-foreground text-xs">{hint}</p>}
  </div>
);

const num = (value: string) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

const resize = (xs: number[], n: number) =>
  xs.length >= n ? xs.slice(0, n) : [...xs, ...Array<number>(n - xs.length).fill(0)];

/**
 * The prize part of a competition form: tokens or cash, then a pool split
 * by percentage (default 50/30/20, editable) or an amount per place, with a
 * preview of what each place receives.
 */
export const PrizeFields = ({
  value,
  onChange,
  idPrefix = "prize",
}: {
  value: PrizeDraft;
  onChange: (next: PrizeDraft) => void;
  idPrefix?: string;
}) => {
  const t = useTranslations("competitionPrize");
  const amount = usePrizeAmount();
  const set = (patch: Partial<PrizeDraft>) => onChange({ ...value, ...patch });
  const problem = prizeDraftProblem(value);
  const unit = value.kind === "cash" ? value.currency : t("tokensUnit");
  const percents = draftPercents(value);
  const preview = draftAmounts(value);
  const asPrize = { kind: value.kind, currency: value.currency };

  return (
    <div className="space-y-4">
      <Row label={t("kind")}>
        <ToggleGroup
          type="single"
          variant="outline"
          value={value.kind}
          onValueChange={(k) => k && set({ kind: k as PrizeKind })}
        >
          <ToggleGroupItem value="none">{t("kindNone")}</ToggleGroupItem>
          <ToggleGroupItem value="token">{t("kindToken")}</ToggleGroupItem>
          <ToggleGroupItem value="cash">{t("kindCash")}</ToggleGroupItem>
        </ToggleGroup>
      </Row>

      {value.kind !== "none" && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            {value.kind === "cash" && (
              <Row label={t("currency")} htmlFor={`${idPrefix}-currency`} hint={t("cashHint")}>
                <Select value={value.currency} onValueChange={(c) => set({ currency: c })}>
                  <SelectTrigger id={`${idPrefix}-currency`} className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PRIZE_CURRENCIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Row>
            )}
            <Row label={t("allocation")}>
              <ToggleGroup
                type="single"
                variant="outline"
                value={value.allocation}
                onValueChange={(a) => a && set({ allocation: a as PrizeAllocation })}
              >
                <ToggleGroupItem value="split">{t("allocationSplit")}</ToggleGroupItem>
                <ToggleGroupItem value="manual">{t("allocationManual")}</ToggleGroupItem>
              </ToggleGroup>
            </Row>
            <Row label={t("places")} htmlFor={`${idPrefix}-places`}>
              <Input
                id={`${idPrefix}-places`}
                type="number"
                min={1}
                max={MAX_PRIZE_PLACES}
                value={value.places}
                onChange={(e) => {
                  const places = Math.min(
                    MAX_PRIZE_PLACES,
                    Math.max(1, Math.round(num(e.target.value))),
                  );
                  set({ places, percents: null, amounts: resize(value.amounts, places) });
                }}
              />
            </Row>
            {value.allocation === "split" && (
              <Row label={t("pool", { unit })} htmlFor={`${idPrefix}-total`}>
                <Input
                  id={`${idPrefix}-total`}
                  type="number"
                  min={0}
                  step={value.kind === "cash" ? "0.01" : "1"}
                  value={value.total || ""}
                  onChange={(e) => set({ total: Math.max(0, num(e.target.value)) })}
                />
              </Row>
            )}
          </div>

          <div className="border-hairline rounded-xs border">
            <div className="text-muted-foreground border-hairline flex items-center justify-between border-b px-3 py-2 text-xs">
              <span>
                {value.allocation === "split"
                  ? value.percents
                    ? t("customSplit")
                    : t("defaultSplitNote")
                  : t("manualNote")}
              </span>
              {value.allocation === "split" && value.percents && (
                <Button size="xs" variant="ghost" onClick={() => set({ percents: null })}>
                  <RotateCcw className="size-3" />
                  {t("resetSplit")}
                </Button>
              )}
            </div>
            <ol className="divide-hairline divide-y">
              {Array.from({ length: value.places }, (_, i) => (
                <li key={i} className="flex items-center gap-3 px-3 py-1.5 text-sm">
                  <span className="text-muted-foreground w-12 shrink-0">
                    {t("place", { place: i + 1 })}
                  </span>
                  {value.allocation === "split" ? (
                    <>
                      <Input
                        aria-label={t("placePercent", { place: i + 1 })}
                        type="number"
                        min={1}
                        max={100}
                        className="h-8 w-20"
                        value={percents[i] ?? 0}
                        onChange={(e) => {
                          const next = [...percents];
                          next[i] = Math.max(0, Math.round(num(e.target.value)));
                          set({ percents: next });
                        }}
                      />
                      <span className="text-muted-foreground">%</span>
                    </>
                  ) : (
                    <Input
                      aria-label={t("placeAmountLabel", { place: i + 1, unit })}
                      type="number"
                      min={0}
                      step={value.kind === "cash" ? "0.01" : "1"}
                      className="h-8 w-36"
                      value={value.amounts[i] || ""}
                      onChange={(e) => {
                        const next = resize(value.amounts, value.places);
                        next[i] = Math.max(0, num(e.target.value));
                        set({ amounts: next });
                      }}
                    />
                  )}
                  <span className="text-ink ms-auto tabular-nums">
                    {amount(preview[i] ?? 0, asPrize)}
                  </span>
                </li>
              ))}
            </ol>
            <div className="border-hairline flex justify-between border-t px-3 py-2 text-sm">
              <span className="text-muted-foreground">
                {value.allocation === "split"
                  ? t("splitSum", { sum: percents.reduce((a, b) => a + b, 0) })
                  : t("total")}
              </span>
              <span className="text-ink font-medium tabular-nums">
                {amount(
                  preview.reduce((a, b) => a + b, 0),
                  asPrize,
                )}
              </span>
            </div>
          </div>
          {problem && (
            <p role="alert" className="text-destructive text-xs">
              {t(`problem.${problem}`, { max: MAX_PRIZE_PLACES })}
            </p>
          )}
        </>
      )}
    </div>
  );
};

/** Automatic grading (with its weights) or manual grading by the creator. */
export const GradingFields = ({
  value,
  onChange,
  idPrefix = "grading",
}: {
  value: CompetitionGrading;
  onChange: (next: CompetitionGrading) => void;
  idPrefix?: string;
}) => {
  const t = useTranslations("competitionPrize.grading");
  const weight = (key: keyof GradingWeights) => (
    <Row label={t(`weight.${key}`)} htmlFor={`${idPrefix}-${key}`} hint={t(`weightHint.${key}`)}>
      <div className="flex items-center gap-2">
        <Input
          id={`${idPrefix}-${key}`}
          type="number"
          min={key === "metric" ? 1 : 0}
          max={100}
          className="w-24"
          value={value.weights[key]}
          onChange={(e) =>
            onChange({
              ...value,
              weights: { ...value.weights, [key]: Math.max(0, Math.round(num(e.target.value))) },
            })
          }
        />
        <span className="text-muted-foreground text-sm">%</span>
      </div>
    </Row>
  );
  const sum = value.weights.metric + value.weights.speed + value.weights.readability;

  return (
    <div className="space-y-4">
      <Row label={t("mode")} hint={t(`modeHint.${value.mode}`)}>
        <ToggleGroup
          type="single"
          variant="outline"
          value={value.mode}
          onValueChange={(m) => m && onChange({ ...value, mode: m as GradingMode })}
        >
          <ToggleGroupItem value="automatic">{t("automatic")}</ToggleGroupItem>
          <ToggleGroupItem value="manual">{t("manual")}</ToggleGroupItem>
        </ToggleGroup>
      </Row>
      {value.mode === "automatic" && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            {weight("metric")}
            {weight("speed")}
            {weight("readability")}
          </div>
          <div className="flex items-center gap-3">
            <p
              className={cn(
                "text-xs",
                gradingProblem(value) ? "text-destructive" : "text-muted-foreground",
              )}
            >
              {t("sum", { sum })}
            </p>
            <Button
              size="xs"
              variant="ghost"
              onClick={() => onChange({ ...value, weights: DEFAULT_GRADING.weights })}
            >
              <RotateCcw className="size-3" />
              {t("reset")}
            </Button>
          </div>
        </>
      )}
    </div>
  );
};

/** One line: "Automatic · 70% score, 15% speed, 15% readability" or "Manual". */
export const GradingSummary = ({ grading }: { grading: CompetitionGrading | null | undefined }) => {
  const t = useTranslations("competitionPrize.grading");
  const g = grading ?? DEFAULT_GRADING;
  return (
    <span>
      {g.mode === "manual" ? t("manualSummary") : t("automaticSummary", { ...g.weights })}
    </span>
  );
};
