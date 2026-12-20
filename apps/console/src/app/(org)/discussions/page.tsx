"use client";

import { useTranslations } from "next-intl";
import { FLAGS, useFlagState } from "@datarango/api";
import { useActiveOrg, usePermission } from "@datarango/auth";
import { ForumBaseContext, ForumDashboard, forumBase } from "@datarango/forum";
import { EmptyState, FeatureOff, Loader, PageLayout } from "@datarango/ui";
import { MessagesSquare } from "lucide-react";

/**
 * Discussions on the organization's own courses. The org-scoped routes are
 * what make its course managers moderators there.
 */
export default function OrgDiscussionsPage() {
  const { activeOrgId } = useActiveOrg();
  const t = useTranslations("console.discussions");
  const canManage = usePermission("org.courses.manage");
  const flag = useFlagState(FLAGS.courseDiscussions);

  if (flag.loading) return <Loader />;
  if (!flag.on) return <FeatureOff />;

  return (
    <PageLayout title={t("title")} subtitle={t("subtitle")}>
      {canManage && activeOrgId ? (
        <ForumBaseContext.Provider value={forumBase(activeOrgId)}>
          <ForumDashboard scope="org" />
        </ForumBaseContext.Provider>
      ) : (
        <EmptyState icon={MessagesSquare} title={t("cantModerate")} hint={t("cantModerateHint")} />
      )}
    </PageLayout>
  );
}
