"use client";

import { Suspense } from "react";

import { AuthSplitLayout, Loader, SignInForm, useAppOrigin } from "@datarango/ui";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

/**
 * Creator sign-in. Creators can't sign themselves up: they apply on web and
 * staff send an invitation. That form and password reset are on web, on the
 * same deployment (the hosted studio links to the hosted web app, not to a
 * local one).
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
              Not a creator yet?{" "}
              <a
                className="text-foreground font-medium hover:underline"
                href={`${webUrl}/for-creators/apply`}
              >
                Apply to become one
              </a>
            </>
          }
          forgotPasswordHref={`${webUrl}/forgot-password`}
          heading={{
            title: "Sign in to Studio",
            subtitle: "Use your creator account to build and manage your courses.",
          }}
        />
      </Suspense>
    </AuthSplitLayout>
  );
};

export default Page;
