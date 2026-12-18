"use client";

import { CourseBuilderPage } from "@datarango/course-builder/pages/course-builder-page";

import { PlatformScope } from "@/components/platform-scope";

/** The course builder studio and console use, on Datarango's own courses. */
export default function EditPlatformCoursePage() {
  return (
    <PlatformScope>
      <CourseBuilderPage />
    </PlatformScope>
  );
}
