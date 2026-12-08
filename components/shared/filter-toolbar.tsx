"use client";

import * as React from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { BaseModal } from "./base-modal";

export interface FilterToolbarProps {
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  /** Elemen filter (Select, DatePicker, dll.). Tampil inline di desktop & di Drawer saat mobile. */
  filters?: React.ReactNode;
  /** Jumlah filter yang sedang aktif (untuk badge di tombol Filter mobile). */
  activeFilterCount?: number;
  onResetFilters?: () => void;
  /** Slot aksi tambahan di kanan (opsional). */
  endContent?: React.ReactNode;
  className?: string;
}

export function FilterToolbar({
  searchValue,
  onSearchChange,
  searchPlaceholder = "Cari data...",
  filters,
  activeFilterCount = 0,
  onResetFilters,
  endContent,
  className,
}: FilterToolbarProps) {
  const [mobileFilterOpen, setMobileFilterOpen] = React.useState(false);

  return (
    <div
      data-slot="filter-toolbar"
      className={cn(
        "flex flex-col gap-2 md:flex-row md:items-center md:justify-between",
        className
      )}
    >
      <div className="flex items-center gap-2 flex-1 min-w-0">
        {onSearchChange && (
          <div className="relative flex-1 max-w-sm">
            <Search className="size-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              value={searchValue ?? ""}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              className="h-9 pl-8 pr-8 text-[13px] bg-card shadow-none"
            />
            {searchValue && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label="Hapus pencarian"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
        )}

        {/* Mobile Filter Trigger */}
        {filters && (
          <Button
            type="button"
            variant="outline"
            size="default"
            onClick={() => setMobileFilterOpen(true)}
            className="md:hidden shrink-0 gap-1.5"
          >
            <SlidersHorizontal className="size-3.5" />
            <span>Filter</span>
            {activeFilterCount > 0 && (
              <span className="size-4.5 rounded-full bg-primary text-primary-foreground text-[10px] font-bold inline-flex items-center justify-center tabular-nums">
                {activeFilterCount}
              </span>
            )}
          </Button>
        )}

        {/* Desktop Inline Filters */}
        {filters && (
          <div className="hidden md:flex items-center gap-2 flex-wrap">
            {filters}
            {activeFilterCount > 0 && onResetFilters && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onResetFilters}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="size-3.5" />
                Reset
              </Button>
            )}
          </div>
        )}
      </div>

      {endContent && (
        <div className="flex items-center gap-2 shrink-0">{endContent}</div>
      )}

      {/* Mobile Filter Drawer */}
      {filters && (
        <BaseModal
          open={mobileFilterOpen}
          onOpenChange={setMobileFilterOpen}
          title="Filter Data"
          description="Sesuaikan kriteria pencarian data."
          footer={
            <>
              {onResetFilters && activeFilterCount > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    onResetFilters();
                    setMobileFilterOpen(false);
                  }}
                >
                  Reset
                </Button>
              )}
              <Button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
              >
                Terapkan
              </Button>
            </>
          }
        >
          <div className="flex flex-col gap-3">{filters}</div>
        </BaseModal>
      )}
    </div>
  );
}
