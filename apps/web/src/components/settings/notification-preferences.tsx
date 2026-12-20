"use client";

import { FLAGS, useFlag } from "@datarango/api";
import { useTranslations } from "next-intl";
import { WebPushToggle } from "@datarango/realtime";
import { Skeleton, Switch } from "@datarango/ui";

import {
  type PreferenceChannel,
  useNewsletter,
  useNotificationPreferences,
  useSetNewsletter,
  useSetNotificationPreferences,
} from "@/hooks/notifications";

/**
 * What can be switched off, limited to what the platform actually sends: a
 * toggle for a category nothing produces would be a control that does
 * nothing. The server accepts more (grading, marketing) for when they exist.
 *
 * Push announces an inbox entry, so it follows in-app: with in-app off for a
 * category there is nothing to push, and the push switch is disabled.
 */
const ROWS: {
  category: "general" | "discussions" | "gamification";
  channels: PreferenceChannel[];
}[] = [
  { category: "general", channels: ["email", "inApp", "push"] },
  { category: "discussions", channels: ["inApp", "push"] },
  { category: "gamification", channels: ["inApp", "push"] },
];

export const NotificationPreferences = () => {
  const t = useTranslations("settings");
  const { data, isLoading } = useNotificationPreferences();
  const save = useSetNotificationPreferences();
  const webPushOn = useFlag(FLAGS.webPush);

  if (isLoading) return <Skeleton skeleton="list" rows={2} />;

  const enabled = (category: string, channel: PreferenceChannel) =>
    data?.preferences.find((p) => p.category === category && p.channel === channel)?.enabled ??
    true;

  const toggle = (category: string, channel: PreferenceChannel, value: boolean) =>
    save.mutate({ preferences: [{ category, channel, enabled: value }] });

  return (
    <div className="border-border bg-card rounded-xs border">
      {webPushOn && (
        <div className="border-border border-b px-4 py-3">
          <WebPushToggle />
        </div>
      )}
      <div className="border-border border-b px-4 py-3">
        <p className="text-foreground font-medium">{t("prefs.title")}</p>
        <p className="text-muted-foreground mt-0.5 text-sm">{t("prefs.body")}</p>
        <p className="text-muted-foreground mt-0.5 text-sm">{t("prefs.pushNote")}</p>
      </div>
      {ROWS.map((row) => (
        <div
          className="border-border flex flex-wrap items-center gap-4 border-b px-4 py-3 last:border-0"
          key={row.category}
        >
          <div className="min-w-0 flex-1">
            <p className="text-foreground text-sm">{t(`prefs.${row.category}.label`)}</p>
            <p className="text-muted-foreground text-xs">{t(`prefs.${row.category}.detail`)}</p>
          </div>
          <div className="flex items-center gap-5">
            {row.channels.map((channel) => (
              <label className="flex items-center gap-2 text-sm" key={channel}>
                <Switch
                  aria-label={t("prefs.switch", {
                    category: t(`prefs.${row.category}.label`),
                    channel: t(`prefs.channel.${channel}`),
                  })}
                  checked={enabled(row.category, channel)}
                  disabled={
                    save.isPending || (channel === "push" && !enabled(row.category, "inApp"))
                  }
                  onCheckedChange={(value) => toggle(row.category, channel, value)}
                />
                {t(`prefs.channel.${channel}`)}
              </label>
            ))}
          </div>
        </div>
      ))}
      <NewsletterRow />
    </div>
  );
};

/**
 * The newsletter, kept apart from the categories above: it is marketing sent
 * from Brevo, and turning it on is double opt-in (a link to the account email).
 */
const NewsletterRow = () => {
  const t = useTranslations("settings");
  const { data, isLoading } = useNewsletter();
  const set = useSetNewsletter();
  const status = data?.status ?? "none";

  return (
    <div className="flex flex-wrap items-center gap-4 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="text-foreground text-sm">{t("prefs.newsletter.label")}</p>
        <p className="text-muted-foreground text-xs">
          {status === "pending" ? t("prefs.newsletter.pending") : t("prefs.newsletter.detail")}
        </p>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <Switch
          aria-label={t("prefs.newsletter.label")}
          checked={status !== "none"}
          disabled={isLoading || set.isPending}
          onCheckedChange={(value) => set.mutate({ subscribed: value })}
        />
        {t("prefs.channel.email")}
      </label>
    </div>
  );
};
