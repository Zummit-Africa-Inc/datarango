"use client";

import { QuizPage } from "@datarango/course-builder/pages/quiz-page";

import { PlatformScope } from "@/components/platform-scope";

export default function PlatformQuizPage() {
  return (
    <PlatformScope>
      <QuizPage />
    </PlatformScope>
  );
}
