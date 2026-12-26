"use client";

import type { LucideIcon } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";

import { useTabParam } from "../../hooks/use-tab-param";
import { cn } from "../../lib";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";

export interface DetailTab {
  /** Goes in the URL, e.g. "billing". */
  value: string;
  label: string;
  icon?: LucideIcon;
  /** Shown beside the label, e.g. how many members there are. */
  count?: number;
  /** Something here needs attention. */
  alert?: boolean;
  /** Leave the tab out, e.g. when the viewer lacks the permission. */
  hidden?: boolean;
  content: ReactNode;
}

/**
 * The sections of a detail page, one tab each, kept in the URL. The first
 * visible tab is the default. A tab loads when it is first opened and stays
 * mounted after that, so a half-filled form survives a look at another tab.
 */
export const DetailTabs = ({
  tabs,
  param = "tab",
  listClassName,
  className,
}: {
  tabs: DetailTab[];
  /** The search param; change it when the page is inside another tabbed page. */
  param?: string;
  listClassName?: string;
  className?: string;
}) => {
  const shown = tabs.filter((tab) => !tab.hidden);
  const key = shown.map((tab) => tab.value).join("|");
  const values = useMemo(() => key.split("|"), [key]);
  const [active, setActive] = useTabParam(values, values[0] ?? "", param);
  const [opened, setOpened] = useState<string[]>([]);
  if (!opened.includes(active)) setOpened([...opened, active]);

  return (
    <Tabs value={active} onValueChange={setActive} className={cn("gap-6", className)}>
      <TabsList className={listClassName}>
        {shown.map(({ value, label, icon: Icon, count, alert }) => (
          <TabsTrigger key={value} value={value}>
            {Icon && <Icon aria-hidden="true" />}
            {label}
            {count !== undefined && (
              <span className="bg-muted text-foreground-muted rounded-full px-1.5 py-0.5 text-xs tabular-nums">
                {count}
              </span>
            )}
            {alert && <span aria-hidden="true" className="bg-danger size-1.5 rounded-full" />}
          </TabsTrigger>
        ))}
      </TabsList>
      {shown
        .filter((tab) => opened.includes(tab.value))
        .map((tab) => (
          <TabsContent
            key={tab.value}
            value={tab.value}
            forceMount
            className="space-y-6 data-[state=inactive]:hidden"
          >
            {tab.content}
          </TabsContent>
        ))}
    </Tabs>
  );
};
