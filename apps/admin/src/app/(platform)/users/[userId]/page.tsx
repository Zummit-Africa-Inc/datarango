"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";

import { useStaffPermission } from "@datarango/auth";
import { Skeleton } from "@datarango/ui";

import { Notice } from "@/components/people-ui";
import { orgsRunBy, usePlatformUser } from "@/hooks/people";

/**
 * Finds the right page for an account when the link only knows whose it is
 * (a prize, a flag, an invoice): org admins and learners have their own.
 */
export default function UserRedirectPage() {
  const { userId } = useParams<{ userId: string }>();
  const router = useRouter();
  const canRead = useStaffPermission("users:accounts:view");
  const { data: user, isLoading, error } = usePlatformUser(canRead ? userId : "");

  useEffect(() => {
    if (!user) return;
    const list = orgsRunBy(user).length > 0 ? "org-admins" : "learners";
    router.replace(`/${list}/${userId}${window.location.search}`);
  }, [router, user, userId]);

  if (!canRead) {
    return (
      <Notice title="You can't see users" body="This needs the users:accounts:view permission." />
    );
  }
  if (!isLoading && !user) {
    return (
      <Notice
        title="Person not found"
        body={error?.message ?? "The account may have been removed."}
      />
    );
  }
  return <Skeleton skeleton="page" />;
}
