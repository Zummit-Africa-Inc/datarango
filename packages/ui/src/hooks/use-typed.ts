"use client";

import { useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState } from "react";

const SLOWEST = 80;
const CATCH_UP = 1.5;

/** How many characters to show after `ms` more: faster the more is waiting, so typing never lags far behind. */
export const typedLength = (shown: number, total: number, ms: number) =>
  Math.min(total, shown + (Math.max(SLOWEST, (total - shown) * CATCH_UP) * ms) / 1000);

/** The start of a markdown text, without marks on its last line that are still half typed. */
export const typedText = (text: string, length: number) => {
  let end = Math.floor(length);
  if (end >= text.length) return text;
  // Never half of an emoji.
  if (/[\uD800-\uDBFF]/.test(text.charAt(end - 1))) end -= 1;
  const typed = text.slice(0, end);
  const start = typed.lastIndexOf("\n") + 1;
  const before = typed.slice(0, start);
  const inFence = (before.match(/^\s*```/gm)?.length ?? 0) % 2 === 1;
  let line = typed.slice(start);
  if (inFence || /^\s*`{1,3}\w*$/.test(line)) return inFence ? typed : before;
  // A formula or a table only makes sense from a point on, so it waits until then.
  const formulas = [...before.matchAll(/^\s*\$\$\s*$/gm)];
  if (formulas.length % 2 === 1) return before.slice(0, formulas.at(-1)?.index);
  const table = /(?:^|\n)((?:[ \t]*\|[^\n]*(?:\n|$))+)$/.exec(typed)?.[1];
  if (table && table.split("\n").length < 3) return typed.slice(0, -table.length);
  line = line.replace(/\$+$/, "");
  if ((line.match(/\$\$/g)?.length ?? 0) % 2 === 1) line = line.slice(0, line.lastIndexOf("$$"));
  line = line.replace(/[*`]+$/, "");
  // A link shows only its words until its address is complete.
  if ((line.match(/`/g)?.length ?? 0) % 2 === 0)
    line = line.replace(/!?\[([^[\]]*)(?:\](?:\([^)]*)?)?$/, "$1");
  if ((line.match(/`/g)?.length ?? 0) % 2 === 1) line += "`";
  if ((line.match(/\*\*/g)?.length ?? 0) % 2 === 1) line = `${line.trimEnd()}**`;
  return before + line;
};

/**
 * Types out a text that arrives in uneven pieces. Only one seen arriving is
 * typed; one that was already there shows at once, as does any text when
 * `skip` is set or reduced motion is asked for.
 */
export const useTyped = (text: string, arriving: boolean, skip = false) => {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(arriving ? 0 : text.length);
  const position = useRef(shown);
  const instant = skip || !!reduce;
  const typing = !instant && shown < text.length;

  useEffect(() => {
    if (instant) {
      position.current = text.length;
      setShown(text.length);
      return;
    }
    if (position.current >= text.length) return;
    let before = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      position.current = typedLength(position.current, text.length, Math.max(0, now - before));
      before = now;
      setShown(position.current);
      if (position.current < text.length) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [text, instant]);

  return { typed: typing ? typedText(text, shown) : text, typing };
};
