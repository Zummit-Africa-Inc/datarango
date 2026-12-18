import { useTranslations } from "next-intl";
import Link from "next/link";

import { FacebookIcon, InstagramIcon, TwitterIcon, YouTubeIcon } from "@datarango/ui";
import { Logo } from "@datarango/ui";

const COLUMNS = [
  {
    heading: "product",
    links: [
      { href: "/courses", key: "courses" },
      { href: "/quizzes", key: "quizzes" },
      { href: "/datasets", key: "datasets" },
      { href: "/competitions", key: "competitions" },
      { href: "/pricing", key: "pricing" },
    ],
  },
  {
    heading: "organizations",
    links: [
      { href: "/for-teams", key: "teams" },
      { href: "/for-creators", key: "creators" },
      { href: "/contact", key: "demo" },
      { href: "/signup?intent=org", key: "createOrg" },
    ],
  },
  {
    heading: "company",
    links: [
      { href: "/about", key: "about" },
      { href: "/blog", key: "blog" },
      { href: "/careers", key: "careers" },
      { href: "/contact", key: "contact" },
    ],
  },
  {
    heading: "legal",
    links: [
      { href: "/privacy-policy", key: "privacy" },
      { href: "/terms-of-use", key: "terms" },
    ],
  },
] as const;

const ROWS = [
  {
    href: "https://www.linkedin.com/company/data-rango",
    label: "linkedin",
    icon: FacebookIcon,
  },
  {
    href: "https://twitter.com/@Datarango",
    label: "twitter",
    icon: TwitterIcon,
  },
  {
    href: "https://instagram.com/@Zummit-Africa",
    label: "instagram",
    icon: InstagramIcon,
  },
  {
    href: "https://youtube.com/@zummitafrica3153?si=tkU612kwxduKuqBw",
    label: "youtube",
    icon: YouTubeIcon,
  },
];

/** The ink footer — the closing dark band of every marketing page. */
export const MarketingFooter = () => {
  const t = useTranslations("footer");
  return (
    <footer className="bg-band text-on-band">
      <div className="container mx-auto grid gap-12 px-4 py-16 lg:grid-cols-6 lg:px-8">
        <div className="space-y-16 lg:col-span-2">
          <div>
            <Logo onInk />
            <p className="text-on-band-muted mt-4 max-w-xs text-sm leading-relaxed">
              {t("tagline")}
            </p>
          </div>
          <div className="flex items-center gap-x-4">
            {ROWS.map((row) => (
              <Link
                className="text-on-band hover:text-primary-400 link before:bg-primary-400 text-sm font-light"
                href={row.href}
                key={row.label}
                target="_blank"
              >
                {row.label}
              </Link>
            ))}
          </div>
        </div>
        {COLUMNS.map((column) => (
          <div key={column.heading}>
            <p className="text-on-band text-sm font-medium">{t(`headings.${column.heading}`)}</p>
            <ul className="mt-4 space-y-2.5">
              {column.links.map((link) => (
                <li key={link.key}>
                  <Link
                    className="text-on-band-muted link before:bg-on-band-muted hover:text-on-band text-sm transition-colors"
                    href={link.href}
                  >
                    {t(`links.${link.key}`)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/5">
        <div className="text-on-band-muted container mx-auto flex flex-wrap items-center justify-between gap-4 px-4 py-6 text-xs lg:px-8">
          <span>{t("copyright", { year: new Date().getFullYear() })}</span>
          <span>{t("madeFor")}</span>
        </div>
      </div>
    </footer>
  );
};
