"use client";

import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import {
  Badge,
  Button,
  Checkbox,
  Input,
  MultiSelect,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tabs,
  TabsList,
  TabsTrigger,
  Textarea,
} from "@datarango/ui";

import { Field, FormSection } from "@/components/console-ui";
import { byGroup, groupTitle } from "@/components/role-form";
import { useCourseTitles } from "@/hooks/course-titles";
import { permissionLabel } from "@/hooks/orgs";
import {
  COURSE_PREFIX,
  COURSE_SCOPED_ACTIONS,
  useCreatePolicy,
  useUpdatePolicy,
  type OrgPolicy,
  type PolicyEffect,
  type PolicyStatement,
} from "@/hooks/policies";

const MAX_STATEMENTS = 20;

const blankStatement = (): PolicyStatement => ({ effect: "allow", actions: [], resources: ["*"] });

/** `*` and `org.<area>.*` against the catalog, like the server does. */
export const expandAction = (action: string, catalog: string[]) =>
  action === "*"
    ? catalog
    : action.endsWith(".*")
      ? catalog.filter((p) => p.startsWith(action.slice(0, -1)))
      : catalog.includes(action)
        ? [action]
        : [];

/** In the editor an empty list means "specific courses, none picked yet". */
const isOrgWide = (s: PolicyStatement) => s.resources.includes("*");

const canScopeToCourses = (s: PolicyStatement, catalog: string[]) => {
  const expanded = s.actions.flatMap((a) => expandAction(a, catalog));
  return expanded.length > 0 && expanded.every((a) => COURSE_SCOPED_ACTIONS.includes(a));
};

/** The first problem with the document, or null. Mirrors the server's checks. */
const problemWith = (statements: PolicyStatement[], catalog: string[]): string | null => {
  if (statements.length === 0) return "Add at least one statement.";
  if (statements.length > MAX_STATEMENTS) return `At most ${MAX_STATEMENTS} statements.`;
  for (const [i, s] of statements.entries()) {
    const where = `Statement ${i + 1}`;
    if (s.effect !== "allow" && s.effect !== "deny")
      return `${where}: effect must be "allow" or "deny".`;
    if (s.actions.length === 0) return `${where}: choose at least one action.`;
    const unknown = s.actions.find((a) => expandAction(a, catalog).length === 0);
    if (unknown) return `${where}: unknown action "${unknown}".`;
    if (isOrgWide(s)) {
      if (s.resources.length > 1) return `${where}: "*" can't be combined with courses.`;
      continue;
    }
    if (s.resources.length === 0) return `${where}: choose at least one course.`;
    const bad = s.resources.find(
      (r) =>
        !r.startsWith(COURSE_PREFIX) || !/^[0-9a-f-]{36}$/i.test(r.slice(COURSE_PREFIX.length)),
    );
    if (bad) return `${where}: resource "${bad}" must be "*" or "course:<id>".`;
    if (!canScopeToCourses(s, catalog))
      return `${where}: only course, assignment and report actions can be limited to courses.`;
  }
  return null;
};

/** Parses the JSON tab. Accepts `{ statements: [...] }` or a bare array. */
const parseDocument = (text: string): PolicyStatement[] | string => {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (e) {
    return `Not valid JSON: ${(e as Error).message}`;
  }
  const list = Array.isArray(value)
    ? value
    : (value as { statements?: unknown } | null)?.statements;
  if (!Array.isArray(list)) return 'Expected { "statements": [ ... ] }.';
  const out: PolicyStatement[] = [];
  for (const [i, raw] of list.entries()) {
    const s = raw as Partial<Record<keyof PolicyStatement, unknown>>;
    const strings = (v: unknown) =>
      Array.isArray(v) && v.every((x) => typeof x === "string") ? (v as string[]) : null;
    const actions = strings(s.actions);
    const resources = s.resources === undefined ? ["*"] : strings(s.resources);
    if (typeof s.effect !== "string" || !actions || !resources)
      return `Statement ${i + 1}: needs "effect", "actions" (strings) and optional "resources" (strings).`;
    out.push({
      effect: s.effect.trim().toLowerCase() as PolicyEffect,
      actions,
      resources: resources.length === 0 ? ["*"] : resources,
    });
  }
  return out;
};

const toJson = (statements: PolicyStatement[]) => JSON.stringify({ statements }, null, 2);

/**
 * Create or edit an access policy. The visual editor and the JSON view edit
 * the same document; switching tabs converts between them.
 */
export const PolicyEditor = ({
  orgId,
  catalog,
  existing,
}: {
  orgId: string;
  catalog: string[];
  existing?: OrgPolicy;
}) => {
  const router = useRouter();
  const create = useCreatePolicy(orgId);
  const update = useUpdatePolicy(orgId);
  const titles = useCourseTitles(orgId);

  const [name, setName] = useState(existing?.name ?? "");
  const [description, setDescription] = useState(existing?.description ?? "");
  const [statements, setStatements] = useState<PolicyStatement[]>(
    existing?.statements.length ? existing.statements : [blankStatement()],
  );
  const [mode, setMode] = useState<"visual" | "json">("visual");
  const [json, setJson] = useState("");
  const [jsonError, setJsonError] = useState<string | null>(null);

  const courseOptions = useMemo(
    () =>
      [...titles.entries()]
        .map(([id, title]) => ({ value: `${COURSE_PREFIX}${id}`, label: title }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [titles],
  );

  const switchMode = (next: string) => {
    if (next === mode) return;
    if (next === "json") {
      setJson(toJson(statements));
      setJsonError(null);
      setMode("json");
      return;
    }
    const parsed = parseDocument(json);
    if (typeof parsed === "string") {
      setJsonError(parsed);
      return;
    }
    setStatements(parsed);
    setMode("visual");
  };

  const current = (): PolicyStatement[] | string =>
    mode === "json" ? parseDocument(json) : statements;
  const doc = current();
  const problem = typeof doc === "string" ? doc : problemWith(doc, catalog);
  const nameOk = name.trim().length >= 2 && name.trim().length <= 80;
  const pending = create.isPending || update.isPending;

  const patch = (index: number, next: Partial<PolicyStatement>) =>
    setStatements((list) => list.map((s, i) => (i === index ? { ...s, ...next } : s)));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (typeof doc === "string" || problem || !nameOk) return;
    const payload = {
      name: name.trim(),
      description: description.trim() || null,
      statements: doc,
    };
    if (existing) {
      update.mutate({ policyId: existing.id, ...payload });
    } else {
      create.mutate(payload, { onSuccess: (p) => router.push(`/policies/${p.id}`) });
    }
  };

  return (
    <form onSubmit={submit} className="space-y-6">
      <FormSection title="Policy" description="A name people will recognize when attaching it.">
        <Field label="Name" htmlFor="policy-name">
          <Input
            id="policy-name"
            autoFocus={!existing}
            value={name}
            maxLength={80}
            placeholder="Course editors: data track"
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <Field label="Description" htmlFor="policy-description" hint="Optional.">
          <Input
            id="policy-description"
            value={description}
            maxLength={500}
            placeholder="Can edit and report on the data track courses only"
            onChange={(e) => setDescription(e.target.value)}
          />
        </Field>
      </FormSection>

      <FormSection
        title="Statements"
        cols={1}
        description="Each statement allows or denies actions, across the organization or on chosen courses. A deny always wins, and owners are never affected."
        action={
          <Tabs value={mode} onValueChange={switchMode}>
            <TabsList>
              <TabsTrigger value="visual">Visual</TabsTrigger>
              <TabsTrigger value="json">JSON</TabsTrigger>
            </TabsList>
          </Tabs>
        }
      >
        {mode === "json" ? (
          <div className="space-y-2">
            <Textarea
              aria-label="Policy document"
              className="min-h-80 font-mono text-xs"
              spellCheck={false}
              value={json}
              onChange={(e) => {
                setJson(e.target.value);
                setJsonError(null);
              }}
            />
            <p className="text-muted-foreground text-xs">
              Actions: a permission such as <code>org.reports.view</code>, an area wildcard such as{" "}
              <code>org.billing.*</code>, or <code>*</code>. Resources: <code>*</code> or{" "}
              <code>course:&lt;id&gt;</code>.
            </p>
            {jsonError && <p className="text-danger text-sm">{jsonError}</p>}
          </div>
        ) : (
          <div className="space-y-4">
            {statements.map((s, i) => (
              <StatementCard
                key={i}
                index={i}
                statement={s}
                catalog={catalog}
                courseOptions={courseOptions}
                onChange={(next) => patch(i, next)}
                onRemove={
                  statements.length > 1
                    ? () => setStatements((list) => list.filter((_, j) => j !== i))
                    : undefined
                }
              />
            ))}
            <Button
              type="button"
              variant="outline"
              disabled={statements.length >= MAX_STATEMENTS}
              onClick={() => setStatements((list) => [...list, blankStatement()])}
            >
              <Plus className="size-4" /> Add statement
            </Button>
          </div>
        )}
      </FormSection>

      <div className="flex flex-wrap items-center justify-end gap-2">
        <span className="text-muted-foreground mr-auto text-sm">
          {!nameOk
            ? "Give the policy a name of 2 to 80 characters."
            : (problem ?? "Ready to save.")}
        </span>
        <Button type="button" variant="ghost" onClick={() => router.push("/policies")}>
          {existing ? "Back" : "Cancel"}
        </Button>
        <Button type="submit" disabled={!nameOk || !!problem || pending}>
          {pending ? "Saving…" : existing ? "Save policy" : "Create policy"}
        </Button>
      </div>
    </form>
  );
};

const StatementCard = ({
  index,
  statement,
  catalog,
  courseOptions,
  onChange,
  onRemove,
}: {
  index: number;
  statement: PolicyStatement;
  catalog: string[];
  courseOptions: { value: string; label: string }[];
  onChange: (next: Partial<PolicyStatement>) => void;
  onRemove?: () => void;
}) => {
  const groups = useMemo(() => byGroup(catalog), [catalog]);
  const all = statement.actions.includes("*");
  const selected = new Set(statement.actions);
  const orgWide = isOrgWide(statement);
  const scopable = canScopeToCourses(statement, catalog);

  const setActions = (actions: string[]) => {
    const next: Partial<PolicyStatement> = { actions };
    // Course limits only make sense for course actions; fall back to org-wide.
    if (!orgWide && !canScopeToCourses({ ...statement, actions }, catalog)) next.resources = ["*"];
    onChange(next);
  };

  const toggle = (action: string, on: boolean) => {
    const next = new Set(statement.actions);
    if (on) next.add(action);
    else next.delete(action);
    setActions([...next]);
  };

  const toggleArea = (group: string, permissions: string[], on: boolean) => {
    const wildcard = `org.${group}.*`;
    const next = new Set(
      statement.actions.filter((a) => !permissions.includes(a) && a !== wildcard),
    );
    if (on) next.add(wildcard);
    setActions([...next]);
  };

  return (
    <div className="border-hairline rounded-xs border p-4">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <span className="text-ink text-sm font-medium">Statement {index + 1}</span>
        <Select
          value={statement.effect}
          onValueChange={(v) => onChange({ effect: v as PolicyEffect })}
        >
          <SelectTrigger className="w-32" aria-label={`Statement ${index + 1} effect`}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="allow">Allow</SelectItem>
            <SelectItem value="deny">Deny</SelectItem>
          </SelectContent>
        </Select>
        <Badge tone={statement.effect === "deny" ? "danger" : "success"} appearance="soft">
          {statement.effect === "deny" ? "Removes access" : "Adds access"}
        </Badge>
        {onRemove && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="ml-auto"
            onClick={onRemove}
            aria-label={`Remove statement ${index + 1}`}
          >
            <Trash2 className="size-4" />
          </Button>
        )}
      </div>

      <p className="text-muted-foreground mb-2 text-xs font-medium uppercase">Actions</p>
      <label className="mb-3 flex items-center gap-2 text-sm">
        <Checkbox checked={all} onCheckedChange={(on) => setActions(on === true ? ["*"] : [])} />
        <span className="text-ink">Every permission</span>
        <code className="text-muted-foreground text-xs">*</code>
      </label>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {groups.map(([group, permissions]) => {
          const wildcard = `org.${group}.*`;
          const areaOn = all || selected.has(wildcard);
          return (
            <div key={group}>
              <label className="mb-1.5 flex items-center gap-2 text-sm">
                <Checkbox
                  disabled={all}
                  checked={areaOn}
                  onCheckedChange={(on) => toggleArea(group, permissions, on === true)}
                />
                <span className="text-ink font-medium">{groupTitle(group)}</span>
                <code className="text-muted-foreground text-xs">{wildcard}</code>
              </label>
              <ul className="ml-6 space-y-1.5">
                {permissions.map((p) => (
                  <li key={p}>
                    <label className="flex items-start gap-2 text-sm">
                      <Checkbox
                        className="mt-0.5"
                        disabled={areaOn}
                        checked={areaOn || selected.has(p)}
                        onCheckedChange={(on) => toggle(p, on === true)}
                      />
                      <span>
                        <span className="text-ink block">{permissionLabel(p)}</span>
                        <span className="text-muted-foreground block font-mono text-xs">{p}</span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      <p className="text-muted-foreground mt-5 mb-2 text-xs font-medium uppercase">Applies to</p>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant={orgWide ? "soft" : "outline"}
          aria-pressed={orgWide}
          onClick={() => onChange({ resources: ["*"] })}
        >
          The whole organization
        </Button>
        <Button
          type="button"
          size="sm"
          variant={!orgWide ? "soft" : "outline"}
          aria-pressed={!orgWide}
          disabled={!scopable}
          title={
            scopable
              ? undefined
              : "Only course, assignment and report actions can be limited to courses"
          }
          onClick={() => onChange({ resources: [] as string[] })}
        >
          Specific courses
        </Button>
      </div>
      {!scopable && statement.actions.length > 0 && (
        <p className="text-muted-foreground mt-2 text-xs">
          To limit a statement to courses, choose only course, assignment or report actions.
        </p>
      )}
      {!orgWide && (
        <div className="mt-3 max-w-xl">
          <MultiSelect
            label="Courses"
            placeholder="Choose courses"
            searchPlaceholder="Search courses…"
            options={courseOptions}
            value={statement.resources.filter((r) => r !== "*")}
            onChange={(resources) => onChange({ resources })}
          />
        </div>
      )}
    </div>
  );
};
