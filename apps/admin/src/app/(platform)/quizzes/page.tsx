"use client";

import { QuizzesPage } from "@datarango/course-builder/pages/quizzes-page";

import { PlatformScope } from "@/components/platform-scope";

/** Datarango's own quizzes, for platform courses' lessons and module checks. */
export default function PlatformQuizzesPage() {
  return (
    <PlatformScope>
      <QuizzesPage />
    </PlatformScope>
  );
}
