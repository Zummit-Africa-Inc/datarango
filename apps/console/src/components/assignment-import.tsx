"use client";

import { csvField, ImportMenu, type ImportOutcome } from "@datarango/ui";

import { useAssignCourse, useOrgCourses } from "@/hooks/learning";
import { useOrgMembers } from "@/hooks/orgs";

/**
 * Assigns courses from a CSV of member email and course (its id, slug or
 * title). Rows are grouped per course into ordinary assignments, so the
 * server's own checks apply; a row whose person or course isn't found is
 * reported and skipped.
 */
export const AssignmentImport = ({ orgId }: { orgId: string }) => {
  const { data: members } = useOrgMembers(orgId);
  const { data: courses } = useOrgCourses(orgId, { status: "published" });
  const assign = useAssignCourse(orgId);
  const example = courses?.courses[0]?.slug ?? "course-slug";

  return (
    <ImportMenu
      name="assignments"
      columns={["email", "course"]}
      sample={[
        ["ada@example.com", example],
        ["grace@example.com", example],
      ]}
      onImport={async (records) => {
        const people = new Map(
          (members ?? [])
            .filter((m) => m.active && m.email)
            .map((m) => [m.email!.trim().toLowerCase(), m.userId]),
        );
        const catalog = courses?.courses ?? [];
        const findCourse = (value: string) => {
          const v = value.trim().toLowerCase();
          return catalog.find(
            (c) => c.id === v || c.slug.toLowerCase() === v || c.title.trim().toLowerCase() === v,
          );
        };

        const failed: ImportOutcome["failed"] = [];
        const groups = new Map<string, { userIds: string[]; rows: number[] }>();
        records.forEach((record, i) => {
          const row = i + 1;
          const email = csvField(record, "email").toLowerCase();
          const userId = people.get(email);
          if (!userId) {
            failed.push({ row, reason: `${email || "(no email)"} isn't a member.` });
            return;
          }
          const course = findCourse(csvField(record, "course"));
          if (!course) {
            failed.push({ row, reason: `No published course "${csvField(record, "course")}".` });
            return;
          }
          const group = groups.get(course.id) ?? { userIds: [], rows: [] };
          if (!group.userIds.includes(userId)) group.userIds.push(userId);
          group.rows.push(row);
          groups.set(course.id, group);
        });

        let done = 0;
        for (const [courseId, group] of groups) {
          try {
            await assign.mutateAsync({ courseId, userIds: group.userIds });
            done += group.rows.length;
          } catch (error) {
            const reason = error instanceof Error ? error.message : String(error);
            group.rows.forEach((row) => failed.push({ row, reason }));
          }
        }

        failed.sort((a, b) => a.row - b.row);
        return { done, failed };
      }}
    />
  );
};
