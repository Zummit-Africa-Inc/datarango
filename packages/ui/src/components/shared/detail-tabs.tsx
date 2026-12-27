"use client";

import type { LucideIcon } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";

import { SUB_TAB_PARAM, useTabParam } from "../../hooks/use-tab-param";
import { cn } from "../../lib";
import { Tabs, TabsList, TabsTrigger } from "../ui/tabs";
import { TabList } from "./tab-list";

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

/** The visible tabs, the open one, and every one opened so far. */
const useOpenTabs = (tabs: DetailTab[], param: string) => {
  const shown = tabs.filter((tab) => !tab.hidden);
  const key = shown.map((tab) => tab.value).join("|");
  const values = useMemo(() => key.split("|"), [key]);
  const [active, setActive] = useTabParam(values, values[0] ?? "", param);
  const [opened, setOpened] = useState<string[]>([]);
  if (!opened.includes(active)) setOpened([...opened, active]);
  return { shown, active, setActive, mounted: shown.filter((t) => opened.includes(t.value)) };
};

const Extras = ({ count, alert }: Pick<DetailTab, "count" | "alert">) => (
  <>
    {count !== undefined && (
      <span className="bg-foreground/10 text-foreground-muted rounded-full px-1.5 py-0.5 text-xs tabular-nums">
        {count}
      </span>
    )}
    {alert && <span aria-hidden="true" className="bg-danger size-1.5 rounded-full" />}
  </>
);

/**
 * The sections of a detail page, one main tab each, kept in the URL. The first
 * visible tab is the default. A tab loads when it is first opened and stays
 * mounted after that, so a half-filled form survives a look at another tab.
 * A tab that holds several tables or lists splits them with `SubTabs`.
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
  const { shown, active, setActive, mounted } = useOpenTabs(tabs, param);
  return (
    <div className={cn("flex min-w-0 flex-col gap-6", className)}>
      <TabList
        activeTab={active}
        onTabChange={setActive}
        tabListClassName={listClassName}
        tabs={shown.map(({ value, label, icon, count, alert }) => ({
          value,
          icon,
          label: (
            <>
              {label}
              <Extras count={count} alert={alert} />
            </>
          ),
        }))}
      />
      {mounted.map((tab) => (
        <div
          key={tab.value}
          role="tabpanel"
          id={`tabpanel-${tab.value}`}
          aria-labelledby={`tab-${tab.value}`}
          hidden={tab.value !== active}
          className="min-w-0 space-y-6"
        >
          {tab.content}
        </div>
      ))}
    </div>
  );
};

/** The underlined tab strip on its own, for a tab whose content is shared by every option. */
export const SubTabList = ({
  activeTab,
  onTabChange,
  tabs,
  className,
}: {
  activeTab: string;
  onTabChange: (tab: string) => void;
  tabs: Omit<DetailTab, "content">[];
  className?: string;
}) => (
  <Tabs value={activeTab} onValueChange={onTabChange} className={className}>
    <TabsList>
      {tabs
        .filter((tab) => !tab.hidden)
        .map(({ value, label, icon: Icon, count, alert }) => (
          <TabsTrigger key={value} value={value} aria-controls={undefined}>
            {Icon && <Icon aria-hidden="true" />}
            {label}
            <Extras count={count} alert={alert} />
          </TabsTrigger>
        ))}
    </TabsList>
  </Tabs>
);

/**
 * Secondary tabs, underlined, for a main tab that would otherwise stack several
 * tables or lists. Kept in the URL as `?view=`, which clears when another main
 * tab opens. Loads and stays mounted like `DetailTabs`; a lone tab shows
 * its content without a strip.
 */
export const SubTabs = ({
  tabs,
  param = SUB_TAB_PARAM,
  className,
}: {
  tabs: DetailTab[];
  param?: string;
  className?: string;
}) => {
  const { shown, active, setActive, mounted } = useOpenTabs(tabs, param);
  return (
    <div className={cn("min-w-0 space-y-5", className)}>
      {shown.length > 1 && <SubTabList activeTab={active} onTabChange={setActive} tabs={shown} />}
      {mounted.map((tab) => (
        <section
          key={tab.value}
          aria-label={tab.label}
          hidden={tab.value !== active}
          className="min-w-0 space-y-5"
        >
          {tab.content}
        </section>
      ))}
    </div>
  );
};
