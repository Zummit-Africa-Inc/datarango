"use client";

import { FLAGS, useFlag } from "@datarango/api";
import { useFormatter, useTranslations } from "next-intl";
import { CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { usePermission } from "@datarango/auth";
import {
  Button,
  DEFAULT_GRADING,
  DifficultySelect,
  GradingFields,
  GradingSummary,
  PrizeFields,
  PrizeSummary,
  emptyPrizeDraft,
  gradingProblem,
  previewPrize,
  prizeDraftProblem,
  prizeInputFrom,
  type CompetitionGrading,
  Input,
  PageLayout,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
  toast,
  type Difficulty,
} from "@datarango/ui";

import {
  BackButton,
  Field,
  FormSection,
  Notice,
  Permission,
  Steps,
  useFormatDate,
} from "@/components/console-ui";
import {
  HIGHER_IS_BETTER,
  useCreateOrgCompetition,
  useDatasetVersions,
  useMyDatasets,
  type Competition,
  type Metric,
} from "@/hooks/arena";
import { OrgWalletHint } from "@/components/org-wallet-hint";
import {
  AnswerKeyFields,
  EMPTY_ANSWER_KEY,
  answerKeyComplete,
  useUploadAnswerKey,
  type AnswerKeyValue,
} from "@/components/answer-key";

const METRICS: Metric[] = ["accuracy", "f1", "rocAuc", "mae", "rmse", "logLoss"];
const STEP_KEYS = ["details", "data", "schedule", "review"] as const;
/** A link name is a URL slug, so its example stays the same in every language. */
const SLUG_EXAMPLE = "q3-churn-modeling";

const slugify = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);

/**
 * Create an org-private competition in four steps. It's created as a draft;
 * nobody sees it until it's opened from the list.
 *
 * It pins a dataset VERSION (the owner can publish newer versions without
 * moving the competition) and never sends an org id: private-to-this-org
 * comes from the org header the gateway stamps after checking membership.
 */
export default function NewCompetitionPage() {
  const t = useTranslations("console.newCompetition");
  const tc = useTranslations("console.common");
  const tm = useTranslations("competitions.metric");
  const td = useTranslations("difficulty");
  const format = useFormatter();
  const formatDate = useFormatDate();
  const canManage = usePermission("org.competitions.manage");
  const create = useCreateOrgCompetition();
  const { data: datasetList } = useMyDatasets();

  const [step, setStep] = useState(0);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [summary, setSummary] = useState("");
  const [difficulty, setDifficulty] = useState<Difficulty>("beginner");
  const [datasetId, setDatasetId] = useState("");
  const [versionId, setVersionId] = useState("");
  const [metric, setMetric] = useState<Metric>("accuracy");
  const [endsAt, setEndsAt] = useState("");
  const [maxPerDay, setMaxPerDay] = useState(5);
  const [prize, setPrize] = useState(emptyPrizeDraft);
  const cashPrizes = useFlag(FLAGS.cashPrizes);
  const [grading, setGrading] = useState<CompetitionGrading>(DEFAULT_GRADING);
  const [created, setCreated] = useState<Competition | null>(null);
  const [answerKey, setAnswerKey] = useState<AnswerKeyValue>(EMPTY_ANSWER_KEY);
  const [saving, setSaving] = useState(false);
  const uploadAnswerKey = useUploadAnswerKey();
  const tk = useTranslations("console.answerKey");

  const { data: versionListing } = useDatasetVersions(datasetId);
  const datasets = useMemo(
    () => (datasetList?.datasets ?? []).filter((d) => d.status === "published"),
    [datasetList],
  );
  const versions = useMemo(
    () => (versionListing?.versions ?? []).filter((v) => v.status === "published"),
    [versionListing],
  );

  const effectiveSlug = slugTouched ? slug : slugify(title);
  const endsInFuture = !!endsAt && new Date(endsAt) > new Date();

  const stepValid = [
    title.trim().length > 0 && effectiveSlug.length > 0,
    !!datasetId && !!versionId && answerKeyComplete(answerKey),
    maxPerDay >= 1 &&
      !prizeDraftProblem(prize) &&
      !gradingProblem(grading) &&
      (!endsAt || endsInFuture),
    true,
  ];

  if (!canManage) {
    return (
      <PageLayout title={t("title")} subtitle={t("subtitleShort")}>
        <Notice
          title={t("cantRun")}
          body={t.rich("needs", { p: () => <Permission name="org.competitions.manage" /> })}
        />
      </PageLayout>
    );
  }

  if (created) {
    return (
      <PageLayout title={t("title")} subtitle={t("subtitleShort")}>
        <Notice
          icon={<CheckCircle2 className="text-success mx-auto size-8" strokeWidth={1.5} />}
          title={t("saved", { title: created.title })}
          body={created.endsAt ? t("savedHint") : t("savedNoEnd")}
          action={
            <Button asChild>
              <Link href="/competitions">{t("goTo")}</Link>
            </Button>
          }
        />
      </PageLayout>
    );
  }

  const dataset = datasets.find((d) => d.id === datasetId);
  const version = versions.find((v) => v.id === versionId);

  const submit = async () => {
    setSaving(true);
    try {
      const { competition } = await create.mutateAsync({
        slug: effectiveSlug,
        title: title.trim(),
        summary: summary.trim(),
        datasetId,
        datasetVersionId: versionId,
        metric,
        startsAt: null,
        endsAt: endsAt ? new Date(endsAt).toISOString() : null,
        maxSubmissionsPerDay: maxPerDay,
        tokenRewardTotal: 0,
        tokenRewardPlacements: 0,
        prize: prizeInputFrom(prize),
        grading,
        difficulty,
      });
      try {
        await uploadAnswerKey(competition.id, answerKey);
        setCreated({ ...competition, hasSolution: true });
      } catch (error) {
        // The draft exists either way; the key can be uploaded from its page.
        toast.error(
          tk("failedAfterCreate", {
            reason: error instanceof Error ? error.message : String(error),
          }),
        );
        setCreated(competition);
      }
    } catch {
      // The create call toasts its own failure.
    } finally {
      setSaving(false);
    }
  };

  return (
    <PageLayout
      title={t("title")}
      subtitle={t("subtitle")}
      actions={[<BackButton key="back" href="/competitions" label={t("all")} />]}
    >
      <Steps steps={STEP_KEYS.map((k) => t(`steps.${k}`))} current={step} onGo={setStep} />

      {step === 0 && (
        <FormSection title={t("steps.details")} description={t("detailsHint")}>
          <Field label={t("fieldTitle")} htmlFor="c-title">
            <Input
              id="c-title"
              autoFocus
              value={title}
              placeholder={t("titlePlaceholder")}
              onChange={(e) => setTitle(e.target.value)}
            />
          </Field>
          <Field label={t("slug")} htmlFor="c-slug" hint={t("slugHint")}>
            <Input
              id="c-slug"
              value={effectiveSlug}
              placeholder={SLUG_EXAMPLE}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(slugify(e.target.value));
              }}
            />
          </Field>
          <Field label={t("summary")} htmlFor="c-summary" span="full">
            <Textarea
              id="c-summary"
              className="min-h-28"
              value={summary}
              placeholder={t("summaryPlaceholder")}
              onChange={(e) => setSummary(e.target.value)}
            />
          </Field>
          <Field label={td("label")} htmlFor="c-difficulty">
            <DifficultySelect id="c-difficulty" value={difficulty} onChange={setDifficulty} />
          </Field>
        </FormSection>
      )}

      {step === 1 && (
        <FormSection title={t("steps.data")} description={t("dataHint")}>
          <Field label={t("dataset")} hint={datasets.length === 0 ? t("noDatasets") : undefined}>
            <Select
              value={datasetId}
              onValueChange={(v) => {
                setDatasetId(v);
                setVersionId("");
              }}
            >
              <SelectTrigger className="w-full" aria-label={t("dataset")}>
                <SelectValue placeholder={t("chooseDataset")} />
              </SelectTrigger>
              <SelectContent>
                {datasets.map((d) => (
                  <SelectItem key={d.id} value={d.id}>
                    {d.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label={t("version")} hint={t("versionHint")}>
            <Select value={versionId} onValueChange={setVersionId} disabled={!datasetId}>
              <SelectTrigger className="w-full" aria-label={t("version")}>
                <SelectValue placeholder={datasetId ? t("chooseVersion") : t("datasetFirst")} />
              </SelectTrigger>
              <SelectContent>
                {versions.map((v) => (
                  <SelectItem key={v.id} value={v.id}>
                    {t("versionNumber", { number: v.number })}
                    {v.notes ? ` · ${v.notes}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label={t("metric")} hint={t("metricHint")}>
            <Select value={metric} onValueChange={(v) => setMetric(v as Metric)}>
              <SelectTrigger className="w-full" aria-label={t("metric")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {METRICS.map((m) => (
                  <SelectItem key={m} value={m}>
                    {t("metricOption", {
                      metric: tm(m),
                      direction: HIGHER_IS_BETTER[m] ? "higher" : "lower",
                    })}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label={tk("section")} hint={tk("sectionHint")} span="full">
            <AnswerKeyFields value={answerKey} onChange={setAnswerKey} />
          </Field>
        </FormSection>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <FormSection title={t("schedule")} description={t("scheduleHint")}>
            <Field
              label={t("ends")}
              htmlFor="c-ends"
              hint={endsAt && !endsInFuture ? t("future") : t("neededToOpen")}
            >
              <Input
                id="c-ends"
                type="datetime-local"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
              />
            </Field>
            <Field label={t("perPerson")} htmlFor="c-limit">
              <Input
                id="c-limit"
                type="number"
                min={1}
                value={maxPerDay}
                onChange={(e) => setMaxPerDay(Math.max(1, Number(e.target.value) || 1))}
              />
            </Field>
          </FormSection>
          <FormSection title={t("rewards")} description={t("rewardsHint")} cols={1}>
            <PrizeFields
              value={prize}
              onChange={setPrize}
              idPrefix="c-prize"
              allowCash={cashPrizes}
            />
            <OrgWalletHint prize={prize} />
          </FormSection>
          <FormSection title={t("grading")} description={t("gradingHint")} cols={1}>
            <GradingFields value={grading} onChange={setGrading} idPrefix="c-grading" />
          </FormSection>
        </div>
      )}

      {step === 3 && (
        <FormSection title={t("steps.review")} description={t("reviewHint")} cols={1}>
          <dl className="grid gap-3 text-sm sm:grid-cols-[12rem_1fr]">
            <dt className="text-muted-foreground">{t("fieldTitle")}</dt>
            <dd className="text-foreground">{title}</dd>
            <dt className="text-muted-foreground">{t("slug")}</dt>
            <dd className="mono-data">{effectiveSlug}</dd>
            <dt className="text-muted-foreground">{t("data")}</dt>
            <dd className="text-foreground">
              {dataset?.title} · {t("versionNumber", { number: version?.number ?? 0 })}
            </dd>
            <dt className="text-muted-foreground">{t("scoring")}</dt>
            <dd className="text-foreground">
              {t("scoringValue", {
                metric: tm(metric),
                direction: HIGHER_IS_BETTER[metric] ? "higher" : "lower",
              })}
            </dd>
            <dt className="text-muted-foreground">{tk("section")}</dt>
            <dd className="text-foreground">
              {answerKey.file?.name} · {answerKey.idColumn} / {answerKey.targetColumn}
            </dd>
            <dt className="text-muted-foreground">{t("ends")}</dt>
            <dd className="text-foreground">
              {endsAt ? formatDate(new Date(endsAt).toISOString()) : t("notSet")}
            </dd>
            <dt className="text-muted-foreground">{t("perDay")}</dt>
            <dd className="text-foreground">{format.number(maxPerDay)}</dd>
            <dt className="text-muted-foreground">{t("rewards")}</dt>
            <dd className="text-foreground">
              <PrizeSummary prize={previewPrize(prize)} />
            </dd>
            <dt className="text-muted-foreground">{t("grading")}</dt>
            <dd className="text-foreground">
              <GradingSummary grading={grading} />
            </dd>
          </dl>
        </FormSection>
      )}

      <div className="flex items-center justify-between gap-3">
        <Button variant="ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>
          {tc("back")}
        </Button>
        {step < STEP_KEYS.length - 1 ? (
          <Button disabled={!stepValid[step]} onClick={() => setStep(step + 1)}>
            {tc("continue")}
          </Button>
        ) : (
          <Button disabled={saving || !stepValid.every(Boolean)} onClick={() => void submit()}>
            {saving ? t("creating") : t("create")}
          </Button>
        )}
      </div>
    </PageLayout>
  );
}
