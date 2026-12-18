import { useFormatter, useTranslations } from "next-intl";
import { BadgeCheck } from "lucide-react";

import { Logo, QrCode, cn } from "@datarango/ui";

export interface CertificateViewProps {
  courseTitle: string;
  serial: string;
  issuedAt: string;
  /** The holder. Omitted on the public verify page, which never shows it. */
  learnerName?: string | null;
  /** Where the QR code sends a scanner: the public verify page. */
  verifyUrl: string;
  className?: string;
}

/**
 * The certificate itself, as the learner and anyone verifying it see it: the
 * same fields, in the same order, as the PDF platform renders. Flat colors,
 * one color per heading.
 */
export const CertificateView = ({
  courseTitle,
  serial,
  issuedAt,
  learnerName,
  verifyUrl,
  className,
}: CertificateViewProps) => {
  const t = useTranslations("certificateView");
  const format = useFormatter();
  const date = format.dateTime(new Date(issuedAt), { dateStyle: "long" });

  return (
    <article
      aria-label={t("label", { course: courseTitle })}
      className={cn("border-foreground bg-card rounded-2xl border-[6px] p-2 shadow-sm", className)}
    >
      <div className="border-hairline bg-background flex min-h-112 flex-col items-center rounded-xl border px-6 py-8 text-center sm:px-12">
        <Seal text={t("seal")} />

        <p className="text-foreground-muted mt-5 text-xs font-semibold tracking-[0.2em] uppercase">
          {t("eyebrow")}
        </p>
        <h2 className="font-display text-foreground mt-2 max-w-3xl text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl">
          {courseTitle}
        </h2>

        {learnerName && (
          <>
            <p className="text-foreground-muted mt-6 text-xs font-semibold tracking-[0.2em] uppercase">
              {t("issuedTo")}
            </p>
            <p className="font-display text-foreground mt-1 text-xl font-semibold">{learnerName}</p>
          </>
        )}

        <p className="text-foreground-muted mt-5 max-w-lg text-sm leading-relaxed">
          {t("statement", { course: courseTitle })}
        </p>

        <div className="mt-auto grid w-full grid-cols-1 items-end gap-6 pt-8 sm:grid-cols-3">
          <div className="text-center text-xs sm:text-start">
            <p className="text-foreground font-semibold">{t("issuer")}</p>
            <p className="text-foreground-muted">{t("issuerRole")}</p>
          </div>
          <div className="flex justify-center">
            <Logo className="h-6" />
          </div>
          <div className="flex items-end justify-center gap-3 sm:justify-end">
            <div className="text-end text-xs">
              <p className="text-foreground">{t("issued", { date })}</p>
              <p className="text-foreground-muted font-mono">{t("id", { serial })}</p>
            </div>
            <QrCode value={verifyUrl} size={56} label={t("qr")} className="p-1.5" />
          </div>
        </div>
      </div>
    </article>
  );
};

/** A round seal: a ring of text around a check, in one color. */
const Seal = ({ text }: { text: string }) => (
  <div className="text-foreground relative size-24" aria-hidden="true">
    <svg viewBox="0 0 100 100" className="absolute inset-0 size-full">
      <circle
        cx="50"
        cy="50"
        r="48"
        fill="none"
        stroke="currentColor"
        strokeWidth="1"
        strokeDasharray="1 3"
      />
      <circle cx="50" cy="50" r="30" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <defs>
        <path id="seal-ring" d="M50,50 m-39,0 a39,39 0 1,1 78,0 a39,39 0 1,1 -78,0" />
      </defs>
      <text fill="currentColor" fontSize="8.5" fontWeight="600" letterSpacing="2.2">
        <textPath href="#seal-ring">{text}</textPath>
      </text>
    </svg>
    <BadgeCheck className="text-primary absolute inset-0 m-auto size-9" strokeWidth={1.5} />
  </div>
);
