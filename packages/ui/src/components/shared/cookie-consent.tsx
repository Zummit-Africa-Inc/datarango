"use client";

import { useTranslations } from "next-intl";
import { useEffect, useId, useState, type ReactNode } from "react";

import { isCanvaHost } from "../../lib/media-embed";
import { cn } from "../../lib/utils";
import { globalPrivacyControl, useConsent, useCookiePreferences } from "../../store/cookies";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import { Switch } from "../ui/switch";

/** True after the first client render, so stored choices never cause a hydration mismatch. */
const useMounted = () => {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted;
};

const PolicyLink = ({ href, children }: { href: string; children: ReactNode }) => (
  <a className="text-foreground underline underline-offset-4 hover:no-underline" href={href}>
    {children}
  </a>
);

interface CookieConsentProps {
  /** Where the cookie policy lives; the web app serves it at /cookie-policy. */
  policyHref?: string;
  /**
   * Optional categories offered in settings. Offer analytics only where
   * something uses it: a switch for nothing would mislead.
   */
  categories?: ("embeds" | "analytics")[];
}

/**
 * The cookie banner, shown until the visitor has chosen for every category offered, and the settings
 * dialog behind it (also opened by `CookieSettingsButton`). Accepting and
 * rejecting are equally easy, nothing optional is on by default, and a
 * browser sending Global Privacy Control counts as rejecting.
 */
export const CookieConsent = ({
  policyHref = "/cookie-policy",
  categories = ["embeds"],
}: CookieConsentProps) => {
  const t = useTranslations("cookies");
  const mounted = useMounted();
  const asked = useCookiePreferences((state) => state.asked);
  const preferences = useCookiePreferences((state) => state.preferences);
  const decide = useCookiePreferences((state) => state.decide);
  const settingsOpen = useCookiePreferences((state) => state.settingsOpen);
  const openSettings = useCookiePreferences((state) => state.openSettings);
  const closeSettings = useCookiePreferences((state) => state.closeSettings);
  const [draft, setDraft] = useState(preferences);
  const titleId = useId();

  const unasked = categories.filter((category) => !asked.includes(category));
  const unaskedKey = unasked.join();

  useEffect(() => {
    if (mounted && unaskedKey && globalPrivacyControl()) {
      decide(Object.fromEntries(unaskedKey.split(",").map((category) => [category, false])));
    }
  }, [mounted, unaskedKey, decide]);

  useEffect(() => {
    if (settingsOpen) setDraft(preferences);
  }, [settingsOpen, preferences]);

  if (!mounted) return null;

  const all = (on: boolean) => Object.fromEntries(categories.map((c) => [c, on]));
  const choose = (choice: Record<string, boolean>) => {
    decide(choice);
    closeSettings();
  };

  return (
    <>
      {unasked.length > 0 && !settingsOpen && (
        <section
          aria-labelledby={titleId}
          className="bg-background border-border fixed inset-x-3 bottom-3 z-50 mx-auto max-w-3xl rounded-xl border p-4 shadow-lg sm:p-5"
        >
          <h2 className="text-base font-semibold" id={titleId}>
            {t("banner.title")}
          </h2>
          <p className="text-foreground-muted mt-1 text-sm leading-relaxed">
            {t.rich(categories.includes("analytics") ? "banner.bodyAnalytics" : "banner.body", {
              link: (chunks) => <PolicyLink href={policyHref}>{chunks}</PolicyLink>,
            })}
          </p>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
            <Button onClick={openSettings} variant="ghost">
              {t("banner.customize")}
            </Button>
            <Button onClick={() => choose(all(false))} variant="outline">
              {t("rejectAll")}
            </Button>
            <Button onClick={() => choose(all(true))} variant="outline">
              {t("acceptAll")}
            </Button>
          </div>
        </section>
      )}
      <Dialog
        open={settingsOpen}
        onOpenChange={(open) => (open ? openSettings() : closeSettings())}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("title")}</DialogTitle>
            <DialogDescription>
              {t.rich("description", {
                link: (chunks) => <PolicyLink href={policyHref}>{chunks}</PolicyLink>,
              })}
            </DialogDescription>
          </DialogHeader>
          <ul className="space-y-4">
            <li className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium" id="consent-essential">
                  {t("essential.label")}
                </p>
                <p className="text-foreground-muted text-xs" id="consent-essential-hint">
                  {t("essential.description")}
                </p>
              </div>
              <Switch
                aria-describedby="consent-essential-hint"
                aria-labelledby="consent-essential"
                checked
                disabled
              />
            </li>
            {categories.map((category) => (
              <li className="flex items-start justify-between gap-4" key={category}>
                <div>
                  <p className="text-sm font-medium" id={`consent-${category}`}>
                    {t(`${category}.label`)}
                  </p>
                  <p className="text-foreground-muted text-xs" id={`consent-${category}-hint`}>
                    {t(`${category}.description`)}
                  </p>
                </div>
                <Switch
                  aria-describedby={`consent-${category}-hint`}
                  aria-labelledby={`consent-${category}`}
                  checked={draft[category]}
                  onCheckedChange={(checked) => setDraft((d) => ({ ...d, [category]: checked }))}
                />
              </li>
            ))}
          </ul>
          <DialogFooter>
            <Button onClick={() => choose(all(false))} variant="outline">
              {t("rejectAll")}
            </Button>
            <Button onClick={() => choose(all(true))} variant="outline">
              {t("acceptAll")}
            </Button>
            <Button
              onClick={() => choose(Object.fromEntries(categories.map((c) => [c, draft[c]])))}
            >
              {t("save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

/** Reopens the cookie settings, e.g. from the footer. Needs `CookieConsent` on the page. */
export const CookieSettingsButton = ({ className }: { className?: string }) => {
  const t = useTranslations("cookies");
  const openSettings = useCookiePreferences((state) => state.openSettings);
  return (
    <button className={className} onClick={openSettings} type="button">
      {t("settings")}
    </button>
  );
};

interface EmbedConsentProps {
  /** The service the content comes from, e.g. "YouTube". */
  provider: string;
  /** Sizes the placeholder like the embed it stands in for. */
  className?: string;
  /** Link to the cookie policy; leave out where the app has none. */
  policyHref?: string;
  children: ReactNode;
}

/**
 * Stands in for third-party embedded content (videos, audio, slides) until
 * the visitor allows embedded content, or chooses to load just this one. Those
 * services can set their own cookies, so nothing loads from them before that.
 */
export const EmbedConsent = ({ provider, className, policyHref, children }: EmbedConsentProps) => {
  const t = useTranslations("cookies.embed");
  const mounted = useMounted();
  const allowed = useConsent("embeds");
  const decide = useCookiePreferences((state) => state.decide);
  const [once, setOnce] = useState(false);

  if (mounted && (allowed || once)) return <>{children}</>;

  return (
    <div
      className={cn(
        "bg-muted text-foreground flex flex-col items-center justify-center gap-3 rounded-lg p-6 text-center",
        className,
      )}
    >
      <p className="text-sm font-medium">{t("title", { provider })}</p>
      <p className="text-foreground-muted max-w-md text-xs leading-relaxed">
        {t("body", { provider })}{" "}
        {policyHref && <PolicyLink href={policyHref}>{t("policy")}</PolicyLink>}
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button disabled={!mounted} onClick={() => setOnce(true)} size="sm">
          {t("loadOnce")}
        </Button>
        <Button
          disabled={!mounted}
          onClick={() => decide({ embeds: true })}
          size="sm"
          variant="outline"
        >
          {t("alwaysAllow")}
        </Button>
      </div>
    </div>
  );
};

/** The name to show for a lesson's media platform or a slide deck's host. */
export const embedProviderName = (platformOrUrl: string): string => {
  const names: Record<string, string> = {
    youtube: "YouTube",
    vimeo: "Vimeo",
    loom: "Loom",
    wistia: "Wistia",
    soundcloud: "SoundCloud",
    spotify: "Spotify",
    apple_podcasts: "Apple Podcasts",
  };
  if (names[platformOrUrl]) return names[platformOrUrl]!;
  try {
    const host = new URL(platformOrUrl).hostname.replace(/^www\./, "");
    if (host === "docs.google.com") return "Google Slides";
    if (isCanvaHost(host)) return "Canva";
    return host;
  } catch {
    return platformOrUrl;
  }
};
