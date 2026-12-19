"use client";

import { useTranslations } from "next-intl";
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
  TabList,
  Textarea,
} from "@datarango/ui";

import { Field, FormSection } from "@/components/console-ui";
import { byGroup } from "@/components/role-form";
import { useCourseTitles } from "@/hooks/course-titles";
import { useGroupTitle, usePermissionLabel } from "@/hooks/orgs";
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
/** What is wrong with a policy document: a dictionary key and its values. */
type Problem = { key: string; values?: Record<string, string | number> };

const problemWith = (statements: PolicyStatement[], catalog: string[]): Problem | null => {
  if (statements.length === 0) return { key: "none" };
  if (statements.length > MAX_STATEMENTS)
    return { key: "tooMany", values: { max: MAX_STATEMENTS } };
  for (const [i, s] of statements.entries()) {
    const n = i + 1;
    if (s.effect !== "allow" && s.effect !== "deny") return { key: "effect", values: { n } };
    if (s.actions.length === 0) return { key: "noActions", values: { n } };
    const unknown = s.actions.find((a) => expandAction(a, catalog).length === 0);
    if (unknown) return { key: "unknownAction", values: { n, action: unknown } };
    if (isOrgWide(s)) {
      if (s.resources.length > 1) return { key: "starWithCourses", values: { n } };
      continue;
    }
    if (s.resources.length === 0) return { key: "noCourses", values: { n } };
    const bad = s.resources.find(
      (r) =>
        !r.startsWith(COURSE_PREFIX) || !/^[0-9a-f-]{36}$/i.test(r.slice(COURSE_PREFIX.length)),
    );
    if (bad) return { key: "badResource", values: { n, resource: bad } };
    if (!canScopeToCourses(s, catalog)) return { key: "notScopable", values: { n } };
  }
  return null;
};

const isProblem = (value: PolicyStatement[] | Problem): value is Problem => !Array.isArray(value);

const parseDocument = (text: string): PolicyStatement[] | Problem => {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (e) {
    return { key: "invalidJson", values: { detail: (e as Error).message } };
  }
  const list = Array.isArray(value)
    ? value
    : (value as { statements?: unknown } | null)?.statements;
  if (!Array.isArray(list)) return { key: "shape" };
  const out: PolicyStatement[] = [];
  for (const [i, raw] of list.entries()) {
    const s = raw as Partial<Record<keyof PolicyStatement, unknown>>;
    const strings = (v: unknown) =>
      Array.isArray(v) && v.every((x) => typeof x === "string") ? (v as string[]) : null;
    const actions = strings(s.actions);
    const resources = s.resources === undefined ? ["*"] : strings(s.resources);
    if (typeof s.effect !== "string" || !actions || !resources)
      return { key: "statementShape", values: { n: i + 1 } };
    out.push({
      effect: s.effect.trim().toLowerCase() as PolicyEffect,
      actions,
      resources: resources.length === 0 ? ["*"] : resources,
    });
  }
  return out;
};

const EXAMPLE_PERMISSION = "org.reports.view";
const EXAMPLE_AREA = "org.billing.*";
const EXAMPLE_COURSE = "course:<id>";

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
  const t = useTranslations("console.policyEditor");
  const tp = useTranslations("console.policyEditor.problem");
  const tc = useTranslations("console.common");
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
  const [jsonError, setJsonError] = useState<Problem | null>(null);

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
    if (isProblem(parsed)) {
      setJsonError(parsed);
      return;
    }
    setStatements(parsed);
    setMode("visual");
  };

  const current = (): PolicyStatement[] | Problem =>
    mode === "json" ? parseDocument(json) : statements;
  const doc = current();
  const problem = isProblem(doc) ? doc : problemWith(doc, catalog);
  const describe = (p: Problem) => tp(p.key as "none", p.values);
  const nameOk = name.trim().length >= 2 && name.trim().length <= 80;
  const pending = create.isPending || update.isPending;

  const patch = (index: number, next: Partial<PolicyStatement>) =>
    setStatements((list) => list.map((s, i) => (i === index ? { ...s, ...next } : s)));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isProblem(doc) || problem || !nameOk) return;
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
      <FormSection title={t("section")} description={t("sectionHint")}>
        <Field label={t("name")} htmlFor="policy-name">
          <Input
            id="policy-name"
            autoFocus={!existing}
            value={name}
            maxLength={80}
            placeholder={t("namePlaceholder")}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <Field label={t("description")} htmlFor="policy-description" hint={t("optional")}>
          <Input
            id="policy-description"
            value={description}
            maxLength={500}
            placeholder={t("descriptionPlaceholder")}
            onChange={(e) => setDescription(e.target.value)}
          />
        </Field>
      </FormSection>

      <FormSection
        title={t("statements")}
        cols={1}
        description={t("statementsHint")}
        action={
          <div>
            <TabList
              activeTab={mode}
              onTabChange={switchMode}
              tabs={[
                { value: "visual", label: t("visual") },
                { value: "json", label: t("json") },
              ]}
            />
          </div>
        }
      >
        {mode === "json" ? (
          <div className="space-y-2">
            <Textarea
              aria-label={t("document")}
              className="min-h-80 font-mono text-xs"
              spellCheck={false}
              value={json}
              onChange={(e) => {
                setJson(e.target.value);
                setJsonError(null);
              }}
            />
            <p className="text-muted-foreground text-xs">
              {t.rich("syntax", {
                code: (chunks) => <code>{chunks}</code>,
                permission: () => <code>{EXAMPLE_PERMISSION}</code>,
                area: () => <code>{EXAMPLE_AREA}</code>,
                course: () => <code>{EXAMPLE_COURSE}</code>,
              })}
            </p>
            {jsonError && <p className="text-danger text-sm">{describe(jsonError)}</p>}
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
              <Plus className="size-4" /> {t("add")}
            </Button>
          </div>
        )}
      </FormSection>

      <div className="flex flex-wrap items-center justify-end gap-2">
        <span className="text-muted-foreground me-auto text-sm">
          {!nameOk ? t("nameRule") : problem ? describe(problem) : t("ready")}
        </span>
        <Button type="button" variant="ghost" onClick={() => router.push("/policies")}>
          {existing ? tc("back") : tc("cancel")}
        </Button>
        <Button type="submit" disabled={!nameOk || !!problem || pending}>
          {pending ? tc("saving") : existing ? t("save") : t("create")}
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
  const t = useTranslations("console.policyEditor.statement");
  const groupTitle = useGroupTitle();
  const permissionLabel = usePermissionLabel();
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
    <div className="border-border rounded-xs border p-4">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <span className="text-foreground text-sm font-medium">{t("title", { n: index + 1 })}</span>
        <Select
          value={statement.effect}
          onValueChange={(v) => onChange({ effect: v as PolicyEffect })}
        >
          <SelectTrigger className="w-32" aria-label={t("effectLabel", { n: index + 1 })}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="allow">{t("allow")}</SelectItem>
            <SelectItem value="deny">{t("deny")}</SelectItem>
          </SelectContent>
        </Select>
        <Badge tone={statement.effect === "deny" ? "danger" : "success"} appearance="soft">
          {statement.effect === "deny" ? t("removes") : t("adds")}
        </Badge>
        {onRemove && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="ms-auto"
            onClick={onRemove}
            aria-label={t("remove", { n: index + 1 })}
          >
            <Trash2 className="size-4" />
          </Button>
        )}
      </div>

      <p className="text-muted-foreground mb-2 text-xs font-medium uppercase">{t("actions")}</p>
      <label className="mb-3 flex items-center gap-2 text-sm">
        <Checkbox checked={all} onCheckedChange={(on) => setActions(on === true ? ["*"] : [])} />
        <span className="text-foreground">{t("every")}</span>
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
                <span className="text-foreground font-medium">{groupTitle(group)}</span>
                <code className="text-muted-foreground text-xs">{wildcard}</code>
              </label>
              <ul className="ms-6 space-y-1.5">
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
                        <span className="text-foreground block">{permissionLabel(p)}</span>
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

      <p className="text-muted-foreground mt-5 mb-2 text-xs font-medium uppercase">
        {t("appliesTo")}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant={orgWide ? "soft" : "outline"}
          aria-pressed={orgWide}
          onClick={() => onChange({ resources: ["*"] })}
        >
          {t("wholeOrg")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant={!orgWide ? "soft" : "outline"}
          aria-pressed={!orgWide}
          disabled={!scopable}
          title={scopable ? undefined : t("notScopable")}
          onClick={() => onChange({ resources: [] as string[] })}
        >
          {t("specific")}
        </Button>
      </div>
      {!scopable && statement.actions.length > 0 && (
        <p className="text-muted-foreground mt-2 text-xs">{t("scopeHint")}</p>
      )}
      {!orgWide && (
        <div className="mt-3 max-w-xl">
          <MultiSelect
            label={t("courses")}
            placeholder={t("chooseCourses")}
            searchPlaceholder={t("searchCourses")}
            options={courseOptions}
            value={statement.resources.filter((r) => r !== "*")}
            onChange={(resources) => onChange({ resources })}
          />
        </div>
      )}
    </div>
  );
};
