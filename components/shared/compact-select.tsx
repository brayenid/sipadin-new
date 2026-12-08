import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface CompactSelectOption {
  value: string;
  label: string;
}

export interface CompactSelectProps
  extends Omit<React.ComponentProps<"select">, "children"> {
  options: CompactSelectOption[];
  icon?: React.ReactNode;
  containerClassName?: string;
}

export function CompactSelect({
  options,
  icon,
  className,
  containerClassName,
  ...props
}: CompactSelectProps) {
  return (
    <div
      data-slot="compact-select"
      className={cn("relative inline-flex items-center", containerClassName)}
    >
      {icon && (
        <span className="pointer-events-none absolute left-2.5 text-muted-foreground [&_svg]:size-3.5">
          {icon}
        </span>
      )}
      <select
        className={cn(
          "h-9 w-full appearance-none rounded-lg border border-input bg-card pr-7 text-xs font-medium text-foreground shadow-none transition-colors outline-none cursor-pointer focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50",
          icon ? "pl-8" : "pl-2.5",
          className
        )}
        {...props}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2 size-3.5 text-muted-foreground/80" />
    </div>
  );
}
