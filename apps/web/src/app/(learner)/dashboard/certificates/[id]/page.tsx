"use client";

import { useTranslations } from "next-intl";
import { ArrowLeft, ExternalLink } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { useUser } from "@datarango/auth";
import { Button, PageLayout, Skeleton } from "@datarango/ui";

import { CopyLinkButton, DownloadPdfButton } from "@/components/learning/certificate-actions";
import { CertificateView } from "@/components/learning/certificate-view";
import { useMyCertificates } from "@/hooks/learning";

/** One of the learner's certificates, as it looks, with download and share. */
export default function CertificatePage() {
  const t = useTranslations("certificates");
  const id = useParams<{ id: string }>().id;
  const user = useUser();
  const { data, isLoading } = useMyCertificates();
  const certificate = data?.certificates.find((c) => c.id === id);
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);

  const back = (
    <Link
      href="/dashboard/certificates"
      className="text-muted-foreground hover:text-ink inline-flex items-center gap-1.5 text-sm"
    >
      <ArrowLeft className="size-4 rtl:rotate-180" />
      {t("title")}
    </Link>
  );

  if (isLoading) {
    return (
      <PageLayout title={t("title")}>
        <Skeleton skeleton="page" />
      </PageLayout>
    );
  }

  if (!certificate) {
    return (
      <PageLayout title={t("title")}>
        {back}
        <p className="text-muted-foreground text-sm">{t("notFound")}</p>
      </PageLayout>
    );
  }

  return (
    <PageLayout
      title={certificate.courseTitle}
      actions={[
        <CopyLinkButton key="copy" serial={certificate.serial} />,
        <Button key="view" asChild size="sm" variant="ghost">
          <Link href={`/verify/${certificate.serial}`} target="_blank">
            <ExternalLink className="size-3.5" />
            {t("view")}
          </Link>
        </Button>,
        <DownloadPdfButton key="pdf" assetId={certificate.pdfAssetId} variant="default" />,
      ]}
    >
      {back}
      <CertificateView
        className="mx-auto w-full max-w-4xl"
        courseTitle={certificate.courseTitle}
        serial={certificate.serial}
        issuedAt={certificate.issuedAt}
        learnerName={user?.name}
        verifyUrl={`${origin}/verify/${certificate.serial}`}
      />
    </PageLayout>
  );
}
