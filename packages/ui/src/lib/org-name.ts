/**
 * Organization name rules, mirroring accounts' `OrgNames`. Two names are the
 * same organization when their keys match: "LAGOS DATA SCHOOL", "lagos data
 * school" and "Lagos-Data School" are one name, because they slugify the same.
 *
 * Used only to react while someone types; the server decides.
 */
export const ORG_NAME_MIN = 2;
export const ORG_NAME_MAX = 160;

/** Trimmed, with runs of whitespace collapsed to one space. */
export const normalizeOrgName = (name: string) => name.replace(/\s+/g, " ").trim();

/** Accents off, lower case, runs of anything but a–z0–9 to one hyphen; the lower-cased name if nothing is left. */
export const orgNameKey = (name: string) => {
  const normalized = normalizeOrgName(name);
  const slug = normalized
    .normalize("NFD")
    .replace(/\p{Mn}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || normalized.toLowerCase();
};

/** The server's answer to "is this name free?" (accounts' `OrgNameCheck`). */
export interface OrgNameCheck {
  name: string;
  key: string;
  available: boolean;
  code: string | null;
  message: string | null;
}

export type OrgNameStatus =
  | { state: "idle" | "unchanged" | "checking" | "available" }
  | { state: "invalid" | "taken"; message: string };

/**
 * Where a name being typed stands. `checked` is the server's answer for
 * `checkedFor` (the debounced name it was asked about); while that lags behind
 * `name`, the status is "checking", so the form can't submit on a stale yes.
 */
export const orgNameStatus = ({
  name,
  currentName,
  checked,
  checkedFor,
  loading,
}: {
  name: string;
  /** The org's own name when renaming; re-casing it is always allowed. */
  currentName?: string;
  checked: OrgNameCheck | undefined;
  checkedFor: string;
  loading: boolean;
}): OrgNameStatus => {
  const normalized = normalizeOrgName(name);
  if (normalized.length === 0) return { state: "idle" };
  if (normalized.length < ORG_NAME_MIN || normalized.length > ORG_NAME_MAX) {
    return {
      state: "invalid",
      message: `The name needs ${ORG_NAME_MIN} to ${ORG_NAME_MAX} characters.`,
    };
  }
  if (currentName !== undefined && orgNameKey(currentName) === orgNameKey(normalized)) {
    return { state: "unchanged" };
  }
  if (loading || !checked || orgNameKey(checkedFor) !== orgNameKey(normalized)) {
    return { state: "checking" };
  }
  return checked.available
    ? { state: "available" }
    : {
        state: "taken",
        message: checked.message ?? "An organization with this name already exists.",
      };
};

/** Whether a form may submit with this status. */
export const orgNameOk = (status: OrgNameStatus) =>
  status.state === "available" || status.state === "unchanged";
