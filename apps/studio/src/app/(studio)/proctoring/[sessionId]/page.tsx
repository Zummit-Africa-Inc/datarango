"use client";

import { use } from "react";

import { ProctoringDecisionPage } from "@datarango/course-builder/pages/proctoring-decision-page";

export default function Page({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = use(params);
  return <ProctoringDecisionPage scope="personal" sessionId={sessionId} />;
}
