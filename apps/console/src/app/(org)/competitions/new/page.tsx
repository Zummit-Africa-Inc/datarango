"use client";

import { CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { usePermission } from "@datarango/auth";
import {
  Button,
  Input,
  PageLayout,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from "@datarango/ui";

import {
  BackButton,
  Field,
  FormSection,
  Notice,
  Permission,
  Steps,
  formatDate,
} from "@/components/console-ui";
import {
  HIGHER_IS_BETTER,
  METRIC_LABEL,
  useCreateOrgCompetition,
  useDatasetVersions,
  useMyDatasets,
  type Competition,
  type Metric,
} from "@/hooks/arena";

const METRICS: Metric[] = ["accuracy", "f1", "rocAuc", "mae", "rmse", "logLoss"];
const STEPS = ["Details", "Data & scoring", "Schedule & rules", "Review"];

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
  const canManage = usePermission("org.competitions.manage");
  const create = useCreateOrgCompetition();
  const { data: datasetList } = useMyDatasets();

  const [step, setStep] = useState(0);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [summary, setSummary] = useState("");
  const [datasetId, setDatasetId] = useState("");
  const [versionId, setVersionId] = useState("");
  const [metric, setMetric] = useState<Metric>("accuracy");
  const [endsAt, setEndsAt] = useState("");
  const [maxPerDay, setMaxPerDay] = useState(5);
  const [rewardTotal, setRewardTotal] = useState(0);
  const [placements, setPlacements] = useState(3);
  const [created, setCreated] = useState<Competition | null>(null);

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
    !!datasetId && !!versionId,
    maxPerDay >= 1 && (rewardTotal === 0 || placements >= 1) && (!endsAt || endsInFuture),
    true,
  ];

  if (!canManage) {
    return (
      <PageLayout title="New competition" subtitle="Private to this organization.">
        <Notice
          title="You can't run competitions"
          body={
            <>
              Creating one needs <Permission name="org.competitions.manage" />.
            </>
          }
        />
      </PageLayout>
    );
  }

  if (created) {
    return (
      <PageLayout title="New competition" subtitle="Private to this organization.">
        <Notice
          icon={<CheckCircle2 className="text-success mx-auto size-8" strokeWidth={1.5} />}
          title={`${created.title} is saved as a draft`}
          body={
            created.endsAt
              ? "Open it from the list when you're ready for entries."
              : "Set an end date, then open it from the list when you're ready for entries."
          }
          action={
            <Button asChild>
              <Link href="/competitions">Go to competitions</Link>
            </Button>
          }
        />
      </PageLayout>
    );
  }

  const dataset = datasets.find((d) => d.id === datasetId);
  const version = versions.find((v) => v.id === versionId);

  const submit = () =>
    create.mutate(
      {
        slug: effectiveSlug,
        title: title.trim(),
        summary: summary.trim(),
        datasetId,
        datasetVersionId: versionId,
        metric,
        startsAt: null,
        endsAt: endsAt ? new Date(endsAt).toISOString() : null,
        maxSubmissionsPerDay: maxPerDay,
        tokenRewardTotal: rewardTotal,
        tokenRewardPlacements: rewardTotal > 0 ? placements : 0,
      },
      { onSuccess: (data) => setCreated(data.competition) },
    );

  return (
    <PageLayout
      title="New competition"
      subtitle="Private to this organization. It starts as a draft, so nobody sees it until you open it."
      actions={[<BackButton key="back" href="/competitions" label="All competitions" />]}
    >
      <Steps steps={STEPS} current={step} onGo={setStep} />

      {step === 0 && (
        <FormSection title="Details" description="What competitors see first.">
          <Field label="Title" htmlFor="c-title">
            <Input
              id="c-title"
              autoFocus
              value={title}
              placeholder="Q3 churn modelling challenge"
              onChange={(e) => setTitle(e.target.value)}
            />
          </Field>
          <Field
            label="Link name"
            htmlFor="c-slug"
            hint="Unique across Datarango, because competitions are shared by link."
          >
            <Input
              id="c-slug"
              value={effectiveSlug}
              placeholder="q3-churn-modelling"
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(slugify(e.target.value));
              }}
            />
          </Field>
          <Field label="Summary" htmlFor="c-summary" span="full">
            <Textarea
              id="c-summary"
              className="min-h-28"
              value={summary}
              placeholder="What competitors are predicting, and how it's judged."
              onChange={(e) => setSummary(e.target.value)}
            />
          </Field>
        </FormSection>
      )}

      {step === 1 && (
        <FormSection
          title="Data & scoring"
          description="A competition pins one published version, so the problem can't change mid-run."
        >
          <Field
            label="Dataset"
            hint={datasets.length === 0 ? "You have no published datasets yet." : undefined}
          >
            <Select
              value={datasetId}
              onValueChange={(v) => {
                setDatasetId(v);
                setVersionId("");
              }}
            >
              <SelectTrigger className="w-full" aria-label="Dataset">
                <SelectValue placeholder="Choose a published dataset" />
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
          <Field label="Version" hint="Pinned for the whole run.">
            <Select value={versionId} onValueChange={setVersionId} disabled={!datasetId}>
              <SelectTrigger className="w-full" aria-label="Version">
                <SelectValue
                  placeholder={datasetId ? "Choose a version" : "Pick a dataset first"}
                />
              </SelectTrigger>
              <SelectContent>
                {versions.map((v) => (
                  <SelectItem key={v.id} value={v.id}>
                    v{v.number}
                    {v.notes ? ` · ${v.notes}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Metric" hint="How entries are ranked on the leaderboard.">
            <Select value={metric} onValueChange={(v) => setMetric(v as Metric)}>
              <SelectTrigger className="w-full" aria-label="Metric">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {METRICS.map((m) => (
                  <SelectItem key={m} value={m}>
                    {METRIC_LABEL[m]} ·{" "}
                    {HIGHER_IS_BETTER[m] ? "higher is better" : "lower is better"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </FormSection>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <FormSection
            title="Schedule"
            description="You can leave the end date for later while it's a draft."
          >
            <Field
              label="Ends"
              htmlFor="c-ends"
              hint={
                endsAt && !endsInFuture ? "Must be in the future." : "Needed before it can open."
              }
            >
              <Input
                id="c-ends"
                type="datetime-local"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
              />
            </Field>
            <Field label="Entries per person per day" htmlFor="c-limit">
              <Input
                id="c-limit"
                type="number"
                min={1}
                value={maxPerDay}
                onChange={(e) => setMaxPerDay(Math.max(1, Number(e.target.value) || 1))}
              />
            </Field>
          </FormSection>
          <FormSection
            title="Rewards"
            description="Recorded now and paid out when token rewards launch. Leave at 0 for none."
          >
            <Field label="Total tokens" htmlFor="c-reward">
              <Input
                id="c-reward"
                type="number"
                min={0}
                value={rewardTotal}
                onChange={(e) => setRewardTotal(Math.max(0, Number(e.target.value) || 0))}
              />
            </Field>
            <Field label="Paying places" htmlFor="c-places">
              <Input
                id="c-places"
                type="number"
                min={1}
                disabled={rewardTotal === 0}
                value={placements}
                onChange={(e) => setPlacements(Math.max(1, Number(e.target.value) || 1))}
              />
            </Field>
          </FormSection>
        </div>
      )}

      {step === 3 && (
        <FormSection
          title="Review"
          description="Saved as a draft. You open it from the list."
          cols={1}
        >
          <dl className="grid gap-3 text-sm sm:grid-cols-[12rem_1fr]">
            <dt className="text-muted-foreground">Title</dt>
            <dd className="text-ink">{title}</dd>
            <dt className="text-muted-foreground">Link name</dt>
            <dd className="mono-data">{effectiveSlug}</dd>
            <dt className="text-muted-foreground">Data</dt>
            <dd className="text-ink">
              {dataset?.title} · v{version?.number}
            </dd>
            <dt className="text-muted-foreground">Scoring</dt>
            <dd className="text-ink">
              {METRIC_LABEL[metric]} ({HIGHER_IS_BETTER[metric] ? "higher" : "lower"} is better)
            </dd>
            <dt className="text-muted-foreground">Ends</dt>
            <dd className="text-ink">
              {endsAt ? formatDate(new Date(endsAt).toISOString()) : "Not set"}
            </dd>
            <dt className="text-muted-foreground">Entries per day</dt>
            <dd className="text-ink">{maxPerDay}</dd>
            <dt className="text-muted-foreground">Rewards</dt>
            <dd className="text-ink">
              {rewardTotal > 0
                ? `${rewardTotal.toLocaleString()} tokens across the top ${placements}`
                : "None"}
            </dd>
          </dl>
        </FormSection>
      )}

      <div className="flex items-center justify-between gap-3">
        <Button variant="ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>
          Back
        </Button>
        {step < STEPS.length - 1 ? (
          <Button disabled={!stepValid[step]} onClick={() => setStep(step + 1)}>
            Continue
          </Button>
        ) : (
          <Button disabled={create.isPending || !stepValid.every(Boolean)} onClick={submit}>
            {create.isPending ? "Creating…" : "Create draft"}
          </Button>
        )}
      </div>
    </PageLayout>
  );
}
