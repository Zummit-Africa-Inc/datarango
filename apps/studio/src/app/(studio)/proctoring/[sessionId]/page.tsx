"use client";

import { use } from "react";

import { FLAGS, useFlagState } from "@datarango/api";
import { ProctoringDecisionPage } from "@datarango/course-builder/pages/proctoring-decision-page";
import { FeatureOff, Loader } from "@datarango/ui";

export default function Page({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = use(params);
  const { on, loading } = useFlagState(FLAGS.proctoring);
  if (loading) return <Loader />;
  if (!on) return <FeatureOff />;
  return <ProctoringDecisionPage scope="personal" sessionId={sessionId} />;
}
