"use client";

import { getApi } from "@datarango/api";
import { csvField, ImportMenu } from "@datarango/ui";

interface InviteResult {
  invited: number;
  rows: { email: string; status: "invited" | "skipped" | "error"; detail: string | null }[];
}

/**
 * Invites learners to sign up from a CSV of email and (optional) name. The
 * file is one request; the server checks each line and emails a sign-up link
 * to everyone who doesn't have an account yet.
 */
export const UserImport = ({ onDone }: { onDone?: () => void }) => (
  <ImportMenu
    name="learners"
    columns={["email", "name"]}
    required={["email"]}
    sample={[
      ["ada@example.com", "Ada Lovelace"],
      ["grace@example.com", ""],
    ]}
    onImport={async (records) => {
      const result = await getApi().post<InviteResult>("/staff/users/invite", {
        invites: records.map((r) => ({
          email: csvField(r, "email"),
          name: csvField(r, "name") || null,
        })),
      });
      onDone?.();
      return {
        done: result.invited,
        failed: result.rows.flatMap((row, i) =>
          row.status === "invited" ? [] : [{ row: i + 1, reason: row.detail ?? row.status }],
        ),
      };
    }}
  />
);
