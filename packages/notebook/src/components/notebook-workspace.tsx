"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { Check, FileText, Loader2, Pencil, RefreshCw, Trash2, X } from "lucide-react";

import {
  Button,
  Input,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  cn,
} from "@datarango/ui";

import { createNotebook, deleteFile, listFiles, renameFile } from "../contents";
import { type ContentsEntry } from "../types";
import { useKernel } from "../use-kernel";
import { KernelBadge, NotebookEditor, type NotebookEditorHandle } from "./notebook-editor";

/**
 * Creates `Untitled.ipynb` (or the next free name) and opens it. A hook so the
 * page can put "New notebook" in its own header, next to the session controls.
 * `error` is the last failure, so the page can show it instead of nothing.
 */
export const useNewNotebook = (sessionId: string, onOpen: (path: string) => void) => {
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const create = useCallback(async () => {
    setCreating(true);
    setError(null);
    try {
      const entry = await createNotebook(sessionId);
      onOpen(entry.path);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setCreating(false);
    }
  }, [sessionId, onOpen]);
  return { create, creating, error, clearError: () => setError(null) };
};

export interface NotebookWorkspaceProps {
  sessionId: string;
  /** The open notebook's path, or null for none. Owned by the page (it lives in the URL). */
  path: string | null;
  onOpen: (path: string | null) => void;
  /** Whether the notebook history panel is open. Owned by the page, whose header has the button. */
  historyOpen: boolean;
  onHistoryOpenChange: (open: boolean) => void;
}

/**
 * The open notebook at full width, with the learner's notebooks in a side
 * panel. One kernel is shared by all of them — the session has exactly one,
 * so switching notebooks keeps the variables, as a single Jupyter kernel would.
 */
export const NotebookWorkspace = ({
  sessionId,
  path,
  onOpen,
  historyOpen,
  onHistoryOpenChange,
}: NotebookWorkspaceProps) => {
  const t = useTranslations("notebook");
  const { kernel, status, error } = useKernel(sessionId);
  const editor = useRef<NotebookEditorHandle | null>(null);

  return (
    <section className="min-w-0">
      {error && (
        <p className="text-destructive mb-3 text-sm">{t("kernelConnectFailed", { error })}</p>
      )}
      {path ? (
        <NotebookEditor
          key={path}
          sessionId={sessionId}
          path={path}
          kernel={kernel}
          kernelStatus={status}
          handleRef={editor}
        />
      ) : (
        <div className="border-hairline bg-card rounded-xs border px-6 py-12 text-center">
          <FileText className="text-muted-foreground mx-auto size-7" strokeWidth={1.5} />
          <p className="text-ink mt-3 font-medium">{t("noneOpen")}</p>
          <p className="text-muted-foreground mt-1 text-sm">{t("noneOpenHint")}</p>
          <div className="mt-3 flex justify-center">
            <KernelBadge status={status} />
          </div>
        </div>
      )}

      <NotebookHistory
        sessionId={sessionId}
        open={historyOpen}
        onOpenChange={onHistoryOpenChange}
        activePath={path}
        editor={editor}
        onOpen={(next) => {
          onOpen(next);
          if (next) onHistoryOpenChange(false);
        }}
      />
    </section>
  );
};

interface NotebookHistoryProps {
  sessionId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activePath: string | null;
  editor: RefObject<NotebookEditorHandle | null>;
  onOpen: (path: string | null) => void;
}

/** The learner's notebooks, newest first, in a side panel. */
const NotebookHistory = ({
  sessionId,
  open,
  onOpenChange,
  activePath,
  editor,
  onOpen,
}: NotebookHistoryProps) => {
  const t = useTranslations("notebook");
  const [files, setFiles] = useState<ContentsEntry[] | null>(null);
  const [listError, setListError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const entries = await listFiles(sessionId);
      setFiles(
        entries
          .filter((e) => e.type === "notebook")
          .sort((a, b) => b.last_modified.localeCompare(a.last_modified)),
      );
      setListError(null);
    } catch (err) {
      setListError(err instanceof Error ? err.message : t("listFailed"));
    }
  }, [sessionId, t]);

  // Renaming or deleting the open file: its pending edits are saved first and
  // the editor stops writing, or its next save would recreate the old name.
  const moveOpenFile = async (isOpen: boolean, action: () => Promise<unknown>) => {
    const handle = isOpen ? editor.current : null;
    await handle?.settle();
    try {
      await action();
    } catch (err) {
      handle?.resume();
      throw err;
    }
  };

  // Listed on open rather than kept live: saves happen every few seconds and
  // nobody is looking at the list while they do.
  useEffect(() => {
    if (open) void refresh();
  }, [open, refresh]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-80 gap-0 p-0 sm:max-w-80">
        <SheetHeader className="border-hairline border-b">
          <div className="flex items-center justify-between pr-8">
            <SheetTitle>{t("history")}</SheetTitle>
            <Button
              size="icon-xs"
              variant="ghost"
              aria-label={t("refresh")}
              title={t("refresh")}
              onClick={() => void refresh()}
            >
              <RefreshCw />
            </Button>
          </div>
          <SheetDescription>{t("historyDescription")}</SheetDescription>
        </SheetHeader>

        <div className="overflow-y-auto">
          {listError ? (
            <p className="text-destructive px-4 py-3 text-xs">{listError}</p>
          ) : !files ? (
            <p className="text-muted-foreground flex items-center gap-2 px-4 py-3 text-xs">
              <Loader2 className="size-3 animate-spin" /> {t("loading")}
            </p>
          ) : files.length === 0 ? (
            <p className="text-muted-foreground px-4 py-6 text-center text-sm">{t("noneYet")}</p>
          ) : (
            <ul className="py-1">
              {files.map((file) => (
                <FileRow
                  key={file.path}
                  file={file}
                  active={file.path === activePath}
                  onOpen={() => onOpen(file.path)}
                  onRename={async (to) => {
                    // Keep the folder the file is in: `to` is a bare name.
                    const dir = file.path.includes("/")
                      ? file.path.slice(0, file.path.lastIndexOf("/") + 1)
                      : "";
                    const target = dir + to;
                    await moveOpenFile(file.path === activePath, () =>
                      renameFile(sessionId, file.path, target),
                    );
                    if (file.path === activePath) onOpen(target);
                    await refresh();
                  }}
                  onDelete={async () => {
                    await moveOpenFile(file.path === activePath, () =>
                      deleteFile(sessionId, file.path),
                    );
                    if (file.path === activePath) onOpen(null);
                    await refresh();
                  }}
                />
              ))}
            </ul>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
};

const FileRow = ({
  file,
  active,
  onOpen,
  onRename,
  onDelete,
}: {
  file: ContentsEntry;
  active: boolean;
  onOpen: () => void;
  onRename: (to: string) => Promise<void>;
  onDelete: () => Promise<void>;
}) => {
  const t = useTranslations("notebook");
  const format = useFormatter();
  const [mode, setMode] = useState<"view" | "rename" | "confirm-delete">("view");
  const [name, setName] = useState(file.name.replace(/\.ipynb$/, ""));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const act = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      setMode("view");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("failed"));
    } finally {
      setBusy(false);
    }
  };

  if (mode === "rename") {
    const submit = () => {
      const trimmed = name.trim().replace(/[\\/]/g, "-");
      if (!trimmed || `${trimmed}.ipynb` === file.name) return setMode("view");
      void act(() => onRename(`${trimmed}.ipynb`));
    };
    return (
      <li className="px-3 py-1.5">
        <form
          className="flex items-center gap-1"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <Input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-7 text-xs"
          />
          <Button
            size="icon-xs"
            variant="ghost"
            type="submit"
            aria-label={t("saveName")}
            disabled={busy}
          >
            <Check />
          </Button>
          <Button
            size="icon-xs"
            variant="ghost"
            type="button"
            aria-label={t("cancel")}
            onClick={() => setMode("view")}
          >
            <X />
          </Button>
        </form>
        {error && <p className="text-destructive mt-1 text-[11px]">{error}</p>}
      </li>
    );
  }

  return (
    <li className={cn("group flex items-center gap-1 px-3 py-0.5", active && "bg-muted")}>
      <button
        type="button"
        onClick={onOpen}
        className="text-ink hover:text-ink/80 flex min-w-0 flex-1 items-start gap-2 py-1.5 text-start"
      >
        <FileText className="text-muted-foreground mt-0.5 size-3.5 shrink-0" />
        <span className="min-w-0">
          <span className="block truncate text-sm">{file.name}</span>
          <span className="text-muted-foreground block text-[11px]">
            {format.dateTime(new Date(file.last_modified), {
              dateStyle: "medium",
              timeStyle: "short",
            })}
          </span>
        </span>
      </button>
      {mode === "confirm-delete" ? (
        <>
          <Button
            size="xs"
            variant="destructive"
            disabled={busy}
            onClick={() => void act(onDelete)}
          >
            {t("delete")}
          </Button>
          <Button
            size="icon-xs"
            variant="ghost"
            aria-label={t("cancel")}
            onClick={() => setMode("view")}
          >
            <X />
          </Button>
        </>
      ) : (
        <div className="hidden gap-0.5 group-hover:flex">
          <Button
            size="icon-xs"
            variant="ghost"
            aria-label={t("rename")}
            title={t("rename")}
            onClick={() => setMode("rename")}
          >
            <Pencil />
          </Button>
          <Button
            size="icon-xs"
            variant="ghost"
            aria-label={t("delete")}
            title={t("delete")}
            onClick={() => setMode("confirm-delete")}
          >
            <Trash2 />
          </Button>
        </div>
      )}
      {error && <p className="text-destructive text-[11px]">{error}</p>}
    </li>
  );
};
