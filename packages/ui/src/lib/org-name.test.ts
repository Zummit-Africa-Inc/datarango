import { describe, expect, it } from "vitest";

import { normalizeOrgName, orgNameKey, orgNameOk, orgNameStatus } from "./org-name";

// Same cases as accounts' OrgNamesTests: the two must agree.
describe("org names", () => {
  it("normalizes whitespace", () => {
    expect(normalizeOrgName("  Lagos   Data\tSchool ")).toBe("Lagos Data School");
  });

  it.each([
    "LAGOS DATA SCHOOL",
    "lagos data school",
    "Lagos-Data  School",
    "  lagos_data.school! ",
  ])("keys %s as lagos-data-school", (name) => expect(orgNameKey(name)).toBe("lagos-data-school"));

  it("ignores accents and falls back to case for other scripts", () => {
    expect(orgNameKey("Ọ̀yọ́ Café")).toBe(orgNameKey("Oyo Cafe"));
    expect(orgNameKey("Ωmega Δ")).toBe(orgNameKey("ωmega δ"));
    expect(orgNameKey(" 数据学校 ")).toBe("数据学校");
  });

  it("waits for an answer about the current name", () => {
    const taken = {
      name: "Acme",
      key: "acme",
      available: false,
      code: "org.name_taken",
      message: "Taken",
    };
    expect(
      orgNameStatus({ name: "ACME", checked: taken, checkedFor: "Acme", loading: false }).state,
    ).toBe("taken");
    // A stale answer for another name doesn't count.
    expect(
      orgNameStatus({ name: "Acme Two", checked: taken, checkedFor: "Acme", loading: false }).state,
    ).toBe("checking");
    // Renaming to a re-cased own name is fine without asking.
    expect(
      orgNameOk(
        orgNameStatus({
          name: "ACME",
          currentName: "Acme",
          checked: undefined,
          checkedFor: "",
          loading: false,
        }),
      ),
    ).toBe(true);
    expect(
      orgNameStatus({ name: "a", checked: undefined, checkedFor: "", loading: false }).state,
    ).toBe("invalid");
  });
});
