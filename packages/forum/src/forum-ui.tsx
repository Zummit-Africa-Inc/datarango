"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useMemo, useRef, useState, type ReactNode } from "react";

import {
  Badge,
  Button,
  ConfirmDestructive,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Label,
  Textarea,
  cn,
} from "@datarango/ui";

import { useParticipants } from "./hooks";
import { REASON_MAX, REASON_MIN, type ModerationView, type PersonRef } from "./types";

/** "3 hours ago", in the reader's language. */
export const useAgo = () => {
  const format = useFormatter();
  return (iso: string) => format.relativeTime(new Date(iso));
};

const MENTION = /@\[([^\]\n]{1,80})\]\(([0-9a-f-]{36})\)/gi;

/**
 * A post body: plain text with `@[Name](id)` mentions drawn as names. Never
 * HTML: bodies are user text, rendered as text nodes, so nothing in them runs.
 */
export const Body = ({ text, className }: { text: string; className?: string }) => {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(MENTION)) {
    const at = match.index ?? 0;
    if (at > last) parts.push(text.slice(last, at));
    parts.push(
      <span key={`${at}-${match[2]}`} className="text-primary font-medium">
        @{match[1]}
      </span>,
    );
    last = at + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return (
    <div className={cn("text-foreground text-sm leading-relaxed whitespace-pre-wrap", className)}>
      {parts}
    </div>
  );
};

export const Author = ({ person }: { person: PersonRef }) => {
  const t = useTranslations("forum");
  return (
    <span className="text-foreground inline-flex items-center gap-1.5 font-medium">
      {person.name}
      {person.isCourseAuthor && (
        <Badge tone="primary" size="sm">
          {t("instructor")}
        </Badge>
      )}
    </span>
  );
};

const ROLES = ["creator", "organization", "staff"] as const;
const STATES = ["hidden", "removed", "deleted", "visible"] as const;
const isOneOf = <T extends string>(list: readonly T[], value: string): value is T =>
  (list as readonly string[]).includes(value);

/** Why something looks the way it does, for the people allowed to know. */
export const ModerationNote = ({ moderation }: { moderation: ModerationView }) => {
  const t = useTranslations("forum");
  const ago = useAgo();
  const by = moderation.by;
  return (
    <div
      className={cn(
        "rounded-md border px-3 py-2 text-xs",
        moderation.visibility === "visible"
          ? "border-border bg-muted/50 text-foreground-muted"
          : "border-warning/40 bg-warning-soft text-warning",
      )}
    >
      <span className="font-medium">
        {isOneOf(STATES, moderation.visibility)
          ? t(`moderationState.${moderation.visibility}`)
          : moderation.visibility}
      </span>
      {by && <> {t("moderatedBy", { who: isOneOf(ROLES, by) ? t(`moderatorRole.${by}`) : by })}</>}
      {moderation.at && <> · {ago(moderation.at)}</>}
      {moderation.staffLocked && <> · {t("lockedByStaff")}</>}
      {moderation.reason && (
        <p className="mt-1">{t("reasonLine", { reason: moderation.reason })}</p>
      )}
    </div>
  );
};

/**
 * A text box that offers people to mention after "@". The pick is written
 * as `@[Name](id)`, the markup the server reads; only people already in the
 * conversation (and the instructor) are offered, and the server checks again.
 */
export const Composer = ({
  courseId,
  value,
  onChange,
  placeholder,
  rows = 4,
  id,
}: {
  courseId: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
  id?: string;
}) => {
  const t = useTranslations("forum");
  const ref = useRef<HTMLTextAreaElement>(null);
  const [query, setQuery] = useState<{ start: number; text: string } | null>(null);
  const { data: people } = useParticipants(courseId, query !== null);

  const matches = useMemo(() => {
    if (!query || !people) return [];
    const q = query.text.toLowerCase();
    return people.filter((p) => p.name.toLowerCase().includes(q)).slice(0, 6);
  }, [people, query]);

  const track = (text: string, caret: number) => {
    const before = text.slice(0, caret);
    const at = before.lastIndexOf("@");
    if (at < 0 || (at > 0 && !/\s/.test(before[at - 1]!))) return setQuery(null);
    const word = before.slice(at + 1);
    setQuery(/^[^\s@[\]()]{0,30}$/.test(word) ? { start: at, text: word } : null);
  };

  const pick = (person: PersonRef) => {
    if (!query) return;
    const caret = query.start + 1 + query.text.length;
    const insert = `@[${person.name}](${person.id}) `;
    const next = value.slice(0, query.start) + insert + value.slice(caret);
    onChange(next);
    setQuery(null);
    requestAnimationFrame(() => {
      const el = ref.current;
      if (!el) return;
      el.focus();
      const pos = query.start + insert.length;
      el.setSelectionRange(pos, pos);
    });
  };

  return (
    <div className="relative">
      <Textarea
        ref={ref}
        id={id}
        rows={rows}
        value={value}
        placeholder={placeholder}
        maxLength={10000}
        onChange={(e) => {
          onChange(e.target.value);
          track(e.target.value, e.target.selectionStart);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") setQuery(null);
          if (e.key === "Enter" && matches.length > 0 && query) {
            e.preventDefault();
            pick(matches[0]!);
          }
        }}
        onBlur={() => setTimeout(() => setQuery(null), 150)}
      />
      {query && matches.length > 0 && (
        <ul
          role="listbox"
          aria-label={t("mention")}
          className="border-border bg-popover absolute z-20 mt-1 w-64 overflow-hidden rounded-md border shadow-md"
        >
          {matches.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                role="option"
                aria-selected={false}
                className="hover:bg-muted flex w-full items-center justify-between px-3 py-2 text-start text-sm"
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(p);
                }}
              >
                {p.name}
                {p.isCourseAuthor && (
                  <span className="text-foreground-subtle text-xs">{t("instructor")}</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="text-foreground-subtle mt-1 text-xs">{t("mentionHint")}</p>
    </div>
  );
};

/** A written reason, required for anything that takes something away from someone. */
export const ReasonField = ({
  value,
  onChange,
  required,
  id = "moderation-reason",
}: {
  value: string;
  onChange: (value: string) => void;
  required: boolean;
  id?: string;
}) => {
  const t = useTranslations("forum");
  const length = value.trim().length;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{required ? t("reason") : t("reasonOptional")}</Label>
      <Textarea
        id={id}
        rows={3}
        maxLength={REASON_MAX}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={t("reasonPlaceholder")}
      />
      <p className="text-foreground-subtle text-xs">
        {required && length < REASON_MIN
          ? t("reasonMin", { min: REASON_MIN })
          : `${length}/${REASON_MAX}`}
      </p>
    </div>
  );
};

export const reasonOk = (reason: string, required: boolean) => {
  const length = reason.trim().length;
  return required ? length >= REASON_MIN && length <= REASON_MAX : length <= REASON_MAX;
};

/**
 * Confirm a moderation step, with a reason box when one is required. A
 * destructive step (hide, remove, lock, suspend, ban, delete) is confirmed by
 * holding the button, like every destructive action on the platform.
 */
export const ReasonDialog = ({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  holdLabel,
  reasonRequired,
  destructive,
  pending,
  onConfirm,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  /** The hold button's text when `destructive`, e.g. "Hold to ban". */
  holdLabel?: string;
  reasonRequired: boolean;
  destructive?: boolean;
  pending?: boolean;
  onConfirm: (reason: string) => void;
  children?: ReactNode;
}) => {
  const t = useTranslations("forum");
  const [reason, setReason] = useState("");
  const setOpen = (next: boolean) => {
    if (!next) setReason("");
    onOpenChange(next);
  };

  if (destructive) {
    return (
      <ConfirmDestructive
        open={open}
        onOpenChange={setOpen}
        title={title}
        description={description}
        confirmLabel={holdLabel ?? confirmLabel}
        confirmDisabled={!reasonOk(reason, reasonRequired)}
        pending={pending}
        onConfirm={() => onConfirm(reason.trim())}
      >
        {children}
        <ReasonField value={reason} onChange={setReason} required={reasonRequired} />
      </ConfirmDestructive>
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setReason("");
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {children}
          <ReasonField value={reason} onChange={setReason} required={reasonRequired} />
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">{t("cancel")}</Button>
          </DialogClose>
          <Button
            disabled={pending || !reasonOk(reason, reasonRequired)}
            onClick={() => onConfirm(reason.trim())}
          >
            {pending ? t("working") : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
