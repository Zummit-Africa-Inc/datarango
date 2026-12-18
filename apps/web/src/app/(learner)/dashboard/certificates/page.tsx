"use client";

import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { BadgeCheck, ExternalLink } from "lucide-react";

import { Button, PageLayout, Skeleton } from "@datarango/ui";

import { CopyLinkButton, DownloadPdfButton } from "@/components/learning/certificate-actions";
import { useMyCertificates } from "@/hooks/learning";

export default function CertificatesPage() {
  const t = useTranslations("certificates");
  const format = useFormatter();
  const { data, isLoading } = useMyCertificates();
  const certificates = data?.certificates ?? [];

  return (
    <PageLayout title={t("title")} subtitle={t("subtitle")}>
      {isLoading ? (
        <Skeleton skeleton="list" rows={3} />
      ) : certificates.length === 0 ? (
        <div className="border-hairline bg-card rounded-xs border px-6 py-16 text-center">
          <BadgeCheck className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />
          <p className="font-heading text-ink mt-3 text-lg">{t("empty")}</p>
          <p className="text-muted-foreground mt-1 text-sm">{t("emptyHint")}</p>
          <Button asChild className="mt-6" variant="outline">
            <Link href="/dashboard/courses">{t("browse")}</Link>
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {certificates.map((certificate) => (
            <div
              className="border-hairline bg-card flex flex-wrap items-center gap-4 rounded-xs border p-5"
              key={certificate.id}
            >
              <BadgeCheck className="size-6 shrink-0 text-emerald-600" strokeWidth={1.5} />

              <div className="min-w-0 flex-1">
                <h2 className="font-heading text-ink truncate text-lg">
                  <Link
                    href={`/dashboard/certificates/${certificate.id}`}
                    className="hover:underline"
                  >
                    {certificate.courseTitle}
                  </Link>
                </h2>
                <p className="text-muted-foreground mt-0.5 text-sm">
                  {t("issued", {
                    date: format.dateTime(new Date(certificate.issuedAt), { dateStyle: "long" }),
                  })}
                </p>
                <p className="mono-data text-muted-foreground mt-1 text-xs">{certificate.serial}</p>
              </div>

              <div className="flex items-center gap-2">
                <CopyLinkButton serial={certificate.serial} />
                <DownloadPdfButton assetId={certificate.pdfAssetId} />
                <Button asChild size="sm" variant="outline">
                  {/* The public page — what a hiring manager actually opens. */}
                  <Link href={`/verify/${certificate.serial}`} target="_blank">
                    <ExternalLink className="size-3.5" />
                    {t("view")}
                  </Link>
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </PageLayout>
  );
}
