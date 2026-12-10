import { describe, expect, it } from "vitest";

import { ENABLED_LOCALES, LOCALES } from "../i18n/config";
import ar from "./ar.json";
import en from "./en.json";
import es from "./es.json";
import fr from "./fr.json";
import pt from "./pt.json";
import sw from "./sw.json";

type Tree = { [key: string]: string | Tree };

const FILES: Record<string, Tree> = { en, fr, pt, es, sw, ar };

const flatten = (tree: Tree, prefix = ""): Record<string, string> =>
  Object.fromEntries(
    Object.entries(tree).flatMap(([key, value]) =>
      typeof value === "string"
        ? [[prefix + key, value]]
        : Object.entries(flatten(value, `${prefix}${key}.`)),
    ),
  );

/**
 * The arguments and tags a message uses: `{name}` and the `count` in
 * `{count, plural, …}` alike (a language may pluralize where English needn't),
 * and `<b>`-style tags. Each named once.
 */
const tokens = (message: string) =>
  [
    ...new Set([
      ...[...message.matchAll(/\{\s*(\w+)\s*[,}]/g)].map((m) => `{${m[1]}}`),
      ...(message.match(/<\/?\w+>/g) ?? []),
    ]),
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
});
