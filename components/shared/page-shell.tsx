import * as React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export interface PageShellProps extends React.ComponentProps<"div"> {
  /** Batas lebar maksimal halaman. Default `max-w-[1440px]`. */
  maxWidthClass?: string;
}

export function PageShell({
  className,
  maxWidthClass = "max-w-[1440px]",
  children,
  ...props
}: PageShellProps) {
  return (
    <div
      className={cn(
        "w-full mx-auto px-3 py-3.5 sm:px-5 sm:py-5 lg:px-6 lg:py-5 pb-20 lg:pb-6 space-y-4",
        maxWidthClass,
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export interface PageHeaderProps {
  title: string;
  description?: React.ReactNode;
  /** Tautan kembali (opsional, untuk halaman detail/form). */
  backHref?: string;
  backLabel?: string;
  /** Badge kecil di samping judul (misal "TA 2026"). */
  badge?: React.ReactNode;
  /** Slot tombol aksi di sisi kanan (desktop & mobile). */
  actions?: React.ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  description,
  backHref,
  backLabel = "Kembali",
  badge,
  actions,
  className,
}: PageHeaderProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between",
        className
      )}
    >
      <div className="min-w-0 flex items-start gap-2.5">
        {backHref && (
          <Link href={backHref} className="mt-0.5 shrink-0" aria-label={backLabel}>
            <Button variant="outline" size="icon-sm" type="button">
              <ArrowLeft className="size-4" />
            </Button>
          </Link>
        )}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg sm:text-xl font-bold tracking-tight text-foreground truncate">
              {title}
            </h1>
            {badge}
          </div>
          {description && (
            <p className="text-xs sm:text-[13px] text-muted-foreground mt-0.5 line-clamp-2">
              {description}
            </p>
          )}
        </div>
      </div>

      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {actions}
        </div>
      )}
    </div>
  );
}
