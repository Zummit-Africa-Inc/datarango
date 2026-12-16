"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";

import { SignInForm } from "@datarango/ui";

import { SocialButtons } from "@/components/auth/social-buttons";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

/** Learner sign-in: social logins, org SSO offered by email domain, sign-up link. */
const Page = () => {
  const t = useTranslations("auth");
  return (
    <SignInForm
      apiUrl={API_URL}
      fallbackReturnTo="/dashboard"
      footer={
        <>
          {t("newHere")}{" "}
          <Link className="text-foreground font-medium hover:underline" href="/signup">
            {t("createAnAccount")}
          </Link>
        </>
      }
      forgotPasswordHref="/forgot-password"
      heading={{ title: t("welcomeBack"), subtitle: t("welcomeBackSubtitle") }}
      social={<SocialButtons />}
    />
  );
};

export default Page;
