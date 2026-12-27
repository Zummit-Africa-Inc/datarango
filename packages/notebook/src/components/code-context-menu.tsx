"use client";

import { useTranslations } from "next-intl";
import { useRef, useState, type ReactNode, type RefObject } from "react";

import { selectAll } from "@codemirror/commands";
import type { EditorView } from "@codemirror/view";
import { ClipboardPaste, Copy, Play, Scissors, TextSelect } from "lucide-react";

import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuTrigger,
  toast,
} from "@datarango/ui";

const ENTER = "Enter";

const selectedText = (view: EditorView): string =>
  view.state.selection.ranges
    .filter((range) => !range.empty)
    .map((range) => view.state.sliceDoc(range.from, range.to))
    .join(view.state.lineBreak);

/**
 * The right-click menu of a notebook cell, in place of the browser's. Phones
 * and tablets keep their own: a long press there is how text gets selected.
 */
export const CodeContextMenu = ({
  view,
  canRun,
  onRun,
  children,
}: {
  view: RefObject<EditorView | null>;
  canRun: boolean;
  onRun: () => void;
  children: ReactNode;
}) => {
  const t = useTranslations("notebook");
  const [hasSelection, setHasSelection] = useState(false);
  const [touch, setTouch] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches,
  );
  // Clicking elsewhere closes the menu; the focus then belongs to what was clicked.
  const leftByClick = useRef(false);

  const mod = (key: string) =>
    /mac/i.test(navigator.platform) ? `⌘${key}` : `${t("menu.ctrl")}+${key}`;

  const blocked = (key: string) => toast.error(t("menu.blocked", { shortcut: mod(key) }));

  const copy = async (cut: boolean) => {
    const editor = view.current;
    if (!editor) return;
    // Remembered now, so a cut removes what was copied even if the cell changes meanwhile.
    const { state } = editor;
    try {
      await navigator.clipboard.writeText(selectedText(editor));
    } catch {
      blocked(cut ? "X" : "C");
      return;
    }
    if (cut && editor.state === state) {
      editor.dispatch(state.replaceSelection(""), {
        userEvent: "delete.cut",
        scrollIntoView: true,
      });
    }
  };

  const paste = async () => {
    const editor = view.current;
    if (!editor) return;
    let text: string;
    try {
      text = await navigator.clipboard.readText();
    } catch {
      blocked("V");
      return;
    }
    if (!text || view.current !== editor) return;
    editor.dispatch(editor.state.replaceSelection(text), {
      userEvent: "input.paste",
      scrollIntoView: true,
    });
  };

  return (
    // Not modal, so a second right-click moves the menu instead of opening the browser's.
    <ContextMenu
      modal={false}
      onOpenChange={(open) => {
        if (!open) return;
        setHasSelection(!!view.current && selectedText(view.current) !== "");
      }}
    >
      <ContextMenuTrigger asChild disabled={touch}>
        <div onPointerEnter={(event) => setTouch(event.pointerType === "touch")}>{children}</div>
      </ContextMenuTrigger>
      <ContextMenuContent
        onInteractOutside={() => {
          leftByClick.current = true;
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          // Runs a moment after closing, when a second right-click may already have
          // opened the menu again: taking the focus then would close it.
          if (!leftByClick.current) view.current?.focus();
          leftByClick.current = false;
        }}
      >
        <ContextMenuItem disabled={!canRun} onSelect={onRun}>
          <Play /> {t("runCell")}
          <ContextMenuShortcut>{mod(ENTER)}</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem disabled={!hasSelection} onSelect={() => void copy(true)}>
          <Scissors /> {t("menu.cut")}
          <ContextMenuShortcut>{mod("X")}</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem disabled={!hasSelection} onSelect={() => void copy(false)}>
          <Copy /> {t("menu.copy")}
          <ContextMenuShortcut>{mod("C")}</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem onSelect={() => void paste()}>
          <ClipboardPaste /> {t("menu.paste")}
          <ContextMenuShortcut>{mod("V")}</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem onSelect={() => view.current && selectAll(view.current)}>
          <TextSelect /> {t("menu.selectAll")}
          <ContextMenuShortcut>{mod("A")}</ContextMenuShortcut>
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
};
