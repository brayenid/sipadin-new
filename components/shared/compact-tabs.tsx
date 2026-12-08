"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface CompactTabItem {
  value: string;
  label: string;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  disabled?: boolean;
}

export interface CompactTabsProps {
  items: CompactTabItem[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

export function CompactTabs({
  items,
  value,
  onChange,
  className,
}: CompactTabsProps) {
  return (
    <div
      role="tablist"
      data-slot="compact-tabs"
      className={cn(
        "flex items-center gap-1 overflow-x-auto no-scrollbar border-b border-border/70 pb-px",
        className
      )}
    >
      {items.map((item) => {
        const isActive = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            disabled={item.disabled}
            onClick={() => !item.disabled && onChange(item.value)}
            className={cn(
              "relative inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-[13px] font-medium whitespace-nowrap transition-colors shrink-0 rounded-t-md outline-none focus-visible:ring-2 focus-visible:ring-ring/30 disabled:opacity-45 disabled:pointer-events-none",
              isActive
                ? "text-primary font-semibold after:absolute after:inset-x-1.5 after:bottom-0 after:h-0.5 after:rounded-full after:bg-primary"
                : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
            )}
          >
            {item.icon && (
              <span className="shrink-0 [&_svg]:size-3.5">{item.icon}</span>
            )}
            <span>{item.label}</span>
            {item.badge}
          </button>
        );
      })}
    </div>
  );
}
