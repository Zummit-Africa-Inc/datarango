"use client";

import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import Link from "next/link";

import { GitHubIcon, GoogleIcon } from "@datarango/ui";
import { Button } from "@datarango/ui";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080";

/**
 * Google / GitHub sign-in. Each button hands the browser to the accounts
 * service's external-provider entry point, carrying the post-login
 * destination; the provider dance ends by resuming the normal PKCE flow.
 */
export const SocialButtons = () => {
  const t = useTranslations("auth");
  const searchParams = useSearchParams();
  const returnTo = searchParams.get("returnTo") ?? "/dashboard";

  const start = (provider: "google" | "github") => {
    const dest = returnTo.startsWith("http") ? "/dashboard" : returnTo;
    // The origin says which of web's configured addresses to come back to
    // (one stack can serve localhost and a staging domain); accounts ignores
    // anything it doesn't know.
    window.location.assign(
      `${API_URL}/auth/external/${provider}?returnTo=${encodeURIComponent(dest)}` +
        `&origin=${encodeURIComponent(window.location.origin)}`,
    );
  };

  return (
    <div className="space-y-2">
      <Button className="w-full" onClick={() => start("google")} type="button" variant="outline">
        <GoogleIcon /> {t("continueWith", { provider: "Google" })}
      </Button>
      <Button className="w-full" onClick={() => start("github")} type="button" variant="outline">
        <GitHubIcon /> {t("continueWith", { provider: "GitHub" })}
      </Button>
      {/* A new account can start here too, so the terms are stated before the provider. */}
      <p className="text-muted-foreground pt-1 text-center text-xs leading-relaxed">
        {t.rich("consent.social", {
          terms: (chunks) => (
            <Link className="text-foreground underline underline-offset-4" href="/terms-of-use">
              {chunks}
            </Link>
          ),
          privacy: (chunks) => (
            <Link className="text-foreground underline underline-offset-4" href="/privacy-policy">
              {chunks}
            </Link>
          ),
        })}
      </p>
    </div>
  );
};
