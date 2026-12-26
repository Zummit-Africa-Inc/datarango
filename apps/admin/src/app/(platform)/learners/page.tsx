"use client";

import { useStaffPermission } from "@datarango/auth";
import { PageLayout } from "@datarango/ui";

import { Notice } from "@/components/people-ui";
import { UserDirectory } from "@/components/user-directory";

/**
 * Learners: user accounts with no owner or admin role in any organization,
 * whether they learn on their own or as an org's member. Org admins, creators
 * and staff each have their own page. There is no "add user": people sign
 * themselves up, and staff can't create accounts or verify emails for them.
 */
export default function LearnersPage() {
  const canRead = useStaffPermission("users:accounts:view");

  return (
    <PageLayout
      title="Learners"
      subtitle="People who learn on Datarango, on their own or through an organization."
    >
      {canRead ? (
        <UserDirectory type="learner" />
      ) : (
        <Notice
          title="You can't see learners"
          body="The list shows people's email addresses, so it needs the users:accounts:view permission."
        />
      )}
    </PageLayout>
  );
}
