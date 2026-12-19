"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { ExternalLink, Trash2 } from "lucide-react";

import {
  Badge,
  Button,
  DataTable,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  PageLayout,
  Skeleton,
  createColumns,
  type Column,
} from "@datarango/ui";

import { ExportButton } from "../components/export-button";
import { CreateQuizDialog } from "../components/create-quiz-dialog";
import { useDeleteQuiz, useMyQuizzes, type Quiz } from "../hooks/assessment";

const PAGE_SIZE = 20;

export function QuizzesPage() {
  const t = useTranslations("courseBuilder.quizzes");
  const router = useRouter();
  const [page, setPage] = useState(1);
  const { data, isLoading } = useMyQuizzes({ page, pageSize: PAGE_SIZE });
  const quizzes = data?.quizzes ?? [];
  const [deleting, setDeleting] = useState<Quiz | null>(null);

  const columns = useMemo(
    () =>
      createColumns<Quiz>({
        columns: [
          {
            id: "quiz",
            header: t("columns.quiz"),
            cell: ({ row }) => (
              <div className="min-w-0">
                <p className="text-foreground truncate font-medium">{row.original.title}</p>
                <p className="text-muted-foreground truncate text-xs">
                  {row.original.description || t("noDescription")}
                </p>
              </div>
            ),
          },
          {
            id: "rules",
            header: t("columns.rules"),
            cell: ({ row }) => (
              <span className="text-muted-foreground text-xs">
                {t("rules", {
                  pass: row.original.passThresholdPercent,
                  attempts: row.original.maxAttempts,
                  timed: row.original.timeLimitSeconds === null ? "no" : "yes",
                  minutes: Math.round((row.original.timeLimitSeconds ?? 0) / 60),
                })}
              </span>
            ),
          },
          {
            id: "status",
            header: t("columns.status"),
            cell: ({ row }) => (
              <Badge variant={row.original.status === "published" ? "success" : "outline"}>
                {row.original.status === "published" ? t("published") : t("draft")}
              </Badge>
            ),
          },
          {
            id: "updated",
            header: t("columns.updated"),
            cell: ({ row }) => (
              <span className="text-muted-foreground text-xs">
                {new Date(row.original.updatedAt).toLocaleDateString()}
              </span>
            ),
          },
        ] satisfies Column<Quiz>[],
        // Any quiz can be deleted; the server refuses one a course uses or
        // somebody has submitted, and says which.
        actions: (quiz) => [
          { label: t("open"), icon: ExternalLink, href: `/quizzes/${quiz.id}` },
          {
            label: t("delete"),
            icon: Trash2,
            variant: "destructive",
            onClick: () => setDeleting(quiz),
          },
        ],
        onRowClick: (row) => router.push(`/quizzes/${row.original.id}`),
      }),
    [router, t],
  );

  return (
    <PageLayout
      title={t("title")}
      subtitle={t("subtitle")}
      actions={[
        <ExportButton
          key="export"
          path="/learning/assessment/quizzes"
          name="quizzes"
          disabled={!data?.total}
        />,
        <CreateQuizDialog key="create" />,
      ]}
    >
      {isLoading ? (
        <Skeleton skeleton="table" rows={5} columns={3} />
      ) : (
        <DataTable
          columns={columns}
          data={quizzes}
          total={data?.total ?? 0}
          page={page}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
          showPageSizeChange={false}
          empty={{
            title: t("empty"),
            description: t("emptyHint"),
          }}
        />
      )}

      {deleting && <DeleteQuizDialog quiz={deleting} onDone={() => setDeleting(null)} />}
    </PageLayout>
  );
}

const DeleteQuizDialog = ({ quiz, onDone }: { quiz: Quiz; onDone: () => void }) => {
  const t = useTranslations("courseBuilder.quizzes.deleteDialog");
  const remove = useDeleteQuiz();
  return (
    <Dialog open onOpenChange={(o) => !o && onDone()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("title", { title: quiz.title })}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost">{t("cancel")}</Button>
          </DialogClose>
          <Button
            variant="destructive"
            disabled={remove.isPending}
            onClick={() => remove.mutate({ quizId: quiz.id }, { onSuccess: onDone })}
          >
            {remove.isPending ? t("deleting") : t("confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
