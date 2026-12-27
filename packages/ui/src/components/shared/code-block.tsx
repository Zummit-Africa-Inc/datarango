"use client";

import { Check, Copy } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";

import { highlight, type CodePart } from "../../lib/highlight";

const Parts = ({ parts }: { parts: CodePart[] }) =>
  parts.map((part, index) =>
    typeof part === "string" ? (
      part
    ) : (
      <span className={part.className} key={index}>
        <Parts parts={part.parts} />
      </span>
    ),
  );

/** A block of code with its language, colours and a copy button. */
export const CodeBlock = ({ code, language = "" }: { code: string; language?: string }) => {
  const t = useTranslations("chatbot");
  const parts = useMemo(() => highlight(code, language), [code, language]);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(timer);
  }, [copied]);

  return (
    // Code reads left to right in every language.
    <div
      className="bg-band text-on-band my-3 overflow-hidden rounded-sm first:mt-0 last:mb-0"
      dir="ltr"
    >
      <div className="bg-band-elevated text-on-band-muted flex h-7 items-center justify-between ps-3 pe-1 text-[0.6875rem]">
        <span className="font-mono">{language}</span>
        <button
          aria-label={t(copied ? "copied" : "copy")}
          className="hover:text-on-band focus-visible:ring-ring grid size-6 place-items-center rounded-xs transition-colors outline-none focus-visible:ring-2"
          onClick={() => {
            navigator.clipboard.writeText(code).then(
              () => setCopied(true),
              () => undefined,
            );
          }}
          type="button"
        >
          {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
        </button>
      </div>
      <pre className="overflow-x-auto px-3 py-2.5 text-xs leading-relaxed">
        <code className="code-tokens font-mono">
          <Parts parts={parts} />
        </code>
      </pre>
    </div>
  );
};
