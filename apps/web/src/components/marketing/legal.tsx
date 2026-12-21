import { useFormatter, useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import type { ReactNode } from "react";

import { BUSINESS } from "@/content/legal/business";
import type { LegalBlock, LegalDoc } from "@/content/legal/types";

const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;
const linkClass = "text-foreground underline underline-offset-4 hover:no-underline";

/** Text with `[label](href)` links turned into real links; nothing else is parsed. */
const Inline = ({ text }: { text: string }) => {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(LINK)) {
    const [whole, label, href] = match;
    const at = match.index ?? 0;
    if (at > last) parts.push(text.slice(last, at));
    parts.push(
      href!.startsWith("/") ? (
        <Link className={linkClass} href={href!} key={at}>
          {label}
        </Link>
      ) : (
        <a className={linkClass} href={href} key={at}>
          {label}
        </a>
      ),
    );
    last = at + whole.length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
};

/** The company details that are filled in; see `content/legal/business.ts`. */
const BusinessDetails = () => {
  const t = useTranslations("legal.business");
  const rows = [
    { label: t("name"), value: BUSINESS.legalName || BUSINESS.tradingName },
    { label: t("registration"), value: BUSINESS.registrationNumber },
    { label: t("address"), value: BUSINESS.address },
    { label: t("country"), value: BUSINESS.country },
    { label: t("email"), value: BUSINESS.emails.legal, href: `mailto:${BUSINESS.emails.legal}` },
  ].filter((row) => row.value);
  return (
    <dl className="border-border grid gap-x-6 gap-y-2 rounded-lg border p-4 text-sm sm:grid-cols-[auto_1fr]">
      {rows.map((row) => (
        <div className="contents" key={row.label}>
          <dt className="text-foreground font-medium">{row.label}</dt>
          <dd>
            {row.href ? (
              <a className={linkClass} href={row.href}>
                {row.value}
              </a>
            ) : (
              row.value
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
};

const Block = ({ block }: { block: LegalBlock }) => {
  if (typeof block === "string") {
    return (
      <p>
        <Inline text={block} />
      </p>
    );
  }
  if ("list" in block) {
    return (
      <ul className="list-disc space-y-2 ps-5">
        {block.list.map((item, index) => (
          <li key={index}>
            <Inline text={item} />
          </li>
        ))}
      </ul>
    );
  }
  if ("table" in block) {
    return (
      <div className="border-border overflow-x-auto rounded-lg border">
        <table className="w-full text-start text-sm">
          <thead className="bg-muted/50">
            <tr>
              {block.table.head.map((cell) => (
                <th
                  className="text-foreground px-3 py-2 text-start font-medium"
                  key={cell}
                  scope="col"
                >
                  {cell}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {block.table.rows.map((row, index) => (
              <tr className="border-border border-t align-top" key={index}>
                {row.map((cell, cellIndex) => (
                  <td className="px-3 py-2" key={cellIndex}>
                    <Inline text={cell} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  return <BusinessDetails />;
};

interface Props {
  title: string;
  doc: LegalDoc;
}

/**
 * Shared renderer for legal documents (privacy, terms, cookies, refunds,
 * accessibility). The documents are in English, which governs; other
 * languages get a translated note saying so above the text.
 */
export const LegalDocument = ({ title, doc }: Props) => {
  const t = useTranslations("legal");
  const format = useFormatter();
  const locale = useLocale();
  return (
    <main className="container mx-auto max-w-3xl px-4 py-20 lg:py-28">
      <p className="text-primary text-xs font-semibold tracking-widest uppercase">{t("eyebrow")}</p>
      <h1 className="font-display mt-4 text-4xl font-semibold tracking-tight lg:text-6xl">
        {title}
      </h1>
      <p className="text-foreground-muted mt-3 text-sm">
        {t("updated", { date: format.dateTime(new Date(doc.updated), { dateStyle: "long" }) })}
      </p>
      {locale !== "en" && (
        <p className="border-border bg-muted/40 mt-6 rounded-lg border p-4 text-sm" lang={locale}>
          {t("englishOnly")}
        </p>
      )}
      <div lang="en">
        <p className="text-foreground-muted mt-8 leading-relaxed">
          <Inline text={doc.intro} />
        </p>
        <nav aria-labelledby="legal-contents" className="mt-10">
          <h2 className="font-display text-lg font-semibold" id="legal-contents" lang={locale}>
            {t("contents")}
          </h2>
          <ol className="text-foreground-muted mt-3 list-decimal space-y-1 ps-5 text-sm">
            {doc.sections.map((section) => (
              <li key={section.id}>
                <a
                  className="hover:text-foreground underline-offset-4 hover:underline"
                  href={`#${section.id}`}
                >
                  {section.heading}
                </a>
              </li>
            ))}
          </ol>
        </nav>
        <div className="mt-12 space-y-10">
          {doc.sections.map((section, index) => (
            <section
              aria-labelledby={`${section.id}-heading`}
              className="scroll-mt-24"
              id={section.id}
              key={section.id}
            >
              <h2 className="font-display text-xl font-semibold" id={`${section.id}-heading`}>
                {format.number(index + 1)}. {section.heading}
              </h2>
              <div className="text-foreground-muted mt-3 space-y-3 leading-relaxed">
                {section.blocks.map((block, blockIndex) => (
                  <Block block={block} key={blockIndex} />
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
};
