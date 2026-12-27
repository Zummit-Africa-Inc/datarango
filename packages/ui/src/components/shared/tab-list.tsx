"use client";

import { LucideIcon } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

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

/**
 * The main tabs of a page. Scrolls sideways when they don't fit; the arrow keys,
 * Home and End move between them. For tabs inside a tab, use `SubTabs`.
 */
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

  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Keep the open tab in sight, moving only the strip and never the page.
    const strip = list.current;
    const tab = strip?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!strip || !tab || strip.scrollWidth <= strip.clientWidth) return;
    const box = strip.getBoundingClientRect();
    const at = tab.getBoundingClientRect();
    if (at.left < box.left) strip.scrollLeft -= box.left - at.left + 16;
    else if (at.right > box.right) strip.scrollLeft += at.right - box.right + 16;
  }, [activeTab]);

  const enabled = tabs.filter((tab) => !tab.disabled);
  const focusable = enabled.some((tab) => tab.value === activeTab) ? activeTab : enabled[0]?.value;

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const at = enabled.findIndex((tab) => `tab-${tab.value}` === (e.target as HTMLElement).id);
    if (at < 0) return;
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const last = enabled.length - 1;
    const to =
      e.key === (rtl ? "ArrowLeft" : "ArrowRight")
        ? (at + 1) % enabled.length
        : e.key === (rtl ? "ArrowRight" : "ArrowLeft")
          ? (at + last) % enabled.length
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? last
              : -1;
    const next = enabled[to];
    if (!next) return;
    e.preventDefault();
    e.currentTarget.querySelector<HTMLElement>(`[id="tab-${next.value}"]`)?.focus();
    onTabChange(next.value);
  };

  return (
    <div
      ref={list}
      role="tablist"
      onKeyDown={onKeyDown}
      className={cn(
        "bg-muted scrollbar-hide inline-flex w-fit max-w-full items-center gap-x-1 overflow-x-auto rounded-full p-1",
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
          tabIndex={tab.value === focusable ? 0 : -1}
          className={cn(
            "focus-visible:ring-ring inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-medium whitespace-nowrap transition-colors duration-150 ease-out outline-none focus-visible:ring-2",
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
