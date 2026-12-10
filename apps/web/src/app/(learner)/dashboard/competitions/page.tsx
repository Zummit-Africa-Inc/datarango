"use client";

import { useTranslations } from "next-intl";
import { Trophy } from "lucide-react";
import { Suspense } from "react";

import {
  EmptyState,
  listParam,
  ListToolbar,
  PageLayout,
  Pagination,
  Skeleton,
  useListParams,
} from "@datarango/ui";

import {
  CompetitionCard,
  CompetitionRow,
  useNow,
} from "@/components/competitions/competition-meta";
import {
  useDiscoverCompetitions,
  type CompetitionEligibility,
  type CompetitionPhase,
  type CompetitionSort,
} from "@/hooks/arena";

const PAGE_SIZES = [12, 24, 48];

const PHASES = ["upcoming", "live", "ended"] as const;
const ELIGIBILITY = ["open", "org"] as const;
const SORTS = ["endingSoon", "newest", "prize"] as const;

export default function CompetitionsPage() {
  return (
    <Suspense fallback={<Skeleton skeleton="list" rows={6} />}>
      <CompetitionsList />
    </Suspense>
  );
}

const CompetitionsList = () => {
  const t = useTranslations("competitions.list");
  const tp = useTranslations("competitions.phase");
  const { params, set, reset } = useListParams({
    q: listParam.string(),
    // The API takes one value per filter, so these are single-select.
    status: listParam.manyOf(PHASES),
    eligibility: listParam.manyOf(ELIGIBILITY),
    sort: listParam.oneOf(SORTS, "endingSoon"),
    view: listParam.oneOf(["grid", "list"] as const, "grid"),
    size: listParam.number(12),
    page: listParam.number(1),
  });
  const pageSize = PAGE_SIZES.includes(params.size) ? params.size : 12;
  const status = params.status.at(-1) as CompetitionPhase | undefined;
  const eligibility = params.eligibility.at(-1) as CompetitionEligibility | undefined;
  const now = useNow();

  const { data, isLoading } = useDiscoverCompetitions({
    search: params.q,
    status,
    eligibility,
    sort: params.sort as CompetitionSort,
    page: params.page,
    pageSize,
  });

  const competitions = data?.competitions ?? [];
  const total = data?.total ?? 0;
  const filtered = Boolean(params.q || status || eligibility);

  return (
    <PageLayout title={t("title")} subtitle={t("subtitle")} count={data ? total : undefined}>
      <ListToolbar
        filters={[
          {
            key: "status",
            label: t("status"),
            options: (["live", "upcoming", "ended"] as const).map((value) => ({
              value,
              label: tp(value),
            })),
            value: status ? [status] : [],
            onChange: (value) => set({ status: value.slice(-1) as CompetitionPhase[] }),
          },
          {
            key: "eligibility",
            label: t("eligibility"),
            options: ELIGIBILITY.map((value) => ({
              value,
              label: t(`eligibilityOptions.${value}`),
            })),
            value: eligibility ? [eligibility] : [],
            onChange: (value) => set({ eligibility: value.slice(-1) as CompetitionEligibility[] }),
          },
        ]}
        onClearAll={reset}
        search={{
          value: params.q,
          onChange: (q) => set({ q }),
          placeholder: t("search"),
        }}
        sort={{
          value: params.sort,
          options: SORTS.map((value) => ({ value, label: t(`sort.${value}`) })),
          onChange: (sort) => set({ sort: sort as CompetitionSort }),
        }}
        view={{ value: params.view, onChange: (view) => set({ view }) }}
      />

      {isLoading ? (
        <Skeleton skeleton="list" rows={6} />
      ) : competitions.length === 0 ? (
        <EmptyState
          icon={Trophy}
          title={filtered ? t("noMatch") : t("none")}
          hint={filtered ? t("noMatchHint") : t("noneHint")}
        />
      ) : params.view === "list" ? (
        <div className="border-border bg-card overflow-hidden rounded-lg border">
          {competitions.map((competition) => (
            <CompetitionRow competition={competition} key={competition.id} now={now} />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {competitions.map((competition) => (
            <CompetitionCard competition={competition} key={competition.id} now={now} />
          ))}
        </div>
      )}

      <Pagination
        noun="competition"
        onPageChange={(next) => set({ page: next })}
        onPageSizeChange={(size) => set({ size })}
        page={params.page}
        pageSize={pageSize}
        pageSizes={PAGE_SIZES}
        total={total}
      />
    </PageLayout>
  );
};
