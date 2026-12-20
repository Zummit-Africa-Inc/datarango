"use client";

import { LucideIcon } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

import { cn } from "../../lib";

interface Option {
  label: ReactNode;
  value: string;
  disabled?: boolean;
  icon?: LucideIcon;
}

interface Props {
  activeTab: string;
  onTabChange: (tab: string) => void;
  tabs: Option[];
  tabButtonClassName?: string;
  tabListClassName?: string;
}

export const TabList = ({
  activeTab,
  onTabChange,
  tabs,
  tabButtonClassName,
  tabListClassName,
}: Props) => {
  // Many screens use the tab list as a filter with no `TabPanel`; pointing
  // `aria-controls` at an id that isn't in the page is invalid ARIA.
  const [hasPanel, setHasPanel] = useState(false);
  useEffect(() => {
    setHasPanel(document.getElementById(`tabpanel-${activeTab}`) !== null);
  }, [activeTab]);

  return (
    <div
      role="tablist"
      className={cn(
        "bg-muted inline-flex w-fit items-center gap-x-1 rounded-full p-1",
        tabListClassName,
      )}
    >
      {tabs.map((tab) => (
        <button
          type="button"
          role="tab"
          id={`tab-${tab.value}`}
          aria-controls={hasPanel && activeTab === tab.value ? `tabpanel-${tab.value}` : undefined}
          aria-selected={activeTab === tab.value}
          className={cn(
            "focus-visible:ring-ring inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-sm font-medium whitespace-nowrap transition-colors duration-150 ease-out outline-none focus-visible:ring-2",
            activeTab === tab.value
              ? "bg-surface text-foreground shadow-sm"
              : "text-foreground-muted hover:text-foreground bg-transparent",
            tab.disabled && "cursor-not-allowed opacity-50",
            tabButtonClassName,
          )}
          disabled={tab.disabled}
          key={tab.value}
          onClick={() => onTabChange(tab.value)}
        >
          {tab.icon && <tab.icon className="size-4" aria-hidden />}
          {tab.label}
        </button>
      ))}
    </div>
  );
};
