import { describe, expect, it } from "vitest";

import { ENABLED_LOCALES, LOCALES } from "../i18n/config";
import ar from "./ar.json";
import de from "./de.json";
import en from "./en.json";
import es from "./es.json";
import fr from "./fr.json";
import pt from "./pt.json";
import sw from "./sw.json";

type Tree = { [key: string]: string | Tree };

const FILES: Record<string, Tree> = { en, fr, pt, es, sw, ar, de };

const flatten = (tree: Tree, prefix = ""): Record<string, string> =>
  Object.fromEntries(
    Object.entries(tree).flatMap(([key, value]) =>
      typeof value === "string"
        ? [[prefix + key, value]]
        : Object.entries(flatten(value, `${prefix}${key}.`)),
    ),
  );

/**
 * The argument names an ICU message uses, read the way ICU reads it: inside
 * `{count, plural, one {…} other {…}}` the branch keys and branch text are not
 * arguments, though the text may hold some of its own. A language may
 * pluralize where English needn't, so `{count}` and `{count, plural, …}` match.
 */
const argumentNames = (message: string, into = new Set<string>()): Set<string> => {
  let i = 0;
  // The end of the `{…}` group opening at `start`.
  const close = (start: number) => {
    let depth = 0;
    for (let k = start; k < message.length; k++) {
      if (message[k] === "{") depth++;
      else if (message[k] === "}" && --depth === 0) return k;
    }
    return message.length;
  };
  while (i < message.length) {
    if (message[i] !== "{") {
      i++;
      continue;
    }
    const end = close(i);
    const [name = "", type = "", ...rest] = message.slice(i + 1, end).split(",");
    into.add(name.trim());
    if (["plural", "select", "selectordinal"].includes(type.trim())) {
      const branches = rest.join(",");
      for (let b = 0; b < branches.length; b++) {
        if (branches[b] !== "{") continue;
        let depth = 0;
        let k = b;
        for (; k < branches.length; k++) {
          if (branches[k] === "{") depth++;
          else if (branches[k] === "}" && --depth === 0) break;
        }
        argumentNames(branches.slice(b + 1, k), into);
        b = k;
      }
    }
    i = end + 1;
  }
  return into;
};

/** The arguments and `<b>`-style tags a message uses, each named once. */
const tokens = (message: string) =>
  [
    ...[...argumentNames(message)].map((name) => `{${name}}`),
    ...new Set(message.match(/<\/?\w+>/g) ?? []),
  ].sort();

const english = flatten(en);

describe("language files", () => {
  it("exist for every locale, offered or held back", () => {
    expect(Object.keys(FILES).sort()).toEqual([...LOCALES].sort());
  });

  it("offer only languages that have a dictionary, English included", () => {
    expect(ENABLED_LOCALES).toContain("en");
    for (const locale of ENABLED_LOCALES) expect(LOCALES).toContain(locale);
  });

  it.each(LOCALES.filter((l) => l !== "en"))("%s has exactly English's keys", (locale) => {
    expect(Object.keys(flatten(FILES[locale]!)).sort()).toEqual(Object.keys(english).sort());
  });

  it.each(LOCALES.filter((l) => l !== "en"))(
    "%s keeps every placeholder and tag English uses",
    (locale) => {
      const messages = flatten(FILES[locale]!);
      for (const [key, message] of Object.entries(english)) {
        expect({ key, tokens: tokens(messages[key] ?? "") }).toEqual({
          key,
          tokens: tokens(message),
        });
      }
    },
  );

  it("German translates common navigation and forum labels", () => {
    const german = flatten(de);
    for (const key of ["nav.notebooks", "nav.dashboard", "invite.roles.admin", "forum.tags"]) {
      expect(german[key]).not.toBe(english[key]);
    }
  });

  it("German marketing messages are complete and keep their placeholders and tags", () => {
    const german = flatten(de);
    const namespaces = [
      "home",
      "marketingNav",
      "footer",
      "joinBand",
      "photos",
      "cookies",
      "product",
      "forCreators",
      "forTeams",
      "about",
      "blog",
      "careers",
      "contact",
      "pricing",
      "meta",
      "legal",
      "privacy",
      "terms",
      "verify",
    ];

    for (const [key, message] of Object.entries(english)) {
      if (!namespaces.some((namespace) => key.startsWith(`${namespace}.`))) continue;
      expect(german[key], key).toBeDefined();
      expect({ key, tokens: tokens(german[key]!) }).toEqual({ key, tokens: tokens(message) });
    }
  });
});
