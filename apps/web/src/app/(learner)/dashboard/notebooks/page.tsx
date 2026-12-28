"use client";

import { useTranslations } from "next-intl";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, History, Info, Loader2, NotebookPen, Plus, Square } from "lucide-react";

import { NotebookWorkspace, useNewNotebook } from "@datarango/notebook";
import { Badge, Button, ConfirmDestructive, PageLayout, Skeleton } from "@datarango/ui";

import { AddDatasetButton } from "@/components/notebook/add-dataset-dialog";
import { DatasetHelpSheet } from "@/components/notebook/dataset-help-sheet";
import {
  isLive,
  useCurrentSession,
  useKeepAlive,
  useRequestSession,
  useStopSession,
  type NotebookSession,
} from "@/hooks/notebook";
import { idleMinutesLeft } from "@/lib/notebook-idle";

/**
 * The notebook session console.
 *
 * This page was a literal `<div>Page</div>` while the service behind it had a
 * full session lifecycle, RLS, quotas and a reaper — the same "built and
 * unreachable" shape as platform.media before its UI landed.
 *
 * It is one session rather than a list because the service allows exactly one
 * live session per user: a second kernel is a second sandbox and a second memory
 * reservation. So there is no notebooks list to build, and nothing to put behind
 * a per-notebook route.
 *
 * Once the session is running, the notebook workspace (`@datarango/notebook`)
 * opens below it: an editor whose cells run on the session's kernel, with the
 * learner's `.ipynb` files (on their home volume) in a History side panel. New
 * notebook and History sit in the header beside Stop. The open file is kept in
 * the URL (`?file=`) so a reload or a shared link reopens it.
 */
export default function NotebooksPage() {
  // useSearchParams needs a Suspense boundary to keep the route prerenderable.
  return (
    <Suspense fallback={<Skeleton skeleton="page" />}>
      <Notebooks />
    </Suspense>
  );
}

/** The open notebook, mirrored into `?file=`. */
const useOpenFile = () => {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const file = params.get("file");

  const open = useCallback(
    (path: string | null) => {
      const next = new URLSearchParams(params.toString());
      if (path) next.set("file", path);
      else next.delete("file");
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [params, pathname, router],
  );

  return [file, open] as const;
};

const Notebooks = () => {
  const { data, isLoading, dataUpdatedAt } = useCurrentSession();
  const session = data?.session ?? null;
  const start = useRequestSession();
  const [file, openFile] = useOpenFile();
  const [historyOpen, setHistoryOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const running = session?.status === "running";
  const t = useTranslations("notebooks");
  const tn = useTranslations("notebook");
  // Lives here, not in the button, so a failure shows on the page.
  const creator = useNewNotebook(session?.id ?? "", openFile);

  return (
    <PageLayout
      title={t("title")}
      subtitle={t("subtitle")}
      actions={[
        ...(session && running
          ? [
              <NewNotebookButton key="new" creator={creator} />,
              <AddDatasetButton key="datasets" sessionId={session.id} />,
              <DatasetHelpSheet key="dataset-help">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t("datasets.help.open")}
                  title={t("datasets.help.open")}
                >
                  <Info />
                </Button>
              </DatasetHelpSheet>,
              <Button key="history" variant="outline" onClick={() => setHistoryOpen(true)}>
                <History className="size-3.5" />
                {t("history")}
              </Button>,
            ]
          : []),
        session && isLive(session) ? (
          <StopButton key="stop" sessionId={session.id} />
        ) : (
          <Button key="start" disabled={start.isPending} onClick={() => start.mutate()}>
            <NotebookPen className="size-3.5" />
            {start.isPending ? t("starting") : t("start")}
          </Button>
        ),
      ]}
    >
      {isLoading ? (
        <Skeleton skeleton="page" />
      ) : session ? (
        <>
          <SessionCard session={session} fetchedAt={dataUpdatedAt} busy={busy} />
          {running && creator.error && (
            <p role="alert" className="text-destructive mt-3 text-sm">
              {tn("createFailed", { error: creator.error })}
            </p>
          )}
          {running && (
            <NotebookWorkspace
              sessionId={session.id}
              path={file}
              onOpen={openFile}
              historyOpen={historyOpen}
              onHistoryOpenChange={setHistoryOpen}
              onBusyChange={setBusy}
            />
          )}
        </>
      ) : (
        <div className="border-border bg-card rounded-xs border px-6 py-12 text-center">
          <NotebookPen className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />
          <p className="font-display text-foreground mt-3 text-lg">{t("empty")}</p>
          <p className="text-muted-foreground mx-auto mt-1 max-w-prose text-sm">{t("emptyHint")}</p>
        </div>
      )}
    </PageLayout>
  );
};

const NewNotebookButton = ({ creator }: { creator: ReturnType<typeof useNewNotebook> }) => {
  const { create, creating } = creator;
  const t = useTranslations("notebooks");
  return (
    <Button variant="outline" disabled={creating} onClick={() => void create()}>
      {creating ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
      {t("new")}
    </Button>
  );
};

/** Stopping loses everything in the kernel's memory, so it is held to confirm. */
const StopButton = ({ sessionId }: { sessionId: string }) => {
  const stop = useStopSession(sessionId);
  const t = useTranslations("notebooks");
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      <Button variant="outline" disabled={stop.isPending} onClick={() => setConfirming(true)}>
        <Square className="size-3.5" />
        {stop.isPending ? t("stopping") : t("stop")}
      </Button>
      <ConfirmDestructive
        open={confirming}
        onOpenChange={setConfirming}
        title={t("stopTitle")}
        description={t("stopBody")}
        confirmLabel={t("holdToStop")}
        pending={stop.isPending}
        onConfirm={() => stop.mutate(undefined, { onSuccess: () => setConfirming(false) })}
      />
    </>
  );
};

const STATUS_VARIANT: Record<NotebookSession["status"], "success" | "outline" | "destructive"> = {
  pending: "outline",
  starting: "outline",
  running: "success",
  stopping: "outline",
  stopped: "outline",
  failed: "destructive",
};

interface SessionCardProps {
  session: NotebookSession;
  /** When `session` was fetched, on this browser's clock. */
  fetchedAt: number;
  /** Whether the kernel is running code. */
  busy: boolean;
}

const SessionCard = ({ session, fetchedAt, busy }: SessionCardProps) => {
  const t = useTranslations("notebooks.status");
  const live = isLive(session);
  const waiting = session.status === "pending";
  const keepOpen = useKeepAlive(session, busy);
  const closesAt =
    session.status === "running" && typeof session.idleSecondsLeft === "number"
      ? fetchedAt + session.idleSecondsLeft * 1000
      : null;

  // One line: status, what it means, time left — the image off to the right.
  return (
    <>
      <IdleWarning closesAt={closesAt} onKeepOpen={() => keepOpen()} />
      <div className="border-border bg-card flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-xs border px-4 py-2.5">
        {session.status === "pending" || session.status === "starting" ? (
          <Loader2 className="text-muted-foreground size-4 animate-spin" />
        ) : session.status === "failed" ? (
          <AlertTriangle className="text-destructive size-4" />
        ) : (
          <NotebookPen className="text-muted-foreground size-4" />
        )}
        <Badge variant={STATUS_VARIANT[session.status]}>{t(`${session.status}.label`)}</Badge>
        <span className="text-muted-foreground text-sm">
          {waiting && session.queuePosition
            ? t("queued", { position: session.queuePosition })
            : t(`${session.status}.note`)}
          {live && !waiting && (
            <>
              {" "}
              (<Countdown expiresAt={session.expiresAt} />)
            </>
          )}
          {session.stoppedReason && (
            <>
              {" "}
              {t.rich("reason", {
                reason: session.stoppedReason,
                b: (chunks) => <span className="text-foreground">{chunks}</span>,
              })}
            </>
          )}
        </span>
        <code className="text-muted-foreground ms-auto font-mono text-xs">{session.image}</code>
      </div>
    </>
  );
};

/** Asks before an unused notebook is closed. Any movement on the page answers it. */
const IdleWarning = ({
  closesAt,
  onKeepOpen,
}: {
  closesAt: number | null;
  onKeepOpen: () => void;
}) => {
  const t = useTranslations("notebooks");
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (closesAt === null) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 10_000);
    return () => window.clearInterval(id);
  }, [closesAt]);

  const minutes = idleMinutesLeft(closesAt, now);
  if (minutes === null) return null;

  return (
    <div
      role="alert"
      className="border-border bg-card mb-3 flex flex-wrap items-center gap-3 rounded-xs border px-4 py-3"
    >
      <AlertTriangle className="text-destructive size-4 shrink-0" />
      <p className="text-foreground min-w-0 flex-1 text-sm">{t("idleWarning", { minutes })}</p>
      <Button variant="outline" onClick={onKeepOpen}>
        {t("keepOpen")}
      </Button>
    </div>
  );
};

/**
 * Time left on the absolute lifetime cap.
 *
 * Shown because the cap is real and silent: a session ends at two hours whether
 * or not the kernel is busy, and finding that out by losing your place is the
 * version of this feature people complain about.
 */
const Countdown = ({ expiresAt }: { expiresAt: string }) => {
  const expiry = useMemo(() => new Date(expiresAt).getTime(), [expiresAt]);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const t = useTranslations("notebooks");
  const remaining = Math.max(0, expiry - now);
  const hours = Math.floor(remaining / 3_600_000);
  const minutes = Math.floor((remaining % 3_600_000) / 60_000);

  return remaining === 0 ? (
    <>{t("expired")}</>
  ) : hours > 0 ? (
    <>{t("leftHours", { hours, minutes })}</>
  ) : (
    <>{t("leftMinutes", { minutes })}</>
  );
};
