"use client";

import { useTranslations } from "next-intl";
import { useMemo } from "react";

import type { NavGroup, NavItem } from "../config/nav";

/**
 * The message key for a nav label under `nav`: camelCase of its words
 * ("Sign-in & Sessions" → "signInSessions"). Nav config stays in plain
 * English; this is the one place labels become keys.
 */
export const navKey = (label: string) => {
  const words = label.match(/[A-Za-z0-9]+/g) ?? [];
  return words
    .map((w, i) => (i === 0 ? w.toLowerCase() : w[0]!.toUpperCase() + w.slice(1).toLowerCase()))
    .join("");
};

/**
 * The nav with every label translated. The English label is kept as a
 * keyword, so the command palette still finds "Courses" in French.
 */
export const useTranslatedNav = (nav: NavGroup[]): NavGroup[] => {
  const t = useTranslations("nav");
  return useMemo(() => {
    const label = (text: string) => {
      // Keys come from the English label, so they are checked at run time.
      const key = navKey(text) as Parameters<typeof t>[0];
      return t.has(key) ? t(key) : text;
    };
    const item = (i: NavItem): NavItem => ({
      ...i,
      label: label(i.label),
      keywords: [...(i.keywords ?? []), i.label],
      children: i.children?.map(item),
    });
    return nav.map((g) => ({ ...g, label: g.label && label(g.label), items: g.items.map(item) }));
  }, [nav, t]);
};
