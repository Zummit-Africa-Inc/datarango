import {
  COURSE_PREFIX,
  COURSE_SCOPED_ACTIONS,
  type PolicyEffect,
  type PolicyStatement,
} from "@/hooks/policies";

/** The rules an access policy is checked against before it is sent. */

export const MAX_STATEMENTS = 20;

export const blankStatement = (): PolicyStatement => ({
  effect: "allow",
  actions: [],
  resources: ["*"],
});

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
export const isOrgWide = (s: PolicyStatement) => s.resources.includes("*");

export const canScopeToCourses = (s: PolicyStatement, catalog: string[]) => {
  const expanded = s.actions.flatMap((a) => expandAction(a, catalog));
  return expanded.length > 0 && expanded.every((a) => COURSE_SCOPED_ACTIONS.includes(a));
};

/** What is wrong with a policy document: a dictionary key and its values. */
export type Problem = { key: string; values?: Record<string, string | number> };

/** The first problem with the document, or null. Mirrors the server's checks. */
export const problemWith = (statements: PolicyStatement[], catalog: string[]): Problem | null => {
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

export const isProblem = (value: PolicyStatement[] | Problem): value is Problem =>
  !Array.isArray(value);

export const parseDocument = (text: string): PolicyStatement[] | Problem => {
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
    const s = (raw ?? {}) as Partial<Record<keyof PolicyStatement, unknown>>;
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

export const toJson = (statements: PolicyStatement[]) => JSON.stringify({ statements }, null, 2);
