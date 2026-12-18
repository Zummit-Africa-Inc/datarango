"use client";

import { csvField, ImportMenu } from "@datarango/ui";

import { useBulkInvite } from "@/hooks/orgs";

/**
 * Invites members from a CSV of email and role. The whole file is one bulk
 * invite, which checks each line (format, duplicates, role, domain rules) and
 * says what happened to it.
 */
export const MemberImport = ({ orgId, roles }: { orgId: string; roles: string[] }) => {
  const bulk = useBulkInvite(orgId);
  const fallback = roles.includes("member") ? "member" : (roles[0] ?? "member");

  return (
    <ImportMenu
      name="members"
      columns={["email", "role"]}
      required={["email"]}
      sample={[
        ["ada@example.com", fallback],
        ["grace@example.com", fallback],
      ]}
      onImport={async (records) => {
        const invites = records.map((r) => ({
          email: csvField(r, "email"),
          role: csvField(r, "role") || fallback,
        }));
        const result = await bulk.mutateAsync({ invites });
        return {
          done: result.invited,
          failed: result.rows.flatMap((row, i) =>
            row.status === "invited" ? [] : [{ row: i + 1, reason: row.detail ?? row.status }],
          ),
        };
      }}
    />
  );
};
