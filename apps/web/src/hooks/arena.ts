"use client";

import { useTranslations } from "next-intl";
import { useApi } from "@datarango/api";
import type { CompetitionGrading, CompetitionPrize } from "@datarango/ui";

/**
 * Learner-facing arena API — datasets and competitions.
 *
 * Scoping follows what actually varies by org context: competition discovery
 * and detail genuinely differ for org members (org-private competitions are
 * invisible outside their org), so those queries stay org-scoped. Dataset
 * discovery is published-to-everyone and never varies by org; submissions are
 * the learner's own rows regardless of who granted a seat — both are
 * `orgScoped: false`, mirroring enrolments.
 *
 * Enums cross the wire as camelCase names, not ordinals.
 */

export type DatasetStatus = "draft" | "published";
export type DatasetFileStatus = "pending" | "ready" | "failed";
export type CompetitionStatus = "draft" | "open" | "closed";
export type SubmissionStatus = "awaitingUpload" | "pendingScoring" | "scored" | "failed";
export type Metric = "accuracy" | "f1" | "rocAuc" | "mae" | "rmse" | "logLoss";

export interface Dataset {
  id: string;
  ownerId: string;
  orgId: string | null;
  slug: string;
  title: string;
  summary: string;
  license: string;
  tags: string[];
  status: DatasetStatus;
  currentVersionId: string | null;
  downloadCount: number;
  createdAt: string;
  updatedAt: string;
  difficulty?: string;
}

export interface DatasetList {
  datasets: Dataset[];
  total: number;
}

export interface DatasetVersion {
  id: string;
  datasetId: string;
  number: number;
  notes: string;
  status: DatasetStatus;
  publishedAt: string | null;
  createdAt: string;
}

export interface DatasetFile {
  id: string;
  versionId: string;
  path: string;
  contentType: string;
  sizeBytes: number;
  status: DatasetFileStatus;
  createdAt: string;
  /** Set for a link entry: the data lives at this URL, not in our storage. */
  url?: string | null;
}

export interface VersionListing {
  versions: DatasetVersion[];
  files: DatasetFile[];
}

/** A presigned GET — the only way bytes leave the private bucket. */
export interface DownloadTicket {
  fileName: string;
  url: string;
  expiresAt: string;
}

export interface Competition {
  id: string;
  ownerId: string;
  orgId: string | null;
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
  /** Share of the test rows the live board scores (100 = no hidden private split). */
  publicSharePercent: number;
  tokenRewardTotal: number;
  tokenRewardPlacements: number;
  /** What each place receives. Optional: discover cards from older indexes may lack it. */
  prize?: CompetitionPrize;
  grading?: CompetitionGrading;
  /** An org competition its org made public (open to everyone). */
  isPublic?: boolean;
  /** Entries must attach their code (automatic grading weighs readability). */
  requiresCode?: boolean;
  closedAt?: string | null;
  finalizedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  difficulty?: string;
}

/** Discover cards also carry how many people joined. */
export interface DiscoveredCompetition extends Competition {
  participantCount: number;
}

export interface CompetitionList {
  competitions: DiscoveredCompetition[];
  total: number;
}

/** Where a competition is for a learner: what the discover `status` filter means. */
export type CompetitionPhase = "upcoming" | "live" | "ended";
export type CompetitionEligibility = "open" | "org";
export type CompetitionSort = "newest" | "endingSoon" | "prize";

export interface CompetitionDetail {
  competition: Competition;
  joined: boolean;
}

export interface LeaderboardEntry {
  /** Shared by tied entries. */
  rank: number;
  userId: string;
  displayName: string;
  score: string;
  submissionId: string;
}

export interface Leaderboard {
  /**
   * "public" while the competition runs. "private" once it has closed: `entries`
   * is then the final ranking (on the hidden rows) and `publicEntries` the board
   * people watched during the run.
   */
  board: "public" | "private";
  entries: LeaderboardEntry[];
  publicEntries: LeaderboardEntry[] | null;
  participantCount: number;
}

export interface Submission {
  id: string;
  competitionId: string;
  userId: string;
  fileName: string;
  sizeBytes: number;
  status: SubmissionStatus;
  score: string | null;
  /** Score on the hidden rows; only revealed once the competition has closed. */
  privateScore: string | null;
  scoredAt: string | null;
  submittedAt: string | null;
}

export interface MySubmissions {
  submissions: Submission[];
  todayCount: number;
}

export interface SubmissionTicket {
  submissionId: string;
  uploadUrl: string;
  method: string;
  contentType: string;
  expiresAt: string;
  /** Present when code was named on the ticket: PUT the code file here with `codeContentType`. */
  codeUploadUrl?: string | null;
  codeContentType?: string | null;
}

/**
 * Mirrors the server's MetricRules — the single source of ranking direction.
 * If a metric is ever added there, this map must say the same thing about it.
 */
export const METRIC_HIGHER_IS_BETTER: Record<Metric, boolean> = {
  accuracy: true,
  f1: true,
  rocAuc: true,
  mae: false,
  rmse: false,
  logLoss: false,
};

/** Submissions are CSV only, capped to match the server's SubmissionLimits. */
export const SUBMISSION_MAX_BYTES = 20 * 1024 * 1024;

// ── Datasets ───────────────────────────────────────────────────────────────

/** Published datasets from every owner — not a creator's drafting list. */
export const useDiscoverDatasets = (options: {
  search?: string;
  page?: number;
  pageSize?: number;
}) =>
  useApi.query<DatasetList>(
    ["arena-datasets-discover", options.search ?? "", String(options.page ?? 1)],
    "/arena/datasets/discover",
    {
      orgScoped: false,
      params: {
        search: options.search || undefined,
        page: options.page,
        pageSize: options.pageSize,
      },
    },
  );

export const useDataset = (datasetId: string) =>
  useApi.query<Dataset>(["arena-dataset", datasetId], `/arena/datasets/${datasetId}`, {
    orgScoped: false,
    enabled: !!datasetId,
  });

/** Versions with their files — the detail page's contents table. */
export const useDatasetVersions = (datasetId: string) =>
  useApi.query<VersionListing>(
    ["arena-dataset-versions", datasetId],
    `/arena/datasets/${datasetId}/versions`,
    {
      orgScoped: false,
      enabled: !!datasetId,
    },
  );

/**
 * Mints a ten-minute presigned GET. The URL is opened directly by the browser
 * — it carries its own authorisation in the signature, so nothing else belongs
 * on that request (the same rule that keeps upload bytes off @datarango/api).
 */
export const useDownloadDatasetFile = () => {
  const t = useTranslations("toasts");
  return useApi.mutation<{ fileId: string }, DownloadTicket>(
    (v) => `/arena/datasets/files/${v.fileId}/download`,
    { toast: { error: t("downloadFailed") } },
  );
};

// ── Competitions ───────────────────────────────────────────────────────────

/** Open/closed competitions across the platform, plus the caller's org's private ones. */
export const useDiscoverCompetitions = (options: {
  search?: string;
  status?: CompetitionPhase;
  eligibility?: CompetitionEligibility;
  sort?: CompetitionSort;
  page?: number;
  pageSize?: number;
}) =>
  useApi.query<CompetitionList>(
    [
      "arena-competitions-discover",
      options.search ?? "",
      options.status ?? "",
      options.eligibility ?? "",
      options.sort ?? "",
      String(options.page ?? 1),
      String(options.pageSize ?? ""),
    ],
    "/arena/competitions/discover",
    {
      // Org-private visibility varies by org context — cache per org (§3).
      params: {
        search: options.search || undefined,
        status: options.status,
        eligibility: options.eligibility,
        sort: options.sort,
        page: options.page,
        pageSize: options.pageSize,
      },
    },
  );

/** Detail + whether the caller has already joined. */
export const useCompetition = (competitionId: string) =>
  useApi.query<CompetitionDetail>(
    ["arena-competition", competitionId],
    `/arena/competitions/${competitionId}`,
    { enabled: !!competitionId },
  );

export const useJoinCompetition = (competitionId: string) => {
  const t = useTranslations("toasts");
  return useApi.mutation<void, { participant: { id: string } }>(
    `/arena/competitions/${competitionId}/join`,
    {
      invalidates: [["arena-competition", competitionId], ["arena-competitions-discover"]],
      toast: { success: t("joined") },
    },
  );
};

export const useMySubmissions = (competitionId: string, joined: boolean) =>
  useApi.query<MySubmissions>(
    ["arena-my-submissions", competitionId],
    `/arena/competitions/${competitionId}/submissions/mine`,
    { orgScoped: false, enabled: !!competitionId && joined },
  );

/**
 * Standings, best submission per participant. Polls only while the caller says
 * the competition is live — a closed leaderboard cannot change without a
 * recompute nobody has run yet, so the interval drops away entirely.
 */
export const useLeaderboard = (competitionId: string, active: boolean) =>
  useApi.query<Leaderboard>(
    ["arena-leaderboard", competitionId],
    `/arena/competitions/${competitionId}/leaderboard`,
    {
      enabled: !!competitionId,
      refetchInterval: active ? 15_000 : undefined,
    },
  );

/** Mints the presigned PUT for a predictions CSV. */
export const useCreateSubmissionUpload = (competitionId: string) =>
  useApi.mutation<
    {
      fileName: string;
      contentType: string;
      sizeBytes: number;
      codeFileName?: string;
      codeSizeBytes?: number;
    },
    SubmissionTicket
  >(`/arena/competitions/${competitionId}/submissions/uploads`, {});

/** Marks an uploaded submission accepted — re-checks window and day cap server-side. */
export const useCompleteSubmission = (competitionId: string) => {
  const t = useTranslations("toasts");
  return useApi.mutation<{ submissionId: string }, { submission: Submission }>(
    (v) => `/arena/submissions/${v.submissionId}/complete`,
    {
      invalidates: [
        ["arena-my-submissions", competitionId],
        ["arena-leaderboard", competitionId],
      ],
      toast: { success: t("submissionReceived") },
    },
  );
};

/* ------------------------------- the transport ------------------------------ */

/**
 * Sends the CSV to the ticket's URL.
 *
 * Deliberately **not** routed through `@datarango/api` — that client stamps
 * every request with the session JWT and org headers, and the ticket URL is a
 * different origin (R2 / MinIO) that must never see them. The presigned URL
 * carries its own authorisation; Content-Type is the one header allowed, and
 * it must match the ticket exactly or the server deletes the object on
 * completion.
 */
/** Why the storage hop failed; the page turns the code into copy. */
export class UploadError extends Error {
  constructor(
    readonly code: "expired" | "refused" | "unreachable",
    readonly status?: number,
  ) {
    super(`upload ${code}${status ? ` (HTTP ${status})` : ""}`);
    this.name = "UploadError";
  }
}

export const putSubmissionToTicket = (
  ticket: SubmissionTicket,
  file: File,
  options: { signal?: AbortSignal } = {},
): Promise<void> => putFile(ticket.method, ticket.uploadUrl, ticket.contentType, file, options);

/** Sends the entry's code to the ticket's second URL (same rules as the CSV). */
export const putCodeToTicket = (
  ticket: SubmissionTicket,
  file: File,
  options: { signal?: AbortSignal } = {},
): Promise<void> =>
  ticket.codeUploadUrl && ticket.codeContentType
    ? putFile(ticket.method, ticket.codeUploadUrl, ticket.codeContentType, file, options)
    : Promise.resolve();

const putFile = (
  method: string,
  url: string,
  contentType: string,
  file: File,
  options: { signal?: AbortSignal },
): Promise<void> =>
  new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url, true);
    xhr.setRequestHeader("Content-Type", contentType);

    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(new UploadError(xhr.status === 403 ? "expired" : "refused", xhr.status));
    xhr.onerror = () => reject(new UploadError("unreachable"));
    xhr.onabort = () => reject(new DOMException("upload cancelled", "AbortError"));

    options.signal?.addEventListener("abort", () => xhr.abort(), { once: true });
    xhr.send(file);
  });

/** Code an entry may carry: what the readability reviewer reads. */
export const CODE_FILE_ACCEPT = ".py,.ipynb,.r,.R,.sql";
export const CODE_MAX_BYTES = 2 * 1024 * 1024;

export interface MyGrade {
  submissionId: string;
  metricScore: string;
  metricPoints: number | null;
  speedPoints: number | null;
  readability: number | null;
  readabilityNotes: string | null;
  manualGrade: number | null;
  manualNote: string | null;
  grade: number | null;
  finalRank: number | null;
}

/** The caller's own grade, once results are final (null before, or with no scored entry). */
export interface MyPayout {
  amountMinor: number;
  currency: string;
  status: "owed" | "paid";
  paidAt: string | null;
}

export const useMyGrade = (competitionId: string, enabled: boolean) =>
  useApi.query<{ grade: MyGrade | null; payout?: MyPayout | null }>(
    ["arena-my-grade", competitionId],
    `/arena/competitions/${competitionId}/grade/mine`,
    { enabled: !!competitionId && enabled },
  );

/** Where the caller wants prize money sent. What a bank transfer or international wire asks for. */
export interface PayoutAccount {
  accountName: string;
  accountNumber: string;
  bankName: string;
  /** ISO 3166-1 alpha-2. */
  bankCountry: string;
  swiftCode: string | null;
  iban: string | null;
  routingNumber: string | null;
  bankAddress: string | null;
  currency: string | null;
  updatedAt?: string;
}

const PAYOUT_ACCOUNT = ["arena-payout-account"];

export const usePayoutAccount = () =>
  useApi.query<{ account: PayoutAccount | null }>(
    PAYOUT_ACCOUNT,
    "/arena/competitions/payout-account",
    { orgScoped: false },
  );

export const useSavePayoutAccount = () =>
  useApi.mutation<Omit<PayoutAccount, "updatedAt">, { account: PayoutAccount }>(
    "/arena/competitions/payout-account",
    { method: "PUT", invalidates: [PAYOUT_ACCOUNT] },
  );
