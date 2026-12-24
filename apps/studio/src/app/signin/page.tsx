"use client";

import { Suspense } from "react";

import { AuthSplitLayout, Loader, SignInForm, useAppOrigin } from "@datarango/ui";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

/**
 * Creator sign-in. One Datarango account works everywhere, so sign-up and
 * password reset stay on web; this page links there, on the same deployment
 * (the hosted studio links to the hosted web app, not to a local one).
 */
const Page = () => {
  const webUrl = useAppOrigin("web");
  return (
    <AuthSplitLayout
      audience="creator"
      footer={
        <a className="hover:text-foreground" href={`${webUrl}/terms-of-use`}>
          Terms
        </a>
      }
      homeHref={webUrl || "/"}
    >
      <Suspense fallback={<Loader />}>
        <SignInForm
          apiUrl={API_URL}
          fallbackReturnTo="/dashboard"
          footer={
            <>
              No account yet?{" "}
              <a className="text-foreground font-medium hover:underline" href={`${webUrl}/signup`}>
                Create one on Datarango
              </a>
            </>
          }
          forgotPasswordHref={`${webUrl}/forgot-password`}
          heading={{
            title: "Sign in to Studio",
            subtitle: "Use your Datarango account to build and manage your courses.",
          }}
        />
      </Suspense>
    </AuthSplitLayout>
  );
};

export default Page;
