"use client";

import { getApi } from "@datarango/api";
import { csvField, ImportMenu, importEach } from "@datarango/ui";

import { useStaffRoles } from "@/hooks/people";

/**
 * Invites staff from a CSV: email, display name and role names (separated by
 * ";"). Each row is one ordinary invite, so the same checks and emails apply.
 */
export const StaffImport = ({ onDone }: { onDone: () => void }) => {
  const { data: roles } = useStaffRoles();

  return (
    <ImportMenu
      name="staff"
      columns={["email", "displayName", "roles"]}
      required={["email", "displayName"]}
      sample={[
        ["ada@example.com", "Ada Lovelace", "Support"],
        ["grace@example.com", "Grace Hopper", "Support; Content reviewer"],
      ]}
      maxRows={100}
      onImport={async (records) => {
        const byName = new Map((roles ?? []).map((r) => [r.name.trim().toLowerCase(), r.id]));
        const outcome = await importEach(records, async (record) => {
          const email = csvField(record, "email");
          const displayName = csvField(record, "displayName");
          if (!email || !displayName) throw new Error("Email and display name are required.");
          const names = csvField(record, "roles")
            .split(/[;|]/)
            .map((n) => n.trim())
            .filter(Boolean);
          const unknown = names.filter((n) => !byName.has(n.toLowerCase()));
          if (unknown.length) throw new Error(`No role named ${unknown.join(", ")}.`);
          await getApi().post("/staff/accounts", {
            email,
            displayName,
            roleIds: names.map((n) => byName.get(n.toLowerCase())),
          });
        });
        onDone();
        return outcome;
      }}
    />
  );
};
