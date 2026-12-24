"use client";

import { Suspense } from "react";

import { useTranslations } from "next-intl";

import { AuthSplitLayout, Loader, SignInForm, useAppOrigin } from "@datarango/ui";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

/**
 * Organization sign-in. Asks for the work email first, so people whose
 * organization federates go straight to their identity provider; everyone
 * else continues with a password.
 */
/** A work address, the same in every language. */
const EMAIL_EXAMPLE = "you@company.com";

const Page = () => {
  const t = useTranslations("console.signin");
  // Sign-up and password reset live on web: the web app on this deployment.
  const WEB_URL = useAppOrigin("web");
  return (
    <AuthSplitLayout
      audience="org"
      footer={
        <a className="hover:text-foreground" href={`${WEB_URL}/terms-of-use`}>
          {t("terms")}
        </a>
      }
      homeHref={`${WEB_URL}/for-teams`}
    >
      <Suspense fallback={<Loader />}>
        <SignInForm
          apiUrl={API_URL}
          emailFirst
          emailLabel={t("email")}
          emailPlaceholder={EMAIL_EXAMPLE}
          fallbackReturnTo="/overview"
          footer={t.rich("learner", {
            link: (chunks) => (
              <a className="text-foreground font-medium hover:underline" href={`${WEB_URL}/signin`}>
                {chunks}
              </a>
            ),
          })}
          forgotPasswordHref={`${WEB_URL}/forgot-password`}
          heading={{
            title: t("title"),
            subtitle: t("subtitle"),
          }}
        />
      </Suspense>
    </AuthSplitLayout>
  );
};

export default Page;
