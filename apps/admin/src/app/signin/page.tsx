"use client";

import { Suspense } from "react";

import { AuthSplitLayout, Loader, useAppOrigin } from "@datarango/ui";

import { StaffSignIn } from "@/components/staff-sign-in";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

/**
 * Staff sign-in. Staff accounts are separate from user accounts and sign in
 * passwordless through Trustaige; accounts sends the admin client's authorize here.
 */
const Page = () => {
  // The web app on this deployment, not a build-time default.
  const webUrl = useAppOrigin("web");
  return (
    <AuthSplitLayout audience="admin" homeHref={webUrl || "/"}>
      <Suspense fallback={<Loader />}>
        <StaffSignIn apiUrl={API_URL} />
      </Suspense>
    </AuthSplitLayout>
  );
};

export default Page;
