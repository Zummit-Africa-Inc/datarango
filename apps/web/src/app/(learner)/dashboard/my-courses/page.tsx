"use client";

import { Suspense } from "react";

import { CourseCatalogue } from "@/components/learning/course-catalogue";
import { Skeleton } from "@datarango/ui";

export default function MyCoursesPage() {
  return (
    <Suspense fallback={<Skeleton skeleton="list" count={6} />}>
      <CourseCatalogue defaultTab="in-progress" />
    </Suspense>
  );
}
