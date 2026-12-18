"use client";

import { useFormatter, useTranslations } from "next-intl";
import { Suspense, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import {
  BookOpen,
  Database,
  FileQuestion,
  ListChecks,
  Search as SearchIcon,
  Trophy,
} from "lucide-react";

import { Badge, Button, PageLayout, Skeleton } from "@datarango/ui";

import { useSearch, type SearchHit, type SearchKind } from "@/hooks/search";

const PAGE_SIZE = 12;

/** One row per indexed kind: tab, labels and where a hit links. */
const KINDS: {
  kind: SearchKind;
  icon: typeof BookOpen;
  href: (id: string) => string;
}[] = [
  {
    kind: "course",
    icon: BookOpen,
    href: (id) => `/dashboard/courses/${id}`,
  },
  {
    kind: "quiz",
    icon: FileQuestion,
    href: (id) => `/dashboard/quizzes/${id}`,
  },
  {
    kind: "dataset",
    icon: Database,
    href: (id) => `/dashboard/datasets/${id}`,
  },
  {
    kind: "competition",
    icon: Trophy,
    href: (id) => `/dashboard/competitions/${id}`,
  },
];

const kindOf = (kind: string) => KINDS.find((k) => k.kind === kind) ?? KINDS[0]!;

/**
 * Platform search results.
 *
 * `useSearchParams` needs a Suspense boundary in the App Router — without one
 * the whole route opts out of static rendering.
 */
export default function SearchPage() {
  const t = useTranslations("search");
  return (
    <Suspense
      fallback={
        <PageLayout title={t("title")}>
          <Skeleton skeleton="list" count={5} />
        </PageLayout>
      }
    >
      <SearchResults />
    </Suspense>
  );
}

const SearchResults = () => {
  const params = useSearchParams();
  const t = useTranslations("search");
  const q = params.get("q") ?? "";

  const [kind, setKind] = useState<SearchKind>("course");
  const [page, setPage] = useState(1);

  const { data, isLoading, error } = useSearch({ q, kind, page, pageSize: PAGE_SIZE });

  const hits = data?.hits ?? [];
  const total = data?.total ?? 0;
  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const switchKind = (next: SearchKind) => {
    setKind(next);
    setPage(1);
  };

  if (!q.trim()) {
    return (
      <PageLayout title={t("title")} subtitle={t("emptySubtitle")}>
        <div className="border-hairline bg-card rounded-xs border px-6 py-16 text-center">
          <SearchIcon className="text-muted-foreground mx-auto size-6" />
          <p className="font-heading text-ink mt-3 text-lg">{t("empty")}</p>
          <p className="text-muted-foreground mt-1 text-sm">{t("emptyHint")}</p>
        </div>
      </PageLayout>
    );
  }

  return (
    <PageLayout title={t("resultsTitle", { q })} subtitle={t("resultsSubtitle")}>
      <div className="flex flex-wrap gap-2">
        {KINDS.map((k) => (
          <KindTab
            key={k.kind}
            active={kind === k.kind}
            onClick={() => switchKind(k.kind)}
            icon={k.icon}
          >
            {t(`tabs.${k.kind}`)}
          </KindTab>
        ))}
      </div>

      {isLoading ? (
        <Skeleton skeleton="list" count={5} />
      ) : error ? (
        <div className="border-hairline bg-card rounded-xs border px-6 py-12 text-center">
          <p className="font-heading text-ink text-lg">{t("unavailable")}</p>
          {/*
            Search is an index over content that still exists — so the honest
            fallback is "browse instead", not "there's nothing here".
          */}
          <p className="text-muted-foreground mx-auto mt-1 max-w-md text-sm">
            {t("unavailableHint")}
          </p>
          <Button asChild variant="outline" className="mt-4">
            <Link href="/dashboard/courses">{t("browse")}</Link>
          </Button>
        </div>
      ) : hits.length === 0 ? (
        <div className="border-hairline bg-card rounded-xs border px-6 py-12 text-center">
          <p className="font-heading text-ink text-lg">{t(`noMatch.${kind}`, { q })}</p>
          <p className="text-muted-foreground mx-auto mt-1 max-w-md text-sm">{t("noMatchHint")}</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {hits.map((hit) => (
            <ResultRow key={hit.id} hit={hit} />
          ))}
        </ul>
      )}

      {lastPage > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-muted-foreground text-sm">
            {t("pageInfo", { page, pages: lastPage, count: total })}
          </p>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              {t("previous")}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={page >= lastPage}
              onClick={() => setPage((p) => p + 1)}
            >
              {t("next")}
            </Button>
          </div>
        </div>
      )}
    </PageLayout>
  );
};

const KindTab = ({
  active,
  onClick,
  icon: Icon,
  children,
}: {
  active: boolean;
  onClick: () => void;
  icon: typeof BookOpen;
  children: React.ReactNode;
}) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={active}
    className={
      active
        ? "border-primary-500 text-ink inline-flex items-center gap-1.5 rounded-xs border px-3 py-1.5 text-sm font-medium"
        : "border-hairline text-muted-foreground hover:text-ink inline-flex items-center gap-1.5 rounded-xs border px-3 py-1.5 text-sm"
    }
  >
    <Icon className="size-4" />
    {children}
  </button>
);

const ResultRow = ({ hit }: { hit: SearchHit }) => {
  const t = useTranslations("search");
  const format = useFormatter();
  const meta = kindOf(hit.kind);
  const href = meta.href(hit.id);

  const facets = hit.facets ?? {};
  const count = (key: string) => {
    const value = facets[key];
    return typeof value === "number" ? value : undefined;
  };
  const text = (key: string) => {
    const value = facets[key];
    return typeof value === "string" ? value : undefined;
  };

  const moduleCount = count("moduleCount");
  const questionCount = count("questionCount");
  const fileCount = count("fileCount");
  const endsAt = count("endsAt");
  const status = text("status");
  const metric = text("metric");
  const imageUrl = text("imageUrl") ?? null;
  const rawTags = facets.tags;
  const tags = Array.isArray(rawTags) ? rawTags : [];

  return (
    <li>
      <Link
        href={href}
        className="border-hairline bg-card hover:border-primary-500/40 block rounded-xs border px-4 py-3 transition-colors"
      >
        <div className="flex items-start gap-4">
          {imageUrl && (
            // Creator-supplied URL of unknown host — unoptimized, see the
            // discovery grid for the reasoning.
            <div className="bg-muted relative hidden h-16 w-24 shrink-0 overflow-hidden rounded-xs sm:block">
              <Image src={imageUrl} alt="" fill sizes="96px" className="object-cover" unoptimized />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-3">
              <p className="text-ink text-sm font-medium">{hit.title}</p>
              <div className="flex shrink-0 gap-1.5">
                {status === "closed" && <Badge variant="ghost">{t("closed")}</Badge>}
                <Badge variant="ghost">{t(`kind.${meta.kind}`)}</Badge>
              </div>
            </div>

            {hit.summary && (
              <p className="text-muted-foreground mt-1 line-clamp-2 text-sm leading-relaxed">
                {hit.summary}
              </p>
            )}

            <div className="text-muted-foreground mt-2 flex flex-wrap items-center gap-x-3 text-xs">
              {moduleCount !== undefined && (
                <span className="inline-flex items-center gap-1">
                  <ListChecks className="size-3.5" />
                  {t("modules", { count: moduleCount })}
                </span>
              )}
              {questionCount !== undefined && (
                <span className="inline-flex items-center gap-1">
                  <ListChecks className="size-3.5" />
                  {t("questions", { count: questionCount })}
                </span>
              )}
              {fileCount !== undefined && <span>{t("files", { count: fileCount })}</span>}
              {metric && <span>{t("scoredBy", { metric })}</span>}
              {endsAt !== undefined && status !== "closed" && (
                <span>
                  {t("ends", {
                    date: format.dateTime(new Date(endsAt * 1000), { dateStyle: "medium" }),
                  })}
                </span>
              )}
              {tags.slice(0, 4).map((tag) => (
                <span key={tag}>#{tag}</span>
              ))}
              <span>
                {t("updated", {
                  date: format.dateTime(new Date(hit.updatedAt), { dateStyle: "medium" }),
                })}
              </span>
            </div>
          </div>
        </div>
      </Link>
    </li>
  );
};
