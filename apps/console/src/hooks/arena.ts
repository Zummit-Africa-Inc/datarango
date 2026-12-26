"use client";

import type {
  CompetitionGrades,
  CompetitionGrading,
  CompetitionPrize,
  Difficulty,
  PrizeInput,
} from "@datarango/ui";

import { useTranslations } from "next-intl";
import { useApi } from "@datarango/api";

/**
 * Org-private competitions.
 *
 * The org half of arena, and the one place in the product where `orgScoped`
 * matters more than anywhere else. Everything here rides the **default
 * org-scoped** path so `@datarango/api` stamps `X-Org-Id` — and that header is
 * the whole mechanism: the gateway's resolver proves the caller is a member
 * before it stamps anything, `create_competition` records the org id it was
 * given, and the RLS discover policy then admits the row to that org's members
 * and nobody else. Passing `orgScoped: false` here (as the learner-facing
 * `web` hooks correctly do) would create PUBLIC competitions from an org
 * screen, which is the opposite of what this surface is for.
 *
 * There is deliberately no dataset half here: datasets are owner-scoped, and an
 * org-private competition still pins an ordinary published dataset version.
 */

export type Metric = "accuracy" | "f1" | "rocAuc" | "mae" | "rmse" | "logLoss";
export type CompetitionStatus = "draft" | "open" | "closed";

/** True when a HIGHER score ranks better. Mirrors the server's MetricRules — the leaderboard's ORDER BY agrees with this. */
export const HIGHER_IS_BETTER: Record<Metric, boolean> = {
  accuracy: true,
  f1: true,
  rocAuc: true,
  mae: false,
  rmse: false,
  logLoss: false,
};

export interface Competition {
  id: string;
  ownerId: string;
  /** Null for a public competition. Set means the org's — private unless {@link isPublic}. */
  orgId: string | null;
  /** An org competition the org has made public (listed for everyone). */
  isPublic?: boolean;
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
  /** Cash prizes only: whether a platform admin has approved the prize money. */
  prizeApproval?: {
    status: "notNeeded" | "pending" | "approved" | "rejected";
    note: string | null;
    reviewedAt: string | null;
  };
  /** Whether an answer key is uploaded; submissions can't be scored without one. */
  hasSolution?: boolean;
  /** Share of the answer key's rows the live leaderboard scores (the rest decide the final board). */
  publicSharePercent?: number;
  difficulty?: Difficulty;
  createdAt: string;
  updatedAt: string;
  openedAt?: string | null;
  closedAt?: string | null;
  resultsPublishedAt?: string | null;
}

export interface CompetitionList {
  competitions: Competition[];
  total: number;
}

export interface Dataset {
  id: string;
  slug: string;
  title: string;
  summary: string;
  license: string;
  status: "draft" | "published";
  currentVersionId: string | null;
}

export interface DatasetVersion {
  id: string;
  datasetId: string;
  number: number;
  notes: string;
  status: "draft" | "published";
  publishedAt: string | null;
}

export interface VersionListing {
  versions: DatasetVersion[];
}

export interface LeaderboardEntry {
  userId: string;
  displayName: string;
  score: string;
  submissionId: string;
}

export interface Leaderboard {
  entries: LeaderboardEntry[];
  participantCount: number;
}

const COMPETITIONS = ["arena-org-competitions"];
/** Under COMPETITIONS so every list mutation also refreshes an open detail page. */
const competitionKey = (id: string) => [...COMPETITIONS, "detail", id];

/**
 * The caller's own competitions.
 *
 * `list_competitions` is owner-scoped, so this is "competitions I run" rather
 * than "competitions this org has" — a distinction the screen states out loud,
 * because arena has no org-level ownership and another member's org-private
 * competition is manageable only by them.
 */
export const useMyCompetitions = (options: { page?: number; pageSize?: number } = {}) =>
  useApi.query<CompetitionList>(
    [...COMPETITIONS, String(options.page ?? 1)],
    "/arena/competitions",
    { params: { page: options.page, pageSize: options.pageSize ?? 50 } },
  );

/**
 * What this org can see — its own private competitions plus every public one.
 *
 * The same endpoint the learner uses; the difference is entirely the org header
 * this hook sends and the RLS policy that reads it.
 */
export const useOrgDiscoverable = (options: { search?: string; pageSize?: number } = {}) =>
  useApi.query<CompetitionList>(
    [...COMPETITIONS, "discover", options.search ?? ""],
    "/arena/competitions/discover",
    { params: { search: options.search || undefined, pageSize: options.pageSize ?? 50 } },
  );

export const useLeaderboard = (competitionId: string, enabled: boolean) =>
  useApi.query<Leaderboard>(
    [...competitionKey(competitionId), "leaderboard"],
    `/arena/competitions/${competitionId}/leaderboard`,
    { enabled: !!competitionId && enabled },
  );

/** Published datasets to pin. Owner-scoped list, drafts included — the form filters. */
export const useMyDatasets = () =>
  useApi.query<{ datasets: Dataset[]; total: number }>(["arena-org-datasets"], "/arena/datasets", {
    params: { pageSize: 100 },
  });

export const useDatasetVersions = (datasetId: string) =>
  useApi.query<VersionListing>(
    ["arena-org-dataset-versions", datasetId],
    `/arena/datasets/${datasetId}/versions`,
    { enabled: !!datasetId },
  );

export interface CreateCompetitionInput {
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
  difficulty?: Difficulty;
}

/**
 * Creates an ORG-PRIVATE competition, because this call carries `X-Org-Id`.
 *
 * The org id is never a body field — it comes from the envelope the gateway
 * stamps after proving membership, so a caller cannot name an org they do not
 * belong to.
 */
export const useCreateOrgCompetition = () => {
  const t = useTranslations("console.toasts");
  return useApi.mutation<CreateCompetitionInput, { competition: Competition }>(
    "/arena/competitions",
    {
      invalidates: [COMPETITIONS],
      toast: { success: t("competitionCreated") },
    },
  );
};

/** A presigned PUT for the hidden answer key. */
export interface SolutionTicket {
  uploadUrl: string;
  method: string;
  contentType: string;
  expiresAt: string;
}

export const useCreateSolutionUpload = () =>
  useApi.mutation<{ competitionId: string }, SolutionTicket>(
    (v) => `/arena/competitions/${v.competitionId}/solution/uploads`,
    {},
  );

export const useCompleteSolutionUpload = () =>
  useApi.mutation<
    { competitionId: string; idColumn: string; targetColumn: string },
    { competition: Competition }
  >((v) => `/arena/competitions/${v.competitionId}/solution/complete`, {
    invalidates: [COMPETITIONS],
  });

/**
 * Sends the file straight to storage. The URL carries its own signature, so
 * nothing from the API client (auth, org header) belongs on this request.
 */
export const putSolution = async (ticket: SolutionTicket, file: File): Promise<void> => {
  const res = await fetch(ticket.uploadUrl, {
    method: ticket.method || "PUT",
    headers: { "Content-Type": ticket.contentType },
    body: file,
  });
  if (!res.ok) throw new Error(`Storage refused the upload (HTTP ${res.status}).`);
};

export const useOpenCompetition = (competitionId: string) => {
  const t = useTranslations("console.toasts");
  return useApi.mutation<void, { competition: Competition }>(
    `/arena/competitions/${competitionId}/open`,
    {
      invalidates: [COMPETITIONS],
      toast: { success: t("competitionOpened") },
    },
  );
};

/** Closing is final — a closed competition cannot reopen, and its leaderboard is the record. */
export const useCloseCompetition = (competitionId: string) => {
  const t = useTranslations("console.toasts");
  return useApi.mutation<void, { competition: Competition }>(
    `/arena/competitions/${competitionId}/close`,
    { invalidates: [COMPETITIONS], toast: { success: t("competitionClosed") } },
  );
};

export interface CompetitionSubmission {
  id: string;
  userId: string;
  fileName: string;
  sizeBytes: number;
  status: "awaitingUpload" | "pendingScoring" | "scored" | "failed" | "scoringFailed";
  score: string | null;
  privateScore: string | null;
  scoredAt: string | null;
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

export const useCompetition = (competitionId: string) =>
  useApi.query<{ competition: Competition; joined: boolean }>(
    competitionKey(competitionId),
    `/arena/competitions/${competitionId}`,
    { enabled: !!competitionId },
  );

/** Every participant and where each submission stands. Owner only — arena refuses anyone else. */
export const useCompetitionEntries = (competitionId: string, enabled: boolean) =>
  useApi.query<CompetitionEntries>(
    [...competitionKey(competitionId), "entries"],
    `/arena/competitions/${competitionId}/entries`,
    // Pending submissions turn into scores as the scorer works through them.
    { enabled: !!competitionId && enabled, refetchInterval: 30_000 },
  );

export type UpdateCompetitionInput = Partial<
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

/** Drafts only: arena refuses to edit an opened competition. */
export const useUpdateCompetition = (competitionId: string) => {
  const t = useTranslations("console.toasts");
  return useApi.mutation<UpdateCompetitionInput, { competition: Competition }>(
    `/arena/competitions/${competitionId}`,
    { method: "PATCH", invalidates: [COMPETITIONS], toast: { success: t("competitionSaved") } },
  );
};

/** Drafts only: once opened, a competition is a record and can only be closed. */
export const useDeleteCompetition = (competitionId: string) => {
  const t = useTranslations("console.toasts");
  return useApi.mutation<void, { deleted: boolean }>(`/arena/competitions/${competitionId}`, {
    method: "DELETE",
    invalidates: [COMPETITIONS],
    toast: { success: t("competitionDeleted") },
  });
};

/** Public on Datarango or kept to the organization. Owner only; public needs a public dataset. */
export const useSetCompetitionVisibility = (competitionId: string) => {
  const t = useTranslations("console.toasts");
  return useApi.mutation<{ isPublic: boolean }, { competition: Competition }>(
    `/arena/competitions/${competitionId}/visibility`,
    { method: "PUT", invalidates: [COMPETITIONS], toast: { success: t("visibilityChanged") } },
  );
};

/** Graded entries after the close, with links to their code. Owner only. */
export const useCompetitionGrades = (competitionId: string, enabled: boolean) =>
  useApi.query<CompetitionGrades>(
    [...competitionKey(competitionId), "grades"],
    `/arena/competitions/${competitionId}/grades`,
    // Reviews and the final standings land in the background.
    { enabled: !!competitionId && enabled, refetchInterval: 30_000 },
  );

/** Manual grading: one entrant's grade (0–100) and note. */
export const useSetManualGrade = (competitionId: string) =>
  useApi.mutation<{ userId: string; grade: number; note: string }, unknown>(
    (v) => `/arena/competitions/${competitionId}/grades/${v.userId}`,
    { method: "PUT", invalidates: [[...competitionKey(competitionId), "grades"]] },
  );

/** Manual grading: releases the grades; the final standings follow. */
export const usePublishResults = (competitionId: string) => {
  const t = useTranslations("console.toasts");
  return useApi.mutation<void, { competition: Competition }>(
    `/arena/competitions/${competitionId}/results/publish`,
    { invalidates: [COMPETITIONS], toast: { success: t("resultsPublished") } },
  );
};

/** A cash prize that a platform admin hasn't approved keeps the competition from opening. */
export const awaitingPrizeApproval = (c: Pick<Competition, "prize" | "prizeApproval">) =>
  c.prize?.kind === "cash" && c.prizeApproval?.status !== "approved";

/** The organization's token wallet, which funds its competitions' token prizes. */
export const useOrgWallet = (enabled: boolean) =>
  useApi.query<{ orgId: string; balance: number }>(["org-wallet"], "/economy/wallet/org", {
    enabled,
  });
