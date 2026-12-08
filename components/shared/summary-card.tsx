import * as React from "react";
import { cn } from "@/lib/utils";

export type SummaryTone = "primary" | "emerald" | "rose" | "amber" | "slate";

const toneStyles: Record<SummaryTone, string> = {
  primary: "bg-primary/10 text-primary",
  emerald: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  rose: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
  amber: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  slate: "bg-muted text-muted-foreground",
};

export interface SummaryCardProps {
  title: string;
  value: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  tone?: SummaryTone;
  className?: string;
}

export function SummaryCard({
  title,
  value,
  subtitle,
  icon,
  tone = "primary",
  className,
}: SummaryCardProps) {
  return (
    <div
      data-slot="summary-card"
      className={cn(
        "surface-card rounded-xl p-3 sm:p-3.5 flex flex-col justify-between gap-2 min-w-[200px] sm:min-w-0 shrink-0 sm:shrink snap-start",
        className
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-[11px] sm:text-xs font-medium text-muted-foreground leading-tight line-clamp-1">
          {title}
        </span>
        {icon && (
          <div
            className={cn(
              "size-7 rounded-lg flex items-center justify-center shrink-0 [&_svg]:size-3.5",
              toneStyles[tone]
            )}
          >
            {icon}
          </div>
        )}
      </div>

      <div className="min-w-0">
        <div className="text-base sm:text-xl font-bold tracking-tight text-foreground tabular-nums truncate">
          {value}
        </div>
        {subtitle && (
          <div className="text-[11px] text-muted-foreground mt-0.5 truncate">
            {subtitle}
          </div>
        )}
      </div>
    </div>
  );
}

export interface SummaryGridProps extends React.ComponentProps<"div"> {
  /** Jumlah kolom desktop (default 4). Di mobile selalu 2 kolom compact. */
  columns?: 2 | 3 | 4;
}

const gridColsMap: Record<2 | 3 | 4, string> = {
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-2 lg:grid-cols-3",
  4: "sm:grid-cols-2 lg:grid-cols-4",
};

export function SummaryGrid({
  columns = 4,
  className,
  children,
  ...props
}: SummaryGridProps) {
  return (
    <div
      data-slot="summary-grid"
      className={cn(
        "flex overflow-x-auto no-scrollbar snap-x snap-mandatory scroll-px-3 gap-2.5 -mx-3 px-3 pb-1 sm:mx-0 sm:px-0 sm:pb-0 sm:overflow-visible sm:grid sm:gap-3",
        gridColsMap[columns],
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
