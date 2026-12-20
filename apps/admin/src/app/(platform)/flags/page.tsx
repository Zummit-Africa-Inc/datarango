"use client";

import { Flag, Pencil, Trash2, X } from "lucide-react";
import { useMemo, useState } from "react";

import { useStaffPermission } from "@datarango/auth";
import {
  Badge,
  Button,
  DataTable,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  PageLayout,
  Skeleton,
  TabList,
  Switch,
  Textarea,
  createColumns,
  useClientPage,
  type Column,
} from "@datarango/ui";

import { ExportButton } from "@/components/export-button";
import { ChangeHistory } from "@/components/change-history";
import { Field } from "@/components/form";
import { Notice, SearchBox, formatDate, useDebounced } from "@/components/people-ui";
import {
  flagReach,
  useCreateFlag,
  useDeleteFlag,
  useFeatureFlags,
  useUpdateFlag,
  type FeatureFlag,
  type FlagOrg,
} from "@/hooks/flags";
import { usePlatformOrgs } from "@/hooks/operations";

const KEY = /^[a-z0-9][a-z0-9._-]{1,79}$/;

/**
 * Feature flags: switch features on without a deploy, for a percentage of
 * people or for chosen organizations, and off for organizations that should
 * not have a feature. Flags can be added, changed and deleted. Apps read the flags on for their user
 * from GET /flags.
 */
export default function FeatureFlagsPage() {
  const canView = useStaffPermission("flags:features:view");

  return (
    <PageLayout
      title="Feature Flags"
      subtitle="Turn features on gradually, or for chosen organizations, without a release."
      actions={
        canView ? [<ExportButton key="export" path="/staff/flags" name="feature-flags" />] : []
      }
    >
      {canView ? (
        <Flags />
      ) : (
        <Notice title="You can't see feature flags" body="This needs flags:features:view." />
      )}
    </PageLayout>
  );
}

const Flags = () => {
  const canManage = useStaffPermission("flags:features:manage");
  const { data, isLoading } = useFeatureFlags();
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<FeatureFlag | null>(null);
  const [deleting, setDeleting] = useState<FeatureFlag | null>(null);
  const [tab, setTab] = useState<"flags" | "changes">("flags");
  const flags = useMemo(() => data?.flags ?? [], [data]);
  const paged = useClientPage(flags);
  const columns = useMemo(
    () =>
      createColumns<FeatureFlag>({
        columns: [
          {
            id: "flag",
            header: "Flag",
            cell: ({ row: { original: f } }) => (
              <div className="min-w-56">
                <span className="text-foreground block font-medium">{f.name}</span>
                <span className="text-muted-foreground block font-mono text-xs">{f.key}</span>
                {f.description && (
                  <span className="text-muted-foreground line-clamp-2 block max-w-sm text-xs whitespace-normal">
                    {f.description}
                  </span>
                )}
              </div>
            ),
          },
          {
            id: "state",
            header: "State",
            cell: ({ row: { original: f } }) => (
              <div>
                <Badge tone={f.enabled ? "success" : "neutral"}>{f.enabled ? "On" : "Off"}</Badge>
                <span className="text-muted-foreground mt-1 block text-xs">{flagReach(f)}</span>
              </div>
            ),
          },
          {
            id: "rollout",
            header: "Rollout",
            cell: ({ row: { original: f } }) => (
              <div className="min-w-32">
                <div className="bg-muted h-1.5 w-24 overflow-hidden rounded-full">
                  <div
                    className="bg-primary h-full"
                    style={{ width: `${f.enabled ? f.rolloutPercent : 0}%` }}
                  />
                </div>
                <span className="mono-data text-xs">{f.rolloutPercent}%</span>
              </div>
            ),
          },
          {
            id: "orgs",
            header: "Organizations",
            cell: ({ row: { original: f } }) =>
              f.orgs.length === 0 && f.excludedOrgs.length === 0 ? (
                <span className="text-muted-foreground text-sm">None</span>
              ) : (
                <div className="min-w-40 space-y-1 text-sm whitespace-normal">
                  {f.orgs.length > 0 && (
                    <span className="line-clamp-2 block">
                      <span className="text-muted-foreground text-xs">Always on: </span>
                      {orgNames(f.orgs)}
                    </span>
                  )}
                  {f.excludedOrgs.length > 0 && (
                    <span className="line-clamp-2 block">
                      <span className="text-muted-foreground text-xs">Always off: </span>
                      {orgNames(f.excludedOrgs)}
                    </span>
                  )}
                </div>
              ),
          },
          {
            id: "changed",
            header: "Changed",
            cell: ({ row: { original: f } }) => (
              <span className="text-muted-foreground text-xs">
                {formatDate(f.updatedAt)}
                {f.updatedBy && <span className="block">by {f.updatedBy}</span>}
              </span>
            ),
          },
        ] satisfies Column<FeatureFlag>[],
        actions: canManage
          ? (f) => [
              { label: "Change", icon: Pencil, onClick: () => setEditing(f) },
              {
                label: "Delete",
                icon: Trash2,
                variant: "destructive",
                onClick: () => setDeleting(f),
              },
            ]
          : undefined,
        onRowClick: canManage ? (row) => setEditing(row.original) : undefined,
      }),
    [canManage],
  );

  const changes = data?.history ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <TabList
          activeTab={tab}
          onTabChange={(v) => setTab(v as "flags" | "changes")}
          tabs={[
            { value: "flags", label: `Flags (${flags.length})` },
            { value: "changes", label: "Changes" },
          ]}
        />
        {canManage && tab === "flags" && (
          <Button size="sm" onClick={() => setCreating(true)}>
            New flag
          </Button>
        )}
      </div>

      {tab === "changes" ? (
        changes.length === 0 ? (
          <Notice
            icon={<Flag className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />}
            title="No changes yet"
            body="Every created, changed or deleted flag is listed here with its reason."
          />
        ) : (
          <section className="border-border bg-card overflow-x-auto rounded-xs border p-4">
            <ChangeHistory
              subjectLabel="Flag"
              entries={changes.map((h) => ({ ...h, subject: h.flagKey, by: h.actor }))}
            />
          </section>
        )
      ) : isLoading ? (
        <Skeleton skeleton="table" rows={5} columns={5} />
      ) : flags.length === 0 ? (
        <Notice
          icon={<Flag className="text-muted-foreground mx-auto size-8" strokeWidth={1.5} />}
          title="No flags yet"
          body="A flag lets a feature ship switched off, then reach people a step at a time."
        />
      ) : (
        <DataTable columns={columns} data={paged.rows} {...paged.table} />
      )}

      {creating && <CreateFlag onClose={() => setCreating(false)} />}
      {editing && (
        <EditFlag
          key={editing.id}
          flag={editing}
          onClose={() => setEditing(null)}
          onDelete={() => {
            setDeleting(editing);
            setEditing(null);
          }}
        />
      )}
      {deleting && (
        <DeleteFlag key={deleting.id} flag={deleting} onClose={() => setDeleting(null)} />
      )}
    </div>
  );
};

const orgNames = (orgs: FlagOrg[]) => orgs.map((o) => o.name ?? o.id.slice(0, 8)).join(", ");

const CreateFlag = ({ onClose }: { onClose: () => void }) => {
  const create = useCreateFlag();
  const [key, setKey] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [reason, setReason] = useState("");
  const valid = KEY.test(key) && name.trim().length > 0 && reason.trim().length >= 3;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>New feature flag</DialogTitle>
          <DialogDescription>It starts off. Turn it on from the list.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" htmlFor="flag-name">
            <Input id="flag-name" value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field
            label="Key"
            htmlFor="flag-key"
            hint="What the code checks, e.g. notebooks.gpu. Can't change later."
          >
            <Input
              id="flag-key"
              className="font-mono"
              value={key}
              onChange={(e) => setKey(e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, ""))}
            />
          </Field>
          <Field label="Description" htmlFor="flag-description" span="full">
            <Textarea
              id="flag-description"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </Field>
          <Field label="Reason" htmlFor="flag-reason" span="full">
            <Input id="flag-reason" value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!valid || create.isPending}
            onClick={() =>
              create.mutate(
                {
                  key,
                  name: name.trim(),
                  description: description.trim() || null,
                  reason: reason.trim(),
                },
                { onSuccess: onClose },
              )
            }
          >
            Create flag
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

/** The chosen organizations as removable chips, with a search to add more. */
const OrgPicker = ({
  id,
  orgs,
  onAdd,
  onRemove,
}: {
  id: string;
  orgs: FlagOrg[];
  onAdd: (org: FlagOrg) => void;
  onRemove: (id: string) => void;
}) => {
  const [search, setSearch] = useState("");
  const query = useDebounced(search.trim());
  const { data: found } = usePlatformOrgs({ query, pageSize: 8, enabled: query.length >= 2 });
  const chosen = new Set(orgs.map((o) => o.id));
  const matches = (found?.items ?? []).filter((o) => !chosen.has(o.id));

  return (
    <div id={id} className="space-y-2">
      {orgs.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {orgs.map((o) => (
            <Badge key={o.id} tone="neutral" className="gap-1">
              {o.name ?? o.id.slice(0, 8)}
              <button
                type="button"
                aria-label={`Remove ${o.name ?? "organization"}`}
                onClick={() => onRemove(o.id)}
              >
                <X className="size-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}
      <SearchBox
        label="Find an organization"
        placeholder="Search organizations"
        value={search}
        onChange={setSearch}
      />
      {query.length >= 2 && (
        <div className="border-border divide-border divide-y rounded-xs border">
          {matches.map((o) => (
            <button
              key={o.id}
              type="button"
              className="hover:bg-muted block w-full px-3 py-2 text-left text-sm"
              onClick={() => {
                onAdd({ id: o.id, name: o.name });
                setSearch("");
              }}
            >
              {o.name}
              <span className="text-muted-foreground ml-2 font-mono text-xs">{o.slug}</span>
            </button>
          ))}
          {found && matches.length === 0 && (
            <p className="text-muted-foreground px-3 py-2 text-sm">No matches.</p>
          )}
        </div>
      )}
    </div>
  );
};

const DeleteFlag = ({ flag, onClose }: { flag: FeatureFlag; onClose: () => void }) => {
  const remove = useDeleteFlag();
  const [reason, setReason] = useState("");

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Delete {flag.name}?</DialogTitle>
          <DialogDescription className="font-mono">{flag.key}</DialogDescription>
        </DialogHeader>
        <p className="text-sm">
          {flag.enabled
            ? `This flag is on (${flagReach(flag).toLowerCase()}). Deleting it turns the feature off for everyone straight away, wherever the code still checks this key.`
            : "This flag is off, so nobody loses anything. Code that still checks this key keeps reading it as off."}{" "}
          Its changes stay in the history below.
        </p>
        <Field label="Reason" htmlFor="delete-flag-reason" hint="Kept in the flag's changes.">
          <Input
            id="delete-flag-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </Field>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="danger"
            disabled={reason.trim().length < 3 || remove.isPending}
            onClick={() =>
              remove.mutate({ key: flag.key, reason: reason.trim() }, { onSuccess: onClose })
            }
          >
            Delete flag
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const EditFlag = ({
  flag,
  onClose,
  onDelete,
}: {
  flag: FeatureFlag;
  onClose: () => void;
  onDelete: () => void;
}) => {
  const update = useUpdateFlag();
  const [name, setName] = useState(flag.name);
  const [description, setDescription] = useState(flag.description ?? "");
  const [enabled, setEnabled] = useState(flag.enabled);
  const [rollout, setRollout] = useState(flag.rolloutPercent);
  const [orgs, setOrgs] = useState(flag.orgs);
  const [excluded, setExcluded] = useState(flag.excludedOrgs ?? []);
  const [reason, setReason] = useState("");
  const valid = name.trim().length > 0 && reason.trim().length >= 3;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{flag.name}</DialogTitle>
          <DialogDescription className="font-mono">{flag.key}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" htmlFor="edit-flag-name">
            <Input id="edit-flag-name" value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <label className="flex items-center justify-between gap-3 self-end text-sm">
            <span>
              On
              <span className="text-muted-foreground block text-xs">
                Off means off for everyone, always-on organizations included.
              </span>
            </span>
            <Switch checked={enabled} onCheckedChange={setEnabled} aria-label="Flag on" />
          </label>
          <Field label="Description" htmlFor="edit-flag-description" span="full">
            <Textarea
              id="edit-flag-description"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </Field>
          <Field
            label={`Rollout: ${rollout}% of signed-in people`}
            htmlFor="edit-flag-rollout"
            span="full"
            hint="The same people stay in as the percentage grows. 100% also covers signed-out visitors."
          >
            <input
              id="edit-flag-rollout"
              type="range"
              min={0}
              max={100}
              step={5}
              value={rollout}
              onChange={(e) => setRollout(Number(e.target.value))}
              className="accent-primary w-full"
            />
          </Field>
          <Field
            label="Always on for these organizations"
            htmlFor="edit-flag-orgs"
            span="full"
            hint="Every active member gets the flag while it's on, whatever the rollout."
          >
            <OrgPicker
              id="edit-flag-orgs"
              orgs={orgs}
              onAdd={(o) => {
                setOrgs((list) => [...list, o]);
                setExcluded((list) => list.filter((x) => x.id !== o.id));
              }}
              onRemove={(id) => setOrgs((list) => list.filter((x) => x.id !== id))}
            />
          </Field>
          <Field
            label="Always off for these organizations"
            htmlFor="edit-flag-excluded"
            span="full"
            hint="No member of these organizations gets the flag, even at 100% or if another of their organizations is always on."
          >
            <OrgPicker
              id="edit-flag-excluded"
              orgs={excluded}
              onAdd={(o) => {
                setExcluded((list) => [...list, o]);
                setOrgs((list) => list.filter((x) => x.id !== o.id));
              }}
              onRemove={(id) => setExcluded((list) => list.filter((x) => x.id !== id))}
            />
          </Field>
          <Field
            label="Reason"
            htmlFor="edit-flag-reason"
            span="full"
            hint="Kept in the flag's changes."
          >
            <Input
              id="edit-flag-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </Field>
        </div>
        <DialogFooter>
          <Button variant="ghost" className="text-danger sm:mr-auto" onClick={onDelete}>
            Delete flag
          </Button>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!valid || update.isPending}
            onClick={() =>
              update.mutate(
                {
                  key: flag.key,
                  name: name.trim(),
                  description: description.trim() || null,
                  enabled,
                  rolloutPercent: rollout,
                  orgIds: orgs.map((o) => o.id),
                  excludedOrgIds: excluded.map((o) => o.id),
                  reason: reason.trim(),
                },
                { onSuccess: onClose },
              )
            }
          >
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
