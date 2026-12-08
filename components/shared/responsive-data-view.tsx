import * as React from "react";
import { Inbox } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export interface DataColumn<T> {
  key: string;
  header: React.ReactNode;
  /** Kelas lebar wajib untuk aturan anti-melar (misal `w-10`, `w-[38%]`, `w-32`, `w-12`). */
  widthClass?: string;
  headerClassName?: string;
  cellClassName?: string;
  align?: "left" | "center" | "right";
  render: (item: T, index: number) => React.ReactNode;
}

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title?: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title = "Belum ada data",
  description = "Data yang Anda cari belum tersedia atau belum ditambahkan.",
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      data-slot="empty-state"
      className={cn(
        "flex flex-col items-center justify-center text-center py-10 px-4",
        className
      )}
    >
      <div className="size-10 rounded-xl bg-muted/80 text-muted-foreground flex items-center justify-center mb-3 [&_svg]:size-5">
        {icon || <Inbox />}
      </div>
      <p className="text-sm font-semibold text-foreground">{title}</p>
      <p className="text-xs text-muted-foreground mt-1 max-w-sm">
        {description}
      </p>
      {action && <div className="mt-3.5">{action}</div>}
    </div>
  );
}

export function LoadingSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="divide-y divide-border/50">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="px-4 py-3 flex items-center gap-3 animate-pulse">
          <div className="h-4 w-6 rounded bg-muted shrink-0" />
          <div className="flex-1 space-y-1.5">
            <div className="h-3.5 w-2/3 rounded bg-muted" />
            <div className="h-3 w-1/3 rounded bg-muted/70" />
          </div>
          <div className="h-6 w-16 rounded-md bg-muted shrink-0" />
        </div>
      ))}
    </div>
  );
}

export interface ResponsiveDataViewProps<T> {
  data: T[];
  columns: DataColumn<T>[];
  getRowKey: (item: T, index: number) => string;
  /** Render kartu compact untuk tampilan mobile (`< md`). */
  renderMobileCard: (item: T, index: number) => React.ReactNode;
  isLoading?: boolean;
  emptyState?: EmptyStateProps;
  onRowClick?: (item: T) => void;
  /** Default `true` agar tabel selalu pas 100% lebar container (anti-melar). */
  fixedLayout?: boolean;
  className?: string;
}

export function ResponsiveDataView<T>({
  data,
  columns,
  getRowKey,
  renderMobileCard,
  isLoading = false,
  emptyState,
  onRowClick,
  fixedLayout = true,
  className,
}: ResponsiveDataViewProps<T>) {
  if (isLoading) {
    return <LoadingSkeleton rows={5} />;
  }

  if (data.length === 0) {
    return <EmptyState {...emptyState} />;
  }

  const alignClass = (align?: "left" | "center" | "right") =>
    align === "right"
      ? "text-right"
      : align === "center"
        ? "text-center"
        : "text-left";

  return (
    <div className={cn("w-full", className)}>
      {/* Desktop: Compact Fixed Table */}
      <div className="hidden md:block w-full">
        <Table className={cn(fixedLayout && "table-fixed w-full")}>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              {columns.map((col) => (
                <TableHead
                  key={col.key}
                  className={cn(
                    col.widthClass,
                    alignClass(col.align),
                    col.headerClassName
                  )}
                >
                  {col.header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((item, idx) => (
              <TableRow
                key={getRowKey(item, idx)}
                onClick={onRowClick ? () => onRowClick(item) : undefined}
                className={cn(onRowClick && "cursor-pointer")}
              >
                {columns.map((col) => (
                  <TableCell
                    key={col.key}
                    className={cn(
                      col.widthClass,
                      alignClass(col.align),
                      col.cellClassName
                    )}
                  >
                    {col.render(item, idx)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Mobile: Compact List Cards */}
      <div className="md:hidden divide-y divide-border/60">
        {data.map((item, idx) => (
          <div
            key={getRowKey(item, idx)}
            onClick={onRowClick ? () => onRowClick(item) : undefined}
            className={cn(
              "p-3 transition-colors",
              onRowClick && "cursor-pointer active:bg-muted/50"
            )}
          >
            {renderMobileCard(item, idx)}
          </div>
        ))}
      </div>
    </div>
  );
}
