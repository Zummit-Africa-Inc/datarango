"use client";

import { Bell, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Button, Popover, PopoverContent, PopoverTrigger } from "@datarango/ui";

import type { AttentionItem } from "@/hooks/attention";

/**
 * The admin top bar's bell: the work queues waiting on this staff member,
 * each a link to its page. The layout fetches the counts once and passes
 * them here and to the sidebar badges.
 */
export const AttentionBell = ({ items, total }: { items: AttentionItem[]; total: number }) => {
  const [open, setOpen] = useState(false);
  const label = total > 99 ? "99+" : String(total);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={total > 0 ? `${label} things need your attention` : "Nothing needs attention"}
        >
          <Bell className="size-5" />
          {total > 0 && (
            <span className="bg-primary text-primary-foreground absolute -top-0.5 -right-0.5 min-w-4 rounded-full px-1 text-center text-[0.625rem] leading-4 font-medium tabular-nums">
              {label}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="border-b px-4 py-3">
          <p className="font-display text-sm">Needs your attention</p>
        </div>
        {items.length === 0 ? (
          <p className="text-muted-foreground px-4 py-6 text-center text-sm">
            Nothing is waiting on you.
          </p>
        ) : (
          <ul className="divide-y">
            {items.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="hover:bg-muted flex items-center gap-3 px-4 py-3"
                >
                  <span className="bg-primary-soft text-primary min-w-8 rounded-full px-2 text-center text-sm leading-7 font-medium tabular-nums">
                    {item.count}
                    {item.more ? "+" : ""}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="text-foreground block text-sm font-medium">{item.label}</span>
                    <span className="text-muted-foreground block text-xs">{item.description}</span>
                  </span>
                  <ChevronRight className="text-muted-foreground size-4" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
};
