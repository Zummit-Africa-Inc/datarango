"use client";

import { useStaffPermission } from "@datarango/auth";
import { PageLayout } from "@datarango/ui";

import { Notice } from "@/components/people-ui";
import { UserDirectory } from "@/components/user-directory";

/**
 * Org admins: user accounts that own or administer at least one organization.
 * Learners, creators and staff each have their own page. There is no "add user": people sign
 * themselves up, and staff can't create accounts or verify emails for them.
 */
export default function OrgAdminsPage() {
  const canRead = useStaffPermission("users:accounts:view");

  return (
    <PageLayout
      title="Organization Admins"
      subtitle="People who own or administer an organization."
    >
      {canRead ? (
        <UserDirectory type="org_admin" />
      ) : (
        <Notice
          title="You can't see organization admins"
          body="The list shows people's email addresses, so it needs the users:accounts:view permission."
        />
      )}
    </PageLayout>
  );
}
