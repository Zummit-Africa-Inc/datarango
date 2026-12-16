"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { useStaffPermission } from "@datarango/auth";
import {
  Button,
  DEFAULT_GRADING,
  DifficultySelect,
  GradingFields,
  Input,
  PageLayout,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  PrizeFields,
  Textarea,
  emptyPrizeDraft,
  gradingProblem,
  prizeDraftProblem,
  prizeInputFrom,
  toast,
  type CompetitionGrading,
  type Difficulty,
} from "@datarango/ui";

import { Field, FormActions, FormSection } from "@/components/form";
import { Notice } from "@/components/people-ui";
import {
  HIGHER_IS_BETTER,
  METRICS,
  METRIC_LABEL,
  putToTicket,
  slugify,
  useCompleteSolutionUpload,
  useCreateCompetition,
  useCreateSolutionUpload,
  useDatasetVersions,
  useStaffDatasets,
  type Metric,
} from "@/hooks/arena";

/**
 * A Datarango competition, public to every learner once opened. It pins one
 * published version of a platform dataset, so the problem can't change
 * mid-run, and is saved as a draft.
 */
export default function NewCompetitionPage() {
  const router = useRouter();
  const canManage = useStaffPermission("arena:competitions:manage");
  const canSeeDatasets = useStaffPermission("arena:datasets:view");
  const { data: datasetList } = useStaffDatasets(canManage && canSeeDatasets);
  const create = useCreateCompetition();

  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [summary, setSummary] = useState("");
  const [datasetId, setDatasetId] = useState("");
  const [versionId, setVersionId] = useState("");
  const [metric, setMetric] = useState<Metric>("accuracy");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [maxPerDay, setMaxPerDay] = useState(5);
  const [prize, setPrize] = useState(emptyPrizeDraft);
  const [grading, setGrading] = useState<CompetitionGrading>(DEFAULT_GRADING);
  const [difficulty, setDifficulty] = useState<Difficulty>("beginner");
  const [keyFile, setKeyFile] = useState<File | null>(null);
  const [idColumn, setIdColumn] = useState("id");
  const [targetColumn, setTargetColumn] = useState("target");
  const [saving, setSaving] = useState(false);
  const createUpload = useCreateSolutionUpload();
  const completeUpload = useCompleteSolutionUpload();

  const { data: listing } = useDatasetVersions(datasetId);
  const datasets = useMemo(
    () => (datasetList?.datasets ?? []).filter((d) => d.status === "published"),
    [datasetList],
  );
  const versions = useMemo(
    () => (listing?.versions ?? []).filter((v) => v.status === "published"),
    [listing],
  );

  // Create the draft, then upload its answer key. If the key fails, the draft
  // still exists and the key can be uploaded from its page.
  const save = async () => {
    if (!keyFile) return;
    setSaving(true);
    try {
      const { competition } = await create.mutateAsync({
        slug: effectiveSlug,
        title: title.trim(),
        summary: summary.trim(),
        datasetId,
        datasetVersionId: versionId,
        metric,
        startsAt: startsAt ? new Date(startsAt).toISOString() : null,
        endsAt: endsAt ? new Date(endsAt).toISOString() : null,
        maxSubmissionsPerDay: maxPerDay,
        tokenRewardTotal: 0,
        tokenRewardPlacements: 0,
        prize: prizeInputFrom(prize),
        grading,
        difficulty,
      });
      try {
        const ticket = await createUpload.mutateAsync({ competitionId: competition.id });
        await putToTicket(ticket, keyFile);
        await completeUpload.mutateAsync({
          competitionId: competition.id,
          idColumn: idColumn.trim(),
          targetColumn: targetColumn.trim(),
        });
      } catch (error) {
        toast.error(
          `Created, but the answer key didn't upload${error instanceof Error ? `: ${error.message}` : ""}. Upload it from the competition page.`,
        );
      }
      router.push(`/competitions/${competition.id}`);
    } catch {
      // The create call toasts its own failure.
    } finally {
      setSaving(false);
    }
  };

  if (!canManage) {
    return (
      <PageLayout title="New competition">
        <Notice
          title="You can't create competitions"
          body="This needs the arena:competitions:manage permission."
        />
      </PageLayout>
    );
  }

  const effectiveSlug = slugTouched ? slug : slugify(title);
  const endsInFuture = !!endsAt && new Date(endsAt) > new Date();
  const startsBeforeEnd = !startsAt || !endsAt || new Date(startsAt) < new Date(endsAt);
  const valid =
    title.trim().length > 0 &&
    effectiveSlug.length > 0 &&
    !!datasetId &&
    !!versionId &&
    !!keyFile &&
    idColumn.trim().length > 0 &&
    targetColumn.trim().length > 0 &&
    maxPerDay >= 1 &&
    (!endsAt || endsInFuture) &&
    startsBeforeEnd &&
    !prizeDraftProblem(prize) &&
    !gradingProblem(grading);

  return (
    <PageLayout
      title="New competition"
      subtitle="Public to every learner once opened. Saved as a draft until then."
      actions={[
        <Button key="back" asChild variant="ghost">
          <Link href="/competitions">
            <ArrowLeft />
            All competitions
          </Link>
        </Button>,
      ]}
    >
      <FormSection title="Details" description="What competitors see first.">
        <Field label="Title" htmlFor="c-title">
          <Input id="c-title" value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field label="Link name" htmlFor="c-slug" hint="Unique across Datarango.">
          <Input
            id="c-slug"
            value={effectiveSlug}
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
            onChange={(e) => setSummary(e.target.value)}
            placeholder="What competitors are predicting, and how it's judged."
          />
        </Field>
        <Field label="Difficulty" htmlFor="c-difficulty">
          <DifficultySelect id="c-difficulty" value={difficulty} onChange={setDifficulty} />
        </Field>
      </FormSection>

      <FormSection
        title="Data and scoring"
        description="Pins one published version of a Datarango dataset."
        cols={3}
      >
        <Field
          label="Dataset"
          hint={
            !canSeeDatasets
              ? "Choosing a dataset needs arena:datasets:view."
              : datasets.length === 0
                ? "No published datasets yet."
                : undefined
          }
        >
          <Select
            value={datasetId}
            onValueChange={(v) => {
              setDatasetId(v);
              setVersionId("");
            }}
          >
            <SelectTrigger className="w-full" aria-label="Dataset">
              <SelectValue placeholder="Choose a dataset" />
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
        <Field label="Version">
          <Select value={versionId} onValueChange={setVersionId} disabled={!datasetId}>
            <SelectTrigger className="w-full" aria-label="Version">
              <SelectValue placeholder={datasetId ? "Choose a version" : "Pick a dataset first"} />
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
        <Field label="Metric">
          <Select value={metric} onValueChange={(v) => setMetric(v as Metric)}>
            <SelectTrigger className="w-full" aria-label="Metric">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {METRICS.map((m) => (
                <SelectItem key={m} value={m}>
                  {METRIC_LABEL[m]} · {HIGHER_IS_BETTER[m] ? "higher" : "lower"} is better
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </FormSection>

      <FormSection
        title="Answer key"
        description="One row per test example: its id and the true value. Entries are scored against it; nobody can download it."
        cols={3}
      >
        <Field label="Answer file (CSV)" htmlFor="c-key-file">
          <Input
            id="c-key-file"
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => setKeyFile(e.target.files?.[0] ?? null)}
          />
        </Field>
        <Field label="Id column" htmlFor="c-key-id">
          <Input id="c-key-id" value={idColumn} onChange={(e) => setIdColumn(e.target.value)} />
        </Field>
        <Field label="Answer column" htmlFor="c-key-target">
          <Input
            id="c-key-target"
            value={targetColumn}
            onChange={(e) => setTargetColumn(e.target.value)}
          />
        </Field>
      </FormSection>

      <FormSection title="Schedule and rules" cols={3}>
        <Field label="Starts (optional)" htmlFor="c-starts">
          <Input
            id="c-starts"
            type="datetime-local"
            value={startsAt}
            onChange={(e) => setStartsAt(e.target.value)}
          />
        </Field>
        <Field
          label="Ends"
          htmlFor="c-ends"
          hint={
            endsAt && !endsInFuture
              ? "Must be in the future."
              : !startsBeforeEnd
                ? "Must be after the start."
                : "Needed before it can open."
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
        title="Prize"
        description="Tokens go to winners' wallets. Prize money is recorded when the competition is finalized and paid out by staff."
        cols={1}
      >
        <PrizeFields value={prize} onChange={setPrize} idPrefix="c-prize" />
      </FormSection>

      <FormSection title="Grading" description="How the final standings are decided." cols={1}>
        <GradingFields value={grading} onChange={setGrading} idPrefix="c-grading" />
      </FormSection>

      <FormActions>
        <Button disabled={!valid || saving} onClick={() => void save()}>
          {saving ? "Saving…" : "Save draft"}
        </Button>
      </FormActions>
    </PageLayout>
  );
}
