"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Check, Copy, Download, Loader2 } from "lucide-react";

import { Button } from "@datarango/ui";

import { requestCertificatePdfUrl } from "@/hooks/learning";

/**
 * Downloads the certificate PDF through a link fetched at click time. Until
 * platform.media has rendered it (seconds after issue) the button says so
 * rather than disappearing, so the learner knows one is coming.
 */
export const DownloadPdfButton = ({
  assetId,
  variant = "ghost",
}: {
  assetId: string | null;
  variant?: "ghost" | "default" | "outline";
}) => {
  const t = useTranslations("certificates");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!assetId) {
    return (
      <Button disabled size="sm" title={t("preparing")} variant="ghost">
        <Download className="size-3.5" />
        {t("pdfSoon")}
      </Button>
    );
  }

  const download = async () => {
    setBusy(true);
    setFailed(false);
    try {
      const { url } = await requestCertificatePdfUrl(assetId);
      window.location.assign(url);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button disabled={busy} onClick={download} size="sm" variant={variant}>
      {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
      {failed ? t("retry") : t("pdf")}
    </Button>
  );
};

/**
 * Copies the public verification URL rather than the serial alone — pasting a
 * link into a CV or a message is the actual thing people want to do with this.
 */
export const CopyLinkButton = ({ serial }: { serial: string }) => {
  const t = useTranslations("certificates");
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    const url = `${window.location.origin}/verify/${serial}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked (insecure context, denied permission) — the View
      // button still gets them there, so this stays silent.
    }
  };

  return (
    <Button onClick={copy} size="sm" variant="ghost">
      {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
      {copied ? t("copied") : t("copy")}
    </Button>
  );
};
