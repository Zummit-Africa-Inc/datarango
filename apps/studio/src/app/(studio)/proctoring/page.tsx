"use client";

import { FLAGS, useFlagState } from "@datarango/api";
import { ProctoringReviewPage } from "@datarango/course-builder/pages/proctoring-review-page";
import { FeatureOff, Loader } from "@datarango/ui";

export default function Page() {
  const { on, loading } = useFlagState(FLAGS.proctoring);
  if (loading) return <Loader />;
  if (!on) return <FeatureOff />;
  return <ProctoringReviewPage scope="personal" />;
}
