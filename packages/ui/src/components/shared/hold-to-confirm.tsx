"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";

import { cn } from "../../lib";

/**
 * A destructive button that only fires once it has been held down: press and
 * hold with the pointer, or hold Space or Enter, until the fill reaches the
 * end. Letting go early cancels, so a stray click never deletes anything.
 * Hidden instructions tell screen-reader users how to use it.
 */
export const HoldToConfirmButton = ({
  children,
  onConfirm,
  duration = 1200,
  disabled = false,
  pending = false,
  size = "default",
  className,
}: {
  /** What it does, shown while idle, e.g. "Hold to delete". */
  children: ReactNode;
  onConfirm: () => void;
  /** How long to hold, in milliseconds. */
  duration?: number;
  disabled?: boolean;
  /** The action is running: shows as busy and can't be held again. */
  pending?: boolean;
  size?: "sm" | "default";
  className?: string;
}) => {
  const t = useTranslations("confirmDestructive");
  const hintId = useId();
  const [progress, setProgress] = useState(0);
  const frame = useRef<number | null>(null);
  const started = useRef<number | null>(null);
  const fired = useRef(false);
  const inactive = disabled || pending;
  const label = pending ? t("working") : progress > 0 && progress < 1 ? t("keepHolding") : children;

  const stop = useCallback(() => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
    started.current = null;
    if (!fired.current) setProgress(0);
  }, []);

  const tick = useCallback(
    (now: number) => {
      if (started.current === null) started.current = now;
      const p = Math.min(1, (now - started.current) / duration);
      setProgress(p);
      if (p >= 1) {
        fired.current = true;
        frame.current = null;
        started.current = null;
        onConfirm();
        return;
      }
      frame.current = requestAnimationFrame(tick);
    },
    [duration, onConfirm],
  );

  const start = () => {
    if (inactive || frame.current !== null) return;
    fired.current = false;
    frame.current = requestAnimationFrame(tick);
  };

  useEffect(() => stop, [stop]);
  // Ready to be held again once the action has finished.
  useEffect(() => {
    if (!pending) {
      fired.current = false;
      setProgress(0);
    }
  }, [pending]);

  return (
    <>
      <button
        type="button"
        disabled={inactive}
        aria-describedby={hintId}
        aria-busy={pending || undefined}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          start();
        }}
        onPointerUp={stop}
        onPointerCancel={stop}
        onLostPointerCapture={stop}
        onKeyDown={(e) => {
          if ((e.key === " " || e.key === "Enter") && !e.repeat) {
            e.preventDefault();
            start();
          }
        }}
        onKeyUp={(e) => {
          if (e.key === " " || e.key === "Enter") stop();
        }}
        onBlur={stop}
        onContextMenu={(e) => e.preventDefault()}
        className={cn(
          "border-danger text-danger focus-visible:ring-ring focus-visible:ring-offset-background relative inline-flex shrink-0 touch-none items-center justify-center overflow-hidden rounded-md border bg-transparent font-medium whitespace-nowrap select-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50",
          size === "sm" ? "h-8 px-3 text-[0.8125rem]" : "h-10 px-4 text-sm",
          className,
        )}
      >
        <span className="relative">{label}</span>
        {/* The fill: the same label in white on the solid danger color, revealed left to right. */}
        <span
          aria-hidden="true"
          className="bg-danger-solid absolute inset-0 flex items-center justify-center px-[inherit] text-white"
          style={{ clipPath: `inset(0 ${100 - progress * 100}% 0 0)` }}
        >
          {label}
        </span>
      </button>
      <span id={hintId} className="sr-only">
        {t("holdHint")}
      </span>
    </>
  );
};
