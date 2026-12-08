"use client";

import * as React from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";

export type BaseModalSize = "sm" | "md" | "lg" | "xl" | "full";

const sizeClasses: Record<BaseModalSize, string> = {
  sm: "sm:max-w-md",
  md: "sm:max-w-lg",
  lg: "sm:max-w-2xl",
  xl: "sm:max-w-4xl",
  full: "sm:max-w-[95vw] h-[92dvh]",
};

function useIsMobile(breakpoint = 640) {
  const [isMobile, setIsMobile] = React.useState(false);

  React.useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${breakpoint - 1}px)`);
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, [breakpoint]);

  return isMobile;
}

export interface BaseModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  /** Ukuran modal di desktop. Default `md`. Gunakan `xl` atau `full` untuk modal kompleks SPJ. */
  size?: BaseModalSize;
  /** Slot ekstra di sisi kanan header (misal toolbar PDF/zoom di modal SPJ). */
  headerActions?: React.ReactNode;
  /** Footer sticky di bagian bawah (tombol Batal & Simpan). */
  footer?: React.ReactNode;
  /** Hilangkan padding body (cocok untuk preview PDF/scanner). */
  noPadding?: boolean;
  /** Paksa tetap menggunakan Dialog di mobile (misal untuk fullscreen PDF viewer). */
  disableMobileDrawer?: boolean;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}

export function BaseModal({
  open,
  onOpenChange,
  title,
  description,
  size = "md",
  headerActions,
  footer,
  noPadding = false,
  disableMobileDrawer = false,
  children,
  className,
  bodyClassName,
}: BaseModalProps) {
  const isMobile = useIsMobile();
  const useDrawer = isMobile && !disableMobileDrawer && size !== "full";

  if (useDrawer) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange} showSwipeHandle>
        <DrawerContent
          className={cn(
            "max-h-[90dvh] flex flex-col bg-card p-0 overflow-hidden outline-none",
            className
          )}
        >
          <DrawerHeader className="px-4 py-3 border-b border-border/60 text-left shrink-0">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <DrawerTitle className="text-sm font-semibold text-foreground leading-snug">
                  {title}
                </DrawerTitle>
                {description && (
                  <DrawerDescription className="text-xs text-muted-foreground mt-0.5">
                    {description}
                  </DrawerDescription>
                )}
              </div>
              {headerActions && (
                <div className="flex items-center gap-1.5 shrink-0">
                  {headerActions}
                </div>
              )}
            </div>
          </DrawerHeader>

          <div
            className={cn(
              "flex-1 overflow-y-auto",
              !noPadding && "px-4 py-3.5",
              bodyClassName
            )}
          >
            {children}
          </div>

          {footer && (
            <div className="px-4 py-3 border-t border-border/60 bg-muted/25 flex items-center justify-end gap-2 shrink-0">
              {footer}
            </div>
          )}
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className={cn(
          "flex flex-col gap-0 p-0 overflow-hidden bg-card border border-border/70 max-h-[90dvh]",
          sizeClasses[size],
          className
        )}
      >
        <DialogHeader className="px-4 py-3 sm:px-5 sm:py-3.5 border-b border-border/60 shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <DialogTitle className="text-sm sm:text-base font-semibold text-foreground leading-snug">
                {title}
              </DialogTitle>
              {description && (
                <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                  {description}
                </DialogDescription>
              )}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {headerActions}
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => onOpenChange(false)}
                aria-label="Tutup modal"
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="size-4" />
              </Button>
            </div>
          </div>
        </DialogHeader>

        <div
          className={cn(
            "flex-1 overflow-y-auto",
            !noPadding && "px-4 py-3.5 sm:px-5 sm:py-4",
            bodyClassName
          )}
        >
          {children}
        </div>

        {footer && (
          <div className="px-4 py-3 sm:px-5 border-t border-border/60 bg-muted/25 flex items-center justify-end gap-2 shrink-0">
            {footer}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
