"use client";

import { useMemo } from "react";

import { usePermissionSomewhere } from "@datarango/auth";

import { useDiscoverCourses, useOrgCourses } from "@/hooks/learning";

/**
 * Course id → title for the courses an org can assign: its own, plus the
 * published catalogue. Assignment rows carry only ids.
 */
export const useCourseTitles = (orgId: string | null) => {
  // Both hooks always run; `||` would skip the second one on some renders.
  const canAssign = usePermissionSomewhere("org.courses.assign");
  const canManage = usePermissionSomewhere("org.courses.manage");
  const { data: own } = useOrgCourses(canAssign || canManage ? orgId : null);
  const { data: catalogue } = useDiscoverCourses({ pageSize: 100 });

  return useMemo(
    () =>
      new Map([...(catalogue?.courses ?? []), ...(own?.courses ?? [])].map((c) => [c.id, c.title])),
    [own, catalogue],
  );
};
