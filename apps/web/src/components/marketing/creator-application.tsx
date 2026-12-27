"use client";

import { CheckCircle2 } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { Button, FadeIn, Input, Label, Textarea } from "@datarango/ui";

import { TurnstileField } from "@/components/auth/turnstile-field";
import { useTurnstile } from "@/hooks/turnstile";
import { TURNSTILE_FAILED } from "@/lib/turnstile";

import { Eyebrow } from "./photo";

const TEXT_MAX = 2000;

const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();

/** People type "ada.dev"; the server wants the whole address. */
const withScheme = (link: string) => (!link || /^[a-z]+:/i.test(link) ? link : `https://${link}`);

/**
 * Applying to become a creator. Creators can't sign themselves up: staff read
 * this in admin and email an invitation. The answer is the same whether or not
 * the address is already known.
 */
export const CreatorApplication = () => {
  const t = useTranslations("forCreators.application");
  const tAuth = useTranslations("auth");
  const turnstile = useTurnstile("creator-application");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);
  const done = useRef<HTMLHeadingElement>(null);

  // The form is gone, so move focus to what replaced it.
  useEffect(() => {
    if (state === "sent") done.current?.focus();
  }, [state]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setState("sending");
    setError(null);

    const res = await fetch("/api/guarded/creator-application", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: text(form, "name"),
        email: text(form, "email"),
        topics: text(form, "topics"),
        experience: text(form, "experience"),
        link: withScheme(text(form, "link")) || undefined,
        turnstileToken: turnstile.token,
      }),
    }).catch(() => null);
    if (res?.ok) {
      setState("sent");
      return;
    }

    const problem = res ? await res.json().catch(() => null) : null;
    setError(
      problem?.type === TURNSTILE_FAILED
        ? tAuth("turnstile.failed")
        : problem?.type === "creator_applications.invalid_link"
          ? t("linkInvalid")
          : res?.status === 429
            ? t("tooMany")
            : tAuth("genericError"),
    );
    turnstile.reset();
    setState("idle");
  };

  return (
    <section className="container mx-auto grid gap-12 px-4 pt-14 pb-24 lg:grid-cols-2 lg:gap-20 lg:px-8 lg:pt-20 lg:pb-32">
      <FadeIn>
        <Eyebrow accent="violet">{t("eyebrow")}</Eyebrow>
        <h1 className="font-display text-foreground mt-5 text-4xl leading-[1.05] font-semibold tracking-tight sm:text-5xl">
          {t("title")}
        </h1>
        <p className="text-foreground-muted mt-6 max-w-lg text-lg leading-relaxed">{t("lede")}</p>
        <ul className="text-foreground-muted mt-8 max-w-lg space-y-3">
          {(["review", "invite", "email"] as const).map((key) => (
            <li className="flex gap-3" key={key}>
              <CheckCircle2 aria-hidden className="text-primary mt-0.5 size-5 shrink-0" />
              <span>{t(`points.${key}`)}</span>
            </li>
          ))}
        </ul>
      </FadeIn>

      <FadeIn className="border-border bg-card h-fit rounded-2xl border p-6 sm:p-8" delay={0.1}>
        {state === "sent" ? (
          <div role="status">
            <CheckCircle2 aria-hidden className="text-success size-10" strokeWidth={1.5} />
            <h2
              className="font-display text-foreground mt-4 text-2xl font-semibold outline-none"
              ref={done}
              tabIndex={-1}
            >
              {t("sent.title")}
            </h2>
            <p className="text-foreground-muted mt-3 leading-relaxed">{t("sent.body")}</p>
            <Button asChild className="mt-6" variant="secondary">
              <Link href="/for-creators">{t("sent.back")}</Link>
            </Button>
          </div>
        ) : (
          <form className="space-y-5" onSubmit={submit}>
            <div className="space-y-1.5">
              <Label htmlFor="name">{tAuth("fullName")}</Label>
              <Input
                autoComplete="name"
                id="name"
                maxLength={120}
                name="name"
                placeholder={tAuth("fullNamePlaceholder")}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="email">{tAuth("email")}</Label>
              <Input
                aria-describedby="email-hint"
                autoComplete="email"
                id="email"
                maxLength={320}
                name="email"
                placeholder={tAuth("emailPlaceholder")}
                required
                type="email"
              />
              <p className="text-muted-foreground text-xs" id="email-hint">
                {t("emailHint")}
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="topics">{t("topics")}</Label>
              <Textarea
                id="topics"
                maxLength={TEXT_MAX}
                name="topics"
                placeholder={t("topicsPlaceholder")}
                required
                rows={3}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="experience">{t("experience")}</Label>
              <Textarea
                id="experience"
                maxLength={TEXT_MAX}
                name="experience"
                placeholder={t("experiencePlaceholder")}
                required
                rows={4}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="link">{t("link")}</Label>
              <Input
                autoComplete="url"
                id="link"
                inputMode="url"
                maxLength={490}
                name="link"
                placeholder="https://"
              />
            </div>
            <TurnstileField turnstile={turnstile} />
            {error && (
              <p className="text-danger text-sm" role="alert">
                {error}
              </p>
            )}
            <Button
              className="w-full"
              disabled={state === "sending" || !turnstile.ready}
              type="submit"
            >
              {state === "sending" ? t("sending") : t("submit")}
            </Button>
            <p className="text-muted-foreground text-xs leading-relaxed">
              {t.rich("privacy", {
                link: (chunks) => (
                  <Link
                    className="text-foreground underline underline-offset-4"
                    href="/privacy-policy"
                  >
                    {chunks}
                  </Link>
                ),
              })}
            </p>
          </form>
        )}
      </FadeIn>
    </section>
  );
};
