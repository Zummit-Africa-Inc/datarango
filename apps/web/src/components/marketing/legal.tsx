import { useFormatter, useTranslations } from "next-intl";

interface LegalSection {
  heading: string;
  paragraphs: string[];
}

/**
 * A legal document's sections as messages hold them, `{ s1: { heading, p1, p2 } }`,
 * in order: objects rather than arrays, so every language checks against English.
 */
export const legalSections = (raw: unknown): LegalSection[] =>
  Object.values(raw as Record<string, Record<string, string>>).map(({ heading = "", ...rest }) => ({
    heading,
    paragraphs: Object.values(rest),
  }));

interface Props {
  title: string;
  updated: Date;
  intro: string;
  sections: LegalSection[];
}

/** Shared renderer for legal documents (privacy policy, terms of use). */
export const LegalDocument = ({ title, updated, intro, sections }: Props) => {
  const t = useTranslations("legal");
  const format = useFormatter();
  return (
    <main className="container mx-auto max-w-3xl px-4 py-20 lg:py-28">
      <p className="text-primary text-xs font-semibold tracking-widest uppercase">{t("eyebrow")}</p>
      <h1 className="font-display mt-4 text-4xl font-semibold tracking-tight lg:text-6xl">
        {title}
      </h1>
      <p className="text-foreground-muted mt-3 text-sm">
        {t("updated", { date: format.dateTime(updated, { dateStyle: "long" }) })}
      </p>
      <p className="text-foreground-muted mt-8 leading-relaxed">{intro}</p>
      <div className="mt-12 space-y-10">
        {sections.map((section, index) => (
          <section key={section.heading}>
            <h2 className="font-display text-xl font-semibold">
              {format.number(index + 1)}. {section.heading}
            </h2>
            <div className="text-foreground-muted mt-3 space-y-3 leading-relaxed">
              {section.paragraphs.map((paragraph, pIndex) => (
                <p key={pIndex}>{paragraph}</p>
              ))}
            </div>
          </section>
        ))}
      </div>
    </main>
  );
};
