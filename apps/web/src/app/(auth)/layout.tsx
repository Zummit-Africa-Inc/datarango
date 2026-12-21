import { useTranslations } from "next-intl";
import Link from "next/link";
import React, { Suspense } from "react";

import { AuthSplitLayout, Loader } from "@datarango/ui";

interface Props {
  children: React.ReactNode;
}

const LegalLinks = () => {
  const t = useTranslations("footer.links");
  return (
    <>
      <Link className="hover:text-foreground" href="/terms-of-use">
        {t("terms")}
      </Link>
      <span aria-hidden> · </span>
      <Link className="hover:text-foreground" href="/privacy-policy">
        {t("privacy")}
      </Link>
      <span aria-hidden> · </span>
      <Link className="hover:text-foreground" href="/cookie-policy">
        {t("cookies")}
      </Link>
    </>
  );
};

/** §7.7 split screen for every learner auth page (sign-in, sign-up, reset, verify, MFA). */
const AuthLayout = ({ children }: Props) => (
  <AuthSplitLayout audience="learner" footer={<LegalLinks />}>
    <Suspense fallback={<Loader />}>{children}</Suspense>
  </AuthSplitLayout>
);

export default AuthLayout;
