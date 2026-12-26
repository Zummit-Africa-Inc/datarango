"use client";

import type {
  CompetitionGrades,
  CompetitionGrading,
  CompetitionPrize,
  Difficulty,
  PrizeInput,
} from "@datarango/ui";

import { useApi } from "@datarango/api";

/**
 * Datarango's own datasets and competitions, for staff.
 *
 * Everything here goes to `/staff/arena/*`. Arena checks the staff permission
 * (arena:datasets:view/manage, arena:competitions:view/manage) and acts as
 * the platform owner, so these reach Datarango's content only: a creator's or
 * an organization's datasets never appear and can't be changed from here.
 */

export type Metric = "accuracy" | "f1" | "rocAuc" | "mae" | "rmse" | "logLoss";
export type CompetitionStatus = "draft" | "open" | "closed";
export type PublishStatus = "draft" | "published";

export const METRICS: Metric[] = ["accuracy", "f1", "rocAuc", "mae", "rmse", "logLoss"];

/** True when a higher score ranks better; mirrors arena's MetricRules. */
export const HIGHER_IS_BETTER: Record<Metric, boolean> = {
  accuracy: true,
  f1: true,
  rocAuc: true,
  mae: false,
  rmse: false,
  logLoss: false,
};

export const METRIC_LABEL: Record<Metric, string> = {
  accuracy: "Accuracy",
  f1: "F1",
  rocAuc: "ROC AUC",
  mae: "MAE",
  rmse: "RMSE",
  logLoss: "Log loss",
};

export interface Dataset {
  id: string;
  slug: string;
  title: string;
  summary: string;
  license: string;
  tags: string[];
  status: PublishStatus;
  currentVersionId: string | null;
  downloadCount: number;
  difficulty?: Difficulty;
  createdAt: string;
  updatedAt: string;
}

export interface DatasetVersion {
  id: string;
  datasetId: string;
  number: number;
  notes: string;
  status: PublishStatus;
  publishedAt: string | null;
  createdAt: string;
}

export interface DatasetFile {
  id: string;
  versionId: string;
  path: string;
  contentType: string;
  sizeBytes: number;
  status: "pending" | "ready" | string;
  createdAt: string;
  /** Set for a link entry: the data lives at this URL, not in our storage. */
  url?: string | null;
}

export interface Competition {
  id: string;
  slug: string;
  title: string;
  summary: string;
  datasetId: string;
  datasetVersionId: string;
  metric: Metric;
  status: CompetitionStatus;
  startsAt: string | null;
  endsAt: string | null;
  maxSubmissionsPerDay: number;
  tokenRewardTotal: number;
  tokenRewardPlacements: number;
  /** What each place receives (tokens or cash); the token fields above mirror token prizes. */
  prize: CompetitionPrize;
  grading: CompetitionGrading;
  /** Set when an organization runs it (seen on Prize Approvals; Datarango's own have none). */
  orgId?: string | null;
  /** Cash prizes only: whether a platform admin has approved the prize money. */
  prizeApproval?: {
    status: "notNeeded" | "pending" | "approved" | "rejected";
    note: string | null;
    reviewedAt: string | null;
  };
  /** Whether the answer key is uploaded; entries can't be scored without it. */
  hasSolution?: boolean;
  publicSharePercent?: number;
  difficulty?: Difficulty;
  openedAt?: string | null;
  closedAt?: string | null;
  finalizedAt?: string | null;
  resultsPublishedAt?: string | null;
  isPublic?: boolean;
  requiresCode?: boolean;
  createdAt: string;
  updatedAt: string;
}

/** A presigned PUT. The bytes go straight to storage, never through the gateway. */
export interface UploadTicket {
  uploadUrl: string;
  method: string;
  contentType: string;
  expiresAt: string;
}

const DATASETS = ["staff-arena-datasets"];
const COMPETITIONS = ["staff-arena-competitions"];
const versionsKey = (datasetId: string) => ["staff-arena-versions", datasetId];

/* -------------------------------- datasets -------------------------------- */

export const useStaffDatasets = (enabled = true) =>
  useApi.query<{ datasets: Dataset[]; total: number }>(DATASETS, "/staff/arena/datasets", {
    params: { pageSize: 100 },
    enabled,
    orgScoped: false,
  });

/** The gateway returns the dataset itself here, not wrapped in `{ dataset }`. */
export const useStaffDataset = (datasetId: string) =>
  useApi.query<Dataset>([...DATASETS, datasetId], `/staff/arena/datasets/${datasetId}`, {
    enabled: !!datasetId,
    orgScoped: false,
  });

export const useDatasetVersions = (datasetId: string) =>
  useApi.query<{ versions: DatasetVersion[]; files: DatasetFile[] }>(
    versionsKey(datasetId),
    `/staff/arena/datasets/${datasetId}/versions`,
    { enabled: !!datasetId, orgScoped: false },
  );

export interface NewDataset {
  slug: string;
  title: string;
  summary: string;
  license: string;
  tags: string[];
  difficulty: Difficulty;
}

export const useCreateDataset = () =>
  useApi.mutation<NewDataset, { dataset: Dataset }>("/staff/arena/datasets", {
    invalidates: [DATASETS],
    toast: { success: "Dataset created" },
  });

export const useCreateVersion = (datasetId: string) =>
  useApi.mutation<{ notes: string }, { version: DatasetVersion }>(
    `/staff/arena/datasets/${datasetId}/versions`,
    { invalidates: [versionsKey(datasetId)], toast: { success: "Version created" } },
  );

export const useCreateUpload = (datasetId: string) =>
  useApi.mutation<
    { versionId: string; path: string; contentType: string; sizeBytes: number },
    UploadTicket & { fileId: string }
  >((v) => `/staff/arena/datasets/${datasetId}/versions/${v.versionId}/uploads`, {});

export const useCompleteUpload = (datasetId: string) =>
  useApi.mutation<{ fileId: string }, { file: DatasetFile }>(
    (v) => `/staff/arena/datasets/files/${v.fileId}/complete`,
    { invalidates: [versionsKey(datasetId)] },
  );

export const useAddDatasetLink = (datasetId: string) =>
  useApi.mutation<{ versionId: string; name: string; url: string }, { file: DatasetFile }>(
    (v) => `/staff/arena/datasets/${datasetId}/versions/${v.versionId}/links`,
    { invalidates: [versionsKey(datasetId)], toast: { success: "Link added" } },
  );

export const usePublishVersion = (datasetId: string) =>
  useApi.mutation<{ versionId: string }, unknown>(
    (v) => `/staff/arena/datasets/${datasetId}/versions/${v.versionId}/publish`,
    {
      invalidates: [versionsKey(datasetId), DATASETS],
      toast: { success: "Version published" },
    },
  );

/** How many competitions use it. Edit and delete are refused while any do, drafts included. */
export const useDatasetUsage = (datasetId: string) =>
  useApi.query<{ competitions: number; inUse: boolean }>(
    [...DATASETS, datasetId, "usage"],
    `/staff/arena/datasets/${datasetId}/usage`,
    { enabled: !!datasetId, orgScoped: false },
  );

export type DatasetEdit = Partial<Omit<NewDataset, "slug">>;

export const useUpdateDataset = (datasetId: string) =>
  useApi.mutation<DatasetEdit, { dataset: Dataset }>(`/staff/arena/datasets/${datasetId}`, {
    method: "PATCH",
    invalidates: [DATASETS],
    toast: { success: "Dataset saved" },
  });

export const useDeleteDataset = (datasetId: string) =>
  useApi.mutation<void, { deleted: boolean }>(`/staff/arena/datasets/${datasetId}`, {
    method: "DELETE",
    invalidates: [DATASETS],
    toast: { success: "Dataset deleted" },
  });

/* ------------------------------ competitions ------------------------------ */

export const useStaffCompetitions = (enabled = true) =>
  useApi.query<{ competitions: Competition[]; total: number }>(
    COMPETITIONS,
    "/staff/arena/competitions",
    { params: { pageSize: 100 }, enabled, orgScoped: false },
  );

export interface NewCompetition {
  slug: string;
  title: string;
  summary: string;
  datasetId: string;
  datasetVersionId: string;
  metric: Metric;
  startsAt: string | null;
  endsAt: string | null;
  maxSubmissionsPerDay: number;
  tokenRewardTotal: number;
  tokenRewardPlacements: number;
  prize?: PrizeInput;
  grading?: CompetitionGrading;
  difficulty: Difficulty;
}

export const useCreateCompetition = () =>
  useApi.mutation<NewCompetition, { competition: Competition }>("/staff/arena/competitions", {
    invalidates: [COMPETITIONS],
    toast: { success: "Competition saved as a draft" },
  });

export const useOpenCompetition = () =>
  useApi.mutation<{ competitionId: string }, { competition: Competition }>(
    (v) => `/staff/arena/competitions/${v.competitionId}/open`,
    { invalidates: [COMPETITIONS], toast: { success: "Competition opened" } },
  );

export const useCloseCompetition = () =>
  useApi.mutation<{ competitionId: string }, { competition: Competition }>(
    (v) => `/staff/arena/competitions/${v.competitionId}/close`,
    { invalidates: [COMPETITIONS], toast: { success: "Competition closed" } },
  );

export const useStaffCompetition = (competitionId: string) =>
  useApi.query<{ competition: Competition }>(
    [...COMPETITIONS, "detail", competitionId],
    `/staff/arena/competitions/${competitionId}`,
    { enabled: !!competitionId, orgScoped: false },
  );

export interface CompetitionSubmission {
  id: string;
  fileName: string;
  status: "awaitingUpload" | "pendingScoring" | "scored" | "failed" | "scoringFailed";
  score: string | null;
  privateScore: string | null;
  submittedAt: string | null;
  scoreError: string | null;
}

export interface CompetitionEntry {
  userId: string;
  displayName: string;
  joinedAt: string;
  submissionCount: number;
  scoredCount: number;
  pendingCount: number;
  failedCount: number;
  bestScore: string | null;
  lastSubmittedAt: string | null;
  submissions: CompetitionSubmission[];
}

export interface CompetitionEntries {
  participantCount: number;
  submissionCount: number;
  scoredCount: number;
  pendingCount: number;
  failedCount: number;
  entries: CompetitionEntry[];
}

/** Every participant and where their submissions stand. */
export const useStaffCompetitionEntries = (competitionId: string, enabled: boolean) =>
  useApi.query<CompetitionEntries>(
    [...COMPETITIONS, "detail", competitionId, "entries"],
    `/staff/arena/competitions/${competitionId}/entries`,
    { enabled: !!competitionId && enabled, orgScoped: false, refetchInterval: 30_000 },
  );

export const useStaffLeaderboard = (competitionId: string, enabled: boolean) =>
  useApi.query<{ entries: { userId: string; displayName: string; score: string }[] }>(
    [...COMPETITIONS, "detail", competitionId, "leaderboard"],
    `/staff/arena/competitions/${competitionId}/leaderboard`,
    { enabled: !!competitionId && enabled, orgScoped: false },
  );

export type CompetitionEdit = Partial<
  Pick<
    Competition,
    | "title"
    | "summary"
    | "metric"
    | "startsAt"
    | "endsAt"
    | "maxSubmissionsPerDay"
    | "tokenRewardTotal"
    | "tokenRewardPlacements"
    | "difficulty"
  >
> & { prize?: PrizeInput; grading?: CompetitionGrading };

/** Drafts, and open ones before the first submission (not the prize). */
export const useUpdateCompetition = (competitionId: string) =>
  useApi.mutation<CompetitionEdit, { competition: Competition }>(
    `/staff/arena/competitions/${competitionId}`,
    { method: "PATCH", invalidates: [COMPETITIONS], toast: { success: "Competition saved" } },
  );

/** Drafts, and open ones before the first submission; after that it can only be closed. */
export const useDeleteCompetition = (competitionId: string) =>
  useApi.mutation<void, { deleted: boolean }>(`/staff/arena/competitions/${competitionId}`, {
    method: "DELETE",
    invalidates: [COMPETITIONS],
    toast: { success: "Competition deleted" },
  });

export const useCreateSolutionUpload = () =>
  useApi.mutation<{ competitionId: string }, UploadTicket>(
    (v) => `/staff/arena/competitions/${v.competitionId}/solution/uploads`,
    {},
  );

export const useCompleteSolutionUpload = () =>
  useApi.mutation<
    { competitionId: string; idColumn: string; targetColumn: string },
    { competition: Competition }
  >((v) => `/staff/arena/competitions/${v.competitionId}/solution/complete`, {
    invalidates: [COMPETITIONS],
    toast: { success: "Answer key saved" },
  });

/* -------------------------------- transport ------------------------------- */

/**
 * PUTs a file to a presigned ticket. Not through `@datarango/api`: that client
 * adds the session token, and the storage origin must never see it. The
 * Content-Type must match the ticket exactly.
 */
export const putToTicket = (ticket: UploadTicket, file: File): Promise<void> =>
  new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(ticket.method || "PUT", ticket.uploadUrl, true);
    xhr.setRequestHeader("Content-Type", ticket.contentType);
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(
            new Error(
              xhr.status === 403
                ? "The upload link expired. Try again."
                : `Storage refused the upload (HTTP ${xhr.status}).`,
            ),
          );
    xhr.onerror = () => reject(new Error("The upload could not reach storage."));
    xhr.send(file);
  });

/** Content types arena accepts for dataset files, by extension. */
export const contentTypeFor = (name: string): string | null => {
  const ext = name.toLowerCase().split(".").pop() ?? "";
  return (
    {
      csv: "text/csv",
      tsv: "text/tab-separated-values",
      json: "application/json",
      ndjson: "application/x-ndjson",
      jsonl: "application/x-ndjson",
      txt: "text/plain",
      zip: "application/zip",
      gz: "application/gzip",
      xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      parquet: "application/vnd.apache.parquet",
    }[ext] ?? null
  );
};

export const formatBytes = (bytes: number) =>
  bytes < 1024
    ? `${bytes} B`
    : bytes < 1024 * 1024
      ? `${(bytes / 1024).toFixed(1)} KB`
      : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

export const slugify = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);

/** Graded entries after the close, with links to their code. */
export const useStaffCompetitionGrades = (competitionId: string, enabled: boolean) =>
  useApi.query<CompetitionGrades>(
    [...COMPETITIONS, "detail", competitionId, "grades"],
    `/staff/arena/competitions/${competitionId}/grades`,
    { enabled: !!competitionId && enabled, refetchInterval: 30_000 },
  );

export const useSetManualGrade = (competitionId: string) =>
  useApi.mutation<{ userId: string; grade: number; note: string }, unknown>(
    (v) => `/staff/arena/competitions/${competitionId}/grades/${v.userId}`,
    { method: "PUT", invalidates: [[...COMPETITIONS, "detail", competitionId, "grades"]] },
  );

export const usePublishResults = (competitionId: string) =>
  useApi.mutation<void, { competition: Competition }>(
    `/staff/arena/competitions/${competitionId}/results/publish`,
    { invalidates: [COMPETITIONS], toast: { success: "Results published" } },
  );

export type PrizeReviewStatus = "pending" | "approved" | "rejected";

/** Draft competitions offering prize money, by review status. */
export const usePrizeReviews = (status: PrizeReviewStatus) =>
  useApi.query<{ competitions: Competition[] }>(
    ["staff-prize-reviews", status],
    `/staff/arena/prize-reviews?status=${status}`,
  );

export const useReviewPrize = () =>
  useApi.mutation<
    { competitionId: string; approve: boolean; note?: string },
    { competition: Competition }
  >((v) => `/staff/arena/competitions/${v.competitionId}/prize-review`, {
    invalidates: [["staff-prize-reviews"], COMPETITIONS],
    toast: { success: "Decision recorded" },
  });

/** A cash prize that a platform admin hasn't approved keeps the competition from opening. */
export const awaitingPrizeApproval = (c: Pick<Competition, "prize" | "prizeApproval">) =>
  c.prize?.kind === "cash" && c.prizeApproval?.status !== "approved";

export type PayoutStatus = "owed" | "paid";

export interface PrizePayout {
  id: string;
  competitionId: string;
  competitionTitle: string;
  rank: number;
  userId: string;
  winnerName: string;
  amountMinor: number;
  currency: string;
  status: PayoutStatus;
  reference: string | null;
  paidAt: string | null;
  createdAt: string;
}

/** Where a winner asked for prize money to go. Null until they add it. */
export interface PayoutAccount {
  accountName: string;
  accountNumber: string;
  bankName: string;
  bankCountry: string;
  swiftCode: string | null;
  iban: string | null;
  routingNumber: string | null;
  bankAddress: string | null;
  currency: string | null;
  updatedAt: string;
}

export interface PrizePayoutRow {
  payout: PrizePayout;
  account: PayoutAccount | null;
}

/** Prize money owed to (or paid to) winners across every competition, with their bank details. */
export const usePrizePayouts = (status: PayoutStatus) =>
  useApi.query<{ payouts: PrizePayoutRow[] }>(
    ["staff-prize-payouts", status],
    `/staff/arena/prize-payouts?status=${status}`,
  );

export const useMarkPayoutPaid = () =>
  useApi.mutation<{ payoutId: string; reference: string }, { payout: PrizePayout }>(
    (v) => `/staff/arena/prize-payouts/${v.payoutId}/paid`,
    { invalidates: [["staff-prize-payouts"]], toast: { success: "Payment recorded" } },
  );
