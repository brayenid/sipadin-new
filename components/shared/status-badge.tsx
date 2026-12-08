import * as React from "react";
import { cn } from "@/lib/utils";

export type StatusTone =
  | "neutral"
  | "primary"
  | "info"
  | "success"
  | "warning"
  | "danger";

const badgeToneClasses: Record<StatusTone, string> = {
  neutral: "bg-muted text-muted-foreground border-border/60",
  primary: "bg-primary/10 text-primary border-primary/20",
  info: "bg-sky-500/10 text-sky-700 border-sky-500/20 dark:text-sky-400",
  success: "bg-emerald-500/10 text-emerald-700 border-emerald-500/20 dark:text-emerald-400",
  warning: "bg-amber-500/10 text-amber-700 border-amber-500/20 dark:text-amber-400",
  danger: "bg-rose-500/10 text-rose-700 border-rose-500/20 dark:text-rose-400",
};

const dotToneClasses: Record<StatusTone, string> = {
  neutral: "bg-muted-foreground/60",
  primary: "bg-primary",
  info: "bg-sky-500",
  success: "bg-emerald-500",
  warning: "bg-amber-500",
  danger: "bg-rose-500",
};

export interface StatusBadgeProps extends React.ComponentProps<"span"> {
  tone?: StatusTone;
  dot?: boolean;
  icon?: React.ReactNode;
}

export function StatusBadge({
  tone = "neutral",
  dot = false,
  icon,
  className,
  children,
  ...props
}: StatusBadgeProps) {
  return (
    <span
      data-slot="status-badge"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium leading-tight whitespace-nowrap",
        badgeToneClasses[tone],
        className
      )}
      {...props}
    >
      {dot && <span className={cn("size-1.5 rounded-full shrink-0", dotToneClasses[tone])} />}
      {icon && <span className="shrink-0 [&_svg]:size-3">{icon}</span>}
      <span>{children}</span>
    </span>
  );
}
