"use client";

import { ForumDashboard } from "@datarango/forum";
import { PageLayout } from "@datarango/ui";

/** Every discussion on the creator's courses, with their moderator tools. */
export default function DiscussionsPage() {
  return (
    <PageLayout
      title="Discussions"
      subtitle="Conversations on your courses. You moderate them: hiding, removing, locking and restricting all need a reason the learner sees."
    >
      <ForumDashboard scope="creator" />
    </PageLayout>
  );
}
