"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, MoreHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export interface PaginationBarProps {
  currentPage: number;
  totalPages: number;
  totalItems?: number;
  pageSize?: number;
  /** Callback untuk paginasi berbasis client state. */
  onPageChange?: (page: number) => void;
  /** Generator URL untuk paginasi dari Client Component. */
  getPageHref?: (page: number) => string;
  /** Base path URL untuk paginasi dari Server Component (aman tanpa pass function). */
  basePath?: string;
  /** Query params tambahan yang dipertahankan saat pindah halaman (dipakai bersama `basePath`). */
  searchParams?: Record<string, string | undefined>;
  /** Nama query param halaman (default `"page"`). */
  pageParamKey?: string;
  itemLabel?: string;
  className?: string;
}

/**
 * Menghasilkan daftar halaman ringkas (maks 5 slot angka + elipsis)
 * agar bar paginasi tidak pernah kepanjangan.
 * Contoh: [1, "ellipsis", 4, 5, 6, "ellipsis", 20]
 */
function getCompactPages(
  current: number,
  total: number
): Array<number | "ellipsis"> {
  if (total <= 5) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }

  if (current <= 3) {
    return [1, 2, 3, 4, "ellipsis", total];
  }

  if (current >= total - 2) {
    return [1, "ellipsis", total - 3, total - 2, total - 1, total];
  }

  return [1, "ellipsis", current - 1, current, current + 1, "ellipsis", total];
}

export function PaginationBar({
  currentPage,
  totalPages,
  totalItems,
  pageSize = 10,
  onPageChange,
  getPageHref,
  basePath,
  searchParams,
  pageParamKey = "page",
  itemLabel = "data",
  className,
}: PaginationBarProps) {
  if (totalPages <= 1 && !totalItems) return null;

  const safeTotalPages = Math.max(1, totalPages);
  const safeCurrent = Math.min(Math.max(1, currentPage), safeTotalPages);
  const pages = getCompactPages(safeCurrent, safeTotalPages);

  const resolveHref = (targetPage: number): string | undefined => {
    if (getPageHref) return getPageHref(targetPage);
    if (!basePath) return undefined;
    const params = new URLSearchParams();
    if (targetPage > 1) params.set(pageParamKey, String(targetPage));
    if (searchParams) {
      Object.entries(searchParams).forEach(([k, v]) => {
        if (v) params.set(k, v);
      });
    }
    const qs = params.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };

  const startItem =
    totalItems && totalItems > 0 ? (safeCurrent - 1) * pageSize + 1 : 0;
  const endItem =
    totalItems && totalItems > 0
      ? Math.min(safeCurrent * pageSize, totalItems)
      : 0;

  const renderPageTrigger = (
    page: number,
    content: React.ReactNode,
    options: {
      isActive?: boolean;
      disabled?: boolean;
      ariaLabel: string;
      isIcon?: boolean;
    }
  ) => {
    const btnClass = cn(
      "shadow-none tabular-nums",
      options.isIcon ? "size-8" : "h-8 min-w-8 px-2 text-xs",
      options.isActive && "pointer-events-none"
    );

    const href = resolveHref(page);
    if (href && !options.disabled && !options.isActive) {
      return (
        <Link href={href} aria-label={options.ariaLabel}>
          <Button
            type="button"
            variant={options.isActive ? "default" : "outline"}
            size={options.isIcon ? "icon-sm" : "sm"}
            className={btnClass}
          >
            {content}
          </Button>
        </Link>
      );
    }

    return (
      <Button
        type="button"
        variant={options.isActive ? "default" : "outline"}
        size={options.isIcon ? "icon-sm" : "sm"}
        disabled={options.disabled}
        aria-label={options.ariaLabel}
        aria-current={options.isActive ? "page" : undefined}
        onClick={() => !options.disabled && !options.isActive && onPageChange?.(page)}
        className={btnClass}
      >
        {content}
      </Button>
    );
  };

  return (
    <div
      data-slot="pagination-bar"
      className={cn(
        "flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between",
        className
      )}
    >
      {/* Info ringkas */}
      <div className="text-xs text-muted-foreground tabular-nums text-center sm:text-left">
        {typeof totalItems === "number" ? (
          totalItems > 0 ? (
            <>
              Menampilkan <span className="font-semibold text-foreground">{startItem}–{endItem}</span> dari{" "}
              <span className="font-semibold text-foreground">{totalItems}</span> {itemLabel}
            </>
          ) : (
            <>0 {itemLabel}</>
          )
        ) : (
          <>
            Halaman <span className="font-semibold text-foreground">{safeCurrent}</span> dari{" "}
            <span className="font-semibold text-foreground">{safeTotalPages}</span>
          </>
        )}
      </div>

      {/* Kontrol navigasi */}
      {safeTotalPages > 1 && (
        <nav aria-label="Paginasi" className="flex items-center justify-center gap-1">
          {renderPageTrigger(safeCurrent - 1, <ChevronLeft className="size-4" />, {
            disabled: safeCurrent <= 1,
            ariaLabel: "Halaman sebelumnya",
            isIcon: true,
          })}

          {/* Mobile: ringkas Hal X / Y */}
          <span className="sm:hidden px-2.5 text-xs font-medium text-foreground tabular-nums">
            Hal {safeCurrent} / {safeTotalPages}
          </span>

          {/* Desktop: maks 5 angka + elipsis */}
          <div className="hidden sm:flex items-center gap-1">
            {pages.map((p, idx) =>
              p === "ellipsis" ? (
                <span
                  key={`ellipsis-${idx}`}
                  className="size-8 inline-flex items-center justify-center text-muted-foreground"
                  aria-hidden="true"
                >
                  <MoreHorizontal className="size-3.5" />
                </span>
              ) : (
                <React.Fragment key={p}>
                  {renderPageTrigger(p, p, {
                    isActive: p === safeCurrent,
                    ariaLabel: `Halaman ${p}`,
                  })}
                </React.Fragment>
              )
            )}
          </div>

          {renderPageTrigger(safeCurrent + 1, <ChevronRight className="size-4" />, {
            disabled: safeCurrent >= safeTotalPages,
            ariaLabel: "Halaman berikutnya",
            isIcon: true,
          })}
        </nav>
      )}
    </div>
  );
}
