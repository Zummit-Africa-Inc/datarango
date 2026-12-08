import Link from "next/link";

import { FacebookIcon, InstagramIcon, TwitterIcon, YouTubeIcon } from "@datarango/ui";
import { Logo } from "@datarango/ui";

const COLUMNS = [
  {
    heading: "Product",
    links: [
      { href: "/courses", label: "Courses" },
      { href: "/quizzes", label: "Quizzes" },
      { href: "/datasets", label: "Datasets" },
      { href: "/competitions", label: "Competitions" },
      { href: "/pricing", label: "Pricing" },
    ],
  },
  {
    heading: "For organizations",
    links: [
      { href: "/for-teams", label: "Teams & schools" },
      { href: "/for-creators", label: "For creators" },
      { href: "/contact", label: "Book a demo" },
      { href: "/signup?intent=org", label: "Create an organization" },
    ],
  },
  {
    heading: "Company",
    links: [
      { href: "/about", label: "About" },
      { href: "/blog", label: "Blog" },
      { href: "/careers", label: "Careers" },
      { href: "/contact", label: "Contact" },
    ],
  },
  {
    heading: "Legal",
    links: [
      { href: "/privacy-policy", label: "Privacy policy" },
      { href: "/terms-of-use", label: "Terms of use" },
    ],
  },
];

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
export const MarketingFooter = () => (
  <footer className="bg-band text-on-band">
    <div className="container mx-auto grid gap-12 px-4 py-16 lg:grid-cols-6 lg:px-8">
      <div className="space-y-16 lg:col-span-2">
        <div>
          <Logo onInk />
          <p className="text-on-band-muted mt-4 max-w-xs text-sm leading-relaxed">
            Learn data analytics, AI and ML by doing — courses, notebooks, datasets and competitions
            in one place.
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
          <p className="text-on-band text-sm font-medium">{column.heading}</p>
          <ul className="mt-4 space-y-2.5">
            {column.links.map((link) => (
              <li key={link.label}>
                <Link
                  className="text-on-band-muted link before:bg-on-band-muted hover:text-on-band text-sm transition-colors"
                  href={link.href}
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
    <div className="border-t border-white/5">
      <div className="text-on-band-muted container mx-auto flex flex-wrap items-center justify-between gap-4 px-4 py-6 text-xs lg:px-8">
        <span>© {new Date().getFullYear()} Datarango. All rights reserved.</span>
        <span>Made for builders, everywhere.</span>
      </div>
    </div>
  </footer>
);
