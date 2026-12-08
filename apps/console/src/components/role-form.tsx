"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { Button, Checkbox, Input } from "@datarango/ui";

import { Field, FormSection } from "@/components/console-ui";
import {
  permissionGroup,
  permissionLabel,
  useCreateRole,
  useUpdateRole,
  type OrgRole,
} from "@/hooks/orgs";

const BUILT_IN = ["owner", "admin", "manager", "instructor", "member"];

/** Permissions grouped by their namespace (`org.<group>.<action>`). */
export const byGroup = (permissions: string[]) => {
  const groups = new Map<string, string[]>();
  for (const permission of permissions) {
    const group = permissionGroup(permission);
    groups.set(group, [...(groups.get(group) ?? []), permission]);
  }
  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b));
};

export const groupTitle = (group: string) => group.charAt(0).toUpperCase() + group.slice(1);

/**
 * Create or edit a custom role: a name, then permissions grouped by area,
 * each area in its own card with a select-all.
 */
export const RoleForm = ({
  orgId,
  catalog,
  existing,
}: {
  orgId: string;
  catalog: string[];
  existing?: OrgRole;
}) => {
  const router = useRouter();
  const create = useCreateRole(orgId);
  const update = useUpdateRole(orgId);

  const [name, setName] = useState(existing?.name ?? "");
  const [selected, setSelected] = useState<Set<string>>(new Set(existing?.permissions ?? []));
  const groups = useMemo(() => byGroup(catalog), [catalog]);

  const clash = BUILT_IN.includes(name.trim().toLowerCase());
  const valid = name.trim().length > 0 && !clash;
  const pending = create.isPending || update.isPending;

  const setMany = (permissions: string[], on: boolean) =>
    setSelected((current) => {
      const next = new Set(current);
      for (const p of permissions) {
        if (on) next.add(p);
        else next.delete(p);
      }
      return next;
    });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    const payload = { name: name.trim(), permissions: [...selected] };
    const done = { onSuccess: () => router.push("/roles") };
    if (existing) update.mutate({ roleId: existing.id, ...payload }, done);
    else create.mutate(payload, done);
  };

  return (
    <form onSubmit={submit} className="space-y-6">
      <FormSection title="Role" description="What members see next to their name.">
        <Field
          label="Name"
          htmlFor="role-name"
          hint={clash ? "That's a built-in role's name. Choose another." : undefined}
        >
          <Input
            id="role-name"
            autoFocus
            value={name}
            placeholder="Training coordinator"
            onChange={(e) => setName(e.target.value)}
            aria-invalid={clash || undefined}
          />
        </Field>
      </FormSection>

      <div className="grid gap-4 lg:grid-cols-2">
        {groups.map(([group, permissions]) => {
          const all = permissions.every((p) => selected.has(p));
          return (
            <FormSection
              key={group}
              title={groupTitle(group)}
              cols={1}
              action={
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setMany(permissions, !all)}
                >
                  {all ? "Clear" : "Select all"}
                </Button>
              }
            >
              <ul className="space-y-2.5">
                {permissions.map((permission) => (
                  <li key={permission} className="flex items-start gap-2.5">
                    <Checkbox
                      id={`perm-${permission}`}
                      className="mt-0.5"
                      checked={selected.has(permission)}
                      onCheckedChange={(on) => setMany([permission], on === true)}
                    />
                    <label htmlFor={`perm-${permission}`} className="text-sm">
                      <span className="text-ink block">{permissionLabel(permission)}</span>
                      <span className="text-muted-foreground block font-mono text-xs">
                        {permission}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </FormSection>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2">
        <span className="text-muted-foreground mr-auto text-sm">
          {selected.size} of {catalog.length} permissions. Nothing else is implied.
        </span>
        <Button type="button" variant="ghost" onClick={() => router.push("/roles")}>
          Cancel
        </Button>
        <Button type="submit" disabled={!valid || pending}>
          {pending ? "Saving…" : existing ? "Save role" : "Create role"}
        </Button>
      </div>
    </form>
  );
};
