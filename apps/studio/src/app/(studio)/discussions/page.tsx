"use client";

import { FLAGS, useFlagState } from "@datarango/api";
import { ForumDashboard } from "@datarango/forum";
import { FeatureOff, Loader, PageLayout } from "@datarango/ui";

/** Every discussion on the creator's courses, with their moderator tools. */
export default function DiscussionsPage() {
  const { on, loading } = useFlagState(FLAGS.courseDiscussions);
  if (loading) return <Loader />;
  if (!on) return <FeatureOff />;
  return (
    <PageLayout
      title="Discussions"
      subtitle="Conversations on your courses. You moderate them: hiding, removing, locking and restricting all need a reason the learner sees."
    >
      <ForumDashboard scope="creator" />
    </PageLayout>
  );
}
