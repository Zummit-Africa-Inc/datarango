import { describe, expect, it } from "vitest";

import { LOCALES } from "../i18n/config";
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

/** {placeholders} and <tags> a message uses, order-free. */
const tokens = (message: string) => (message.match(/\{\w+\}|<\/?\w+>/g) ?? []).sort();

const english = flatten(en);

describe("language files", () => {
  it("exist for every supported locale", () => {
    expect(Object.keys(FILES).sort()).toEqual([...LOCALES].sort());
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
