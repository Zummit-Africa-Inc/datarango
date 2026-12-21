import { useTranslations } from "next-intl";

/**
 * "Skip to main content": the first thing a keyboard user reaches, hidden
 * until focused. Points at the page's `#main` landmark.
 */
export const SkipLink = ({ href = "#main" }: { href?: string }) => {
  const t = useTranslations("common");
  return (
    <a
      className="bg-background text-foreground focus-visible:ring-ring sr-only z-[100] rounded-md px-4 py-2 text-sm font-medium shadow focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus-visible:ring-2"
      href={href}
    >
      {t("skipToContent")}
    </a>
  );
};
