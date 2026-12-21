"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { type FormEvent, useState } from "react";

import { Button, Input, TUNNEL_HEADERS } from "@datarango/ui";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080";

type State = "idle" | "sending" | "sent" | "invalid" | "tooMany" | "error";

/**
 * Footer newsletter sign-up. Double opt-in: this only sends a confirmation
 * link, and the answer is the same whether or not the address already
 * subscribes.
 */
export const NewsletterSignup = () => {
  const t = useTranslations("footer.newsletter");
  const [email, setEmail] = useState("");
  const [state, setState] = useState<State>("idle");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setState("sending");
    try {
      const res = await fetch(`${API_URL}/platform/newsletter/subscribe`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...TUNNEL_HEADERS },
        body: JSON.stringify({ email: email.trim() }),
      });
      if (res.ok) {
        setState("sent");
        setEmail("");
        return;
      }
      const body = (await res.json().catch(() => null)) as { type?: string; code?: string } | null;
      const code = body?.type ?? body?.code;
      setState(
        res.status === 429 ? "tooMany" : code === "newsletter.invalid_email" ? "invalid" : "error",
      );
    } catch {
      setState("error");
    }
  };

  const message =
    state === "sent" || state === "invalid" || state === "tooMany" || state === "error"
      ? t(state)
      : null;

  return (
    <div>
      <p className="text-on-band text-sm font-medium">{t("title")}</p>
      <p className="text-on-band-muted mt-1 max-w-xs text-sm">{t("body")}</p>
      <form className="mt-4 flex max-w-sm gap-2" noValidate onSubmit={submit}>
        <Input
          aria-describedby="newsletter-privacy"
          aria-label={t("label")}
          autoComplete="email"
          className="text-on-band placeholder:text-on-band-muted border-white/15 bg-white/5"
          onChange={(e) => {
            setEmail(e.target.value);
            if (state !== "sending") setState("idle");
          }}
          placeholder={t("placeholder")}
          required
          type="email"
          value={email}
        />
        <Button disabled={state === "sending" || !email.trim()} type="submit">
          {state === "sending" ? t("sending") : t("submit")}
        </Button>
      </form>
      <p className="text-on-band-muted mt-2 max-w-sm text-xs" id="newsletter-privacy">
        {t.rich("privacy", {
          link: (chunks) => (
            <Link className="text-on-band underline underline-offset-4" href="/privacy-policy">
              {chunks}
            </Link>
          ),
        })}
      </p>
      {message && (
        <p
          className={state === "sent" ? "text-on-band mt-2 text-sm" : "text-danger mt-2 text-sm"}
          role={state === "sent" ? "status" : "alert"}
        >
          {message}
        </p>
      )}
    </div>
  );
};
