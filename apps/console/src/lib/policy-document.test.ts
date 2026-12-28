import { describe, expect, it } from "vitest";

import type { PolicyStatement } from "@/hooks/policies";

import {
  MAX_STATEMENTS,
  expandAction,
  parseDocument,
  problemWith,
  toJson,
} from "./policy-document";

const CATALOG = [
  "org.billing.view",
  "org.billing.manage",
  "org.courses.manage",
  "org.courses.assign",
  "org.reports.view",
];
const COURSE = "course:11111111-2222-3333-4444-555555555555";

const statement = (extra: Partial<PolicyStatement> = {}): PolicyStatement => ({
  effect: "allow",
  actions: ["org.reports.view"],
  resources: ["*"],
  ...extra,
});
const problem = (...statements: PolicyStatement[]) => problemWith(statements, CATALOG)?.key ?? null;

describe("expandAction", () => {
  it("covers the whole catalog, one area, or one permission", () => {
    expect(expandAction("*", CATALOG)).toEqual(CATALOG);
    expect(expandAction("org.billing.*", CATALOG)).toEqual([
      "org.billing.view",
      "org.billing.manage",
    ]);
    expect(expandAction("org.reports.view", CATALOG)).toEqual(["org.reports.view"]);
  });

  it("gives nothing for a permission that does not exist", () => {
    expect(expandAction("org.payroll.view", CATALOG)).toEqual([]);
    expect(expandAction("org.payroll.*", CATALOG)).toEqual([]);
    // Not an area: the dot before the star is part of it.
    expect(expandAction("org.bill*", CATALOG)).toEqual([]);
  });
});

describe("problemWith", () => {
  it("accepts an org-wide statement and one limited to a course", () => {
    expect(problem(statement(), statement({ effect: "deny", resources: [COURSE] }))).toBeNull();
  });

  it("needs between one and the maximum number of statements", () => {
    expect(problem()).toBe("none");
    expect(problem(...Array.from({ length: MAX_STATEMENTS }, () => statement()))).toBeNull();
    expect(problem(...Array.from({ length: MAX_STATEMENTS + 1 }, () => statement()))).toBe(
      "tooMany",
    );
  });

  it("names the statement and the permission it does not know", () => {
    expect(
      problemWith([statement(), statement({ actions: ["org.reports.view", "org.nope"] })], CATALOG),
    ).toEqual({ key: "unknownAction", values: { n: 2, action: "org.nope" } });
  });

  it("refuses to limit an org-wide permission to a course", () => {
    expect(problem(statement({ actions: ["org.billing.view"], resources: [COURSE] }))).toBe(
      "notScopable",
    );
    // One that can be limited does not carry one that can't.
    expect(
      problem(statement({ actions: ["org.reports.view", "org.billing.*"], resources: [COURSE] })),
    ).toBe("notScopable");
    expect(problem(statement({ actions: ["*"], resources: [COURSE] }))).toBe("notScopable");
  });

  it("refuses unclear resources", () => {
    expect(problem(statement({ resources: [] }))).toBe("noCourses");
    expect(problem(statement({ resources: ["*", COURSE] }))).toBe("starWithCourses");
    expect(problem(statement({ resources: ["course:python"] }))).toBe("badResource");
  });

  it("refuses an effect that is neither allow nor deny, and an empty list of permissions", () => {
    expect(problem(statement({ effect: "maybe" as never }))).toBe("effect");
    expect(problem(statement({ actions: [] }))).toBe("noActions");
  });
});

describe("parseDocument", () => {
  it("reads back what the editor writes", () => {
    const statements = [statement(), statement({ effect: "deny", resources: [COURSE] })];
    expect(parseDocument(toJson(statements))).toEqual(statements);
  });

  it("accepts a bare list, any case of the effect, and no resources", () => {
    expect(parseDocument('[{"effect":" Deny ","actions":["*"]}]')).toEqual([
      { effect: "deny", actions: ["*"], resources: ["*"] },
    ]);
  });

  it("says what is wrong instead of throwing", () => {
    expect(parseDocument("{")).toMatchObject({ key: "invalidJson" });
    expect(parseDocument("null")).toEqual({ key: "shape" });
    expect(parseDocument('{"statements":{}}')).toEqual({ key: "shape" });
    expect(parseDocument('[{"effect":"allow","actions":"*"}]')).toEqual({
      key: "statementShape",
      values: { n: 1 },
    });
    expect(parseDocument("[null]")).toEqual({ key: "statementShape", values: { n: 1 } });
  });
});
