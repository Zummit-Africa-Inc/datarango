"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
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

import { ExportButton } from "@/components/export-button";
import { CreateQuizDialog } from "@/components/create-quiz-dialog";
import { useDeleteQuiz, useMyQuizzes, type Quiz } from "@/hooks/assessment";

/** "Unlimited" is the meaning of 0, and reads better than the number. */
const attemptsLabel = (maxAttempts: number) =>
  maxAttempts === 0
    ? "Unlimited attempts"
    : `${maxAttempts} attempt${maxAttempts === 1 ? "" : "s"}`;

const timeLabel = (seconds: number | null) =>
  seconds === null ? "Untimed" : `${Math.round(seconds / 60)} min`;

const PAGE_SIZE = 20;

export default function QuizzesPage() {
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
            header: "Quiz",
            cell: ({ row }) => (
              <div className="min-w-0">
                <p className="text-ink truncate font-medium">{row.original.title}</p>
                <p className="text-muted-foreground truncate text-xs">
                  {row.original.description || "No description."}
                </p>
              </div>
            ),
          },
          {
            id: "rules",
            header: "Rules",
            cell: ({ row }) => (
              <span className="text-muted-foreground text-xs">
                Pass {row.original.passThresholdPercent}% ·{" "}
                {attemptsLabel(row.original.maxAttempts)} ·{" "}
                {timeLabel(row.original.timeLimitSeconds)}
              </span>
            ),
          },
          {
            id: "status",
            header: "Status",
            cell: ({ row }) => (
              <Badge variant={row.original.status === "published" ? "success" : "outline"}>
                {row.original.status === "published" ? "Published" : "Draft"}
              </Badge>
            ),
          },
          {
            id: "updated",
            header: "Updated",
            cell: ({ row }) => (
              <span className="text-muted-foreground text-xs">
                {new Date(row.original.updatedAt).toLocaleDateString()}
              </span>
            ),
          },
        ] satisfies Column<Quiz>[],
        // Only what this row allows: a published quiz is frozen and can't be deleted.
        actions: (quiz) => [
          { label: "Open", icon: ExternalLink, href: `/quizzes/${quiz.id}` },
          {
            label: "Delete",
            icon: Trash2,
            variant: "destructive",
            hidden: quiz.status !== "draft",
            onClick: () => setDeleting(quiz),
          },
        ],
        onRowClick: (row) => router.push(`/quizzes/${row.original.id}`),
      }),
    [router],
  );

  return (
    <PageLayout
      title="Quizzes"
      subtitle="Standalone quizzes you can attach to a lesson or set as a module exercise."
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
            title: "No quizzes yet",
            description:
              "Every module needs an end-of-module exercise before its course can be published, and that exercise is a quiz — so this is usually the first stop.",
          }}
        />
      )}

      {deleting && <DeleteQuizDialog quiz={deleting} onDone={() => setDeleting(null)} />}
    </PageLayout>
  );
}

const DeleteQuizDialog = ({ quiz, onDone }: { quiz: Quiz; onDone: () => void }) => {
  const remove = useDeleteQuiz();
  return (
    <Dialog open onOpenChange={(o) => !o && onDone()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Delete {quiz.title}?</DialogTitle>
          <DialogDescription>
            The draft and its questions are removed for good. A lesson that uses it will show it as
            unavailable until you pick another quiz.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost">Cancel</Button>
          </DialogClose>
          <Button
            variant="destructive"
            disabled={remove.isPending}
            onClick={() => remove.mutate({ quizId: quiz.id }, { onSuccess: onDone })}
          >
            {remove.isPending ? "Deleting…" : "Delete quiz"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
