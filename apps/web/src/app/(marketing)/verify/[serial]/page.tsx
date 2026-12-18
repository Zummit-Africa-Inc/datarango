import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import Link from "next/link";
import { BadgeCheck, ShieldAlert } from "lucide-react";

import { Button } from "@datarango/ui";

import { CertificateView } from "@/components/learning/certificate-view";

/**
 * Public certificate verification (decision #10: public page at
 * `/verify/[serial]`, SEO-friendly, no login).
 *
 * A **server component on purpose**: the whole point is that a hiring manager
 * can paste a serial from a CV and get an answer, so the result has to be in
 * the HTML rather than behind a client fetch. The proxy only guards
 * `/dashboard/*`, so this route is public without further arrangement.
 *
 * Reading it needs no credentials because the gateway route is anonymous and
 * Postgres narrows visibility to the single declared serial — knowing the
 * serial is the credential.
 */

interface VerifiedCertificate {
  valid: boolean;
  serial: string;
  courseTitle: string;
  issuedAt: string;
}

/** This site's public origin, for the QR code. */
const siteUrl = () =>
  (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:4000").replace(/\/$/, "");

const gatewayUrl = () =>
  process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080";

/**
 * Fetches the certificate, or null when the serial doesn't resolve. A network
 * failure also returns null: the page then says it couldn't verify, which is
 * honest, rather than implying the certificate is fake.
 */
const verify = async (serial: string): Promise<VerifiedCertificate | null> => {
  try {
    const response = await fetch(
      `${gatewayUrl()}/learning/certificates/${encodeURIComponent(serial)}/verify`,
      // Never cache: a certificate could in principle be revoked, and a stale
      // "valid" is the one wrong answer that matters here.
      { cache: "no-store" },
    );

    if (!response.ok) return null;
    return (await response.json()) as VerifiedCertificate;
  } catch {
    return null;
  }
};

export const generateMetadata = async ({
  params,
}: {
  params: Promise<{ serial: string }>;
}): Promise<Metadata> => {
  const { serial } = await params;
  const certificate = await verify(serial);
  const t = await getTranslations("verify");
  const format = await getFormatter();

  return certificate
    ? {
        title: t("metaTitle", { course: certificate.courseTitle }),
        description: t("metaDescription", {
          serial: certificate.serial,
          course: certificate.courseTitle,
          date: format.dateTime(new Date(certificate.issuedAt), { dateStyle: "medium" }),
        }),
      }
    : {
        title: t("notFoundTitle"),
        description: t("notFoundDescription"),
        // Nothing to index on a dead serial.
        robots: { index: false },
      };
};

export default async function VerifyCertificatePage({
  params,
}: {
  params: Promise<{ serial: string }>;
}) {
  const { serial } = await params;
  const certificate = await verify(serial);
  const t = await getTranslations("verify");

  return (
    <main className="container mx-auto px-4 py-24 lg:px-8">
      <div className={certificate ? "mx-auto max-w-4xl" : "mx-auto max-w-xl"}>
        {certificate ? (
          <div className="space-y-6">
            <p className="flex items-center justify-center gap-2 text-sm font-semibold tracking-widest text-emerald-700 uppercase">
              <BadgeCheck className="size-5" strokeWidth={1.5} />
              {t("verified")}
            </p>
            <CertificateView
              courseTitle={certificate.courseTitle}
              serial={certificate.serial}
              issuedAt={certificate.issuedAt}
              verifyUrl={`${siteUrl()}/verify/${certificate.serial}`}
            />
            <p className="text-foreground-muted mx-auto max-w-xl text-center text-sm leading-relaxed">
              {t("explainer")}
            </p>
          </div>
        ) : (
          <div className="border-border bg-card rounded-2xl border p-8 text-center">
            <ShieldAlert className="text-foreground-muted mx-auto size-12" strokeWidth={1.5} />
            <h1 className="font-display text-foreground mt-4 text-2xl font-semibold tracking-tight">
              {t("failedTitle")}
            </h1>
            <p className="text-foreground-muted mt-3 text-sm leading-relaxed">
              {t.rich("failedBody", {
                serial,
                pattern: "DR-XXXX-XXXX-XXXX",
                code: (chunks) => <span className="font-mono break-all">{chunks}</span>,
              })}
            </p>
            <Button asChild className="mt-6" variant="outline">
              <Link href="/">{t("back")}</Link>
            </Button>
          </div>
        )}
      </div>
    </main>
  );
}
