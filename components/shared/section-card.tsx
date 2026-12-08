import * as React from "react";
import { cn } from "@/lib/utils";

export interface SectionCardProps extends Omit<React.ComponentProps<"section">, "title"> {
  title?: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ReactNode;
  /** Slot aksi di sisi kanan header (misal tombol, filter kecil, atau link). */
  actions?: React.ReactNode;
  /** Footer opsional di bagian bawah card (misal PaginationBar). */
  footer?: React.ReactNode;
  /** Hilangkan padding body (cocok untuk tabel atau list full-bleed). */
  noPadding?: boolean;
  /** Kelas tambahan untuk body container. */
  contentClassName?: string;
  /** Kelas tambahan untuk header container. */
  headerClassName?: string;
}

export function SectionCard({
  title,
  description,
  icon,
  actions,
  footer,
  noPadding = false,
  className,
  contentClassName,
  headerClassName,
  children,
  ...props
}: SectionCardProps) {
  const hasHeader = Boolean(title || description || icon || actions);

  return (
    <section
      data-slot="section-card"
      className={cn("surface-card rounded-xl overflow-hidden flex flex-col", className)}
      {...props}
    >
      {hasHeader && (
        <div
          className={cn(
            "flex items-center justify-between gap-3 px-3.5 py-2.5 sm:px-4 sm:py-3 border-b border-border/60 bg-card",
            headerClassName
          )}
        >
          <div className="min-w-0 flex items-center gap-2.5">
            {icon && (
              <div className="size-7 rounded-lg bg-primary/8 text-primary flex items-center justify-center shrink-0 [&_svg]:size-4">
                {icon}
              </div>
            )}
            <div className="min-w-0">
              {title && (
                <h2 className="text-sm font-semibold text-foreground leading-snug truncate">
                  {title}
                </h2>
              )}
              {description && (
                <p className="text-[11px] sm:text-xs text-muted-foreground leading-tight mt-0.5 truncate">
                  {description}
                </p>
              )}
            </div>
          </div>
          {actions && (
            <div className="flex items-center gap-1.5 shrink-0">{actions}</div>
          )}
        </div>
      )}

      <div className={cn(!noPadding && "p-3.5 sm:p-4", contentClassName)}>
        {children}
      </div>

      {footer && (
        <div className="px-3.5 py-2.5 sm:px-4 border-t border-border/60 bg-muted/25">
          {footer}
        </div>
      )}
    </section>
  );
}
