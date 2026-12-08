"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, MoreVertical } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { VariantProps } from "class-variance-authority";

export interface DropdownActionItem {
  label: string;
  icon?: React.ReactNode;
  onClick?: () => void;
  href?: string;
  variant?: "default" | "destructive";
  disabled?: boolean;
  /** Tambahkan garis pemisah sebelum item ini. */
  separatorBefore?: boolean;
}

export interface DropdownButtonProps {
  label: string;
  icon?: React.ReactNode;
  items: DropdownActionItem[];
  variant?: VariantProps<typeof buttonVariants>["variant"];
  size?: VariantProps<typeof buttonVariants>["size"];
  align?: "start" | "center" | "end";
  menuLabel?: string;
  className?: string;
  disabled?: boolean;
}

export function DropdownButton({
  label,
  icon,
  items,
  variant = "outline",
  size = "default",
  align = "end",
  menuLabel,
  className,
  disabled,
}: DropdownButtonProps) {
  const router = useRouter();

  const handleItemClick = (item: DropdownActionItem) => {
    item.onClick?.();
    if (item.href) {
      router.push(item.href);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={disabled}
        render={
          <Button
            type="button"
            variant={variant}
            size={size}
            className={cn("shadow-none", className)}
          />
        }
      >
        {icon}
        <span>{label}</span>
        <ChevronDown className="size-3.5 opacity-70" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="min-w-44">
        {menuLabel && <DropdownMenuLabel>{menuLabel}</DropdownMenuLabel>}
        {items.map((item, idx) => (
          <React.Fragment key={`${item.label}-${idx}`}>
            {item.separatorBefore && <DropdownMenuSeparator />}
            <DropdownMenuItem
              variant={item.variant}
              disabled={item.disabled}
              onClick={() => handleItemClick(item)}
              className="cursor-pointer gap-2 py-1.5 text-[13px]"
            >
              {item.icon && (
                <span className="shrink-0 [&_svg]:size-3.5">{item.icon}</span>
              )}
              <span className="truncate">{item.label}</span>
            </DropdownMenuItem>
          </React.Fragment>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export interface ActionMenuProps {
  items: DropdownActionItem[];
  label?: string;
  align?: "start" | "center" | "end";
  size?: "icon-xs" | "icon-sm" | "icon";
  className?: string;
}

export function ActionMenu({
  items,
  label = "Buka menu aksi",
  align = "end",
  size = "icon-sm",
  className,
}: ActionMenuProps) {
  const router = useRouter();
  if (items.length === 0) return null;

  const handleItemClick = (item: DropdownActionItem) => {
    item.onClick?.();
    if (item.href) {
      router.push(item.href);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size={size}
            aria-label={label}
            className={cn("shadow-none text-muted-foreground hover:text-foreground", className)}
          />
        }
      >
        <MoreVertical className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="min-w-40">
        {items.map((item, idx) => (
          <React.Fragment key={`${item.label}-${idx}`}>
            {item.separatorBefore && <DropdownMenuSeparator />}
            <DropdownMenuItem
              variant={item.variant}
              disabled={item.disabled}
              onClick={() => handleItemClick(item)}
              className="cursor-pointer gap-2 py-1.5 text-[13px]"
            >
              {item.icon && (
                <span className="shrink-0 [&_svg]:size-3.5">{item.icon}</span>
              )}
              <span className="truncate">{item.label}</span>
            </DropdownMenuItem>
          </React.Fragment>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
