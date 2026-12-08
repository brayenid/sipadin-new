"use client";

import Link from "next/link";
import { Tooltip } from "@base-ui/react/tooltip";
import { LogOut, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/shared";
import { cn } from "@/lib/utils";
import DashboardNav from "./DashboardNav";
import { useSidebar } from "./SidebarProvider";

interface DesktopSidebarProps {
  role: string;
  userName?: string | null;
  teamName?: string | null;
  initials: string;
  logoutAction: () => Promise<void>;
}

export default function DesktopSidebar({
  role,
  userName,
  teamName,
  initials,
  logoutAction,
}: DesktopSidebarProps) {
  const { isCollapsed, toggleCollapse } = useSidebar();

  return (
    <aside
      className={cn(
        "hidden lg:flex flex-shrink-0 border-r border-border/70 bg-card flex-col h-full transition-[width] duration-200 ease-out",
        isCollapsed ? "w-16" : "w-56"
      )}
    >
      {/* Header: Logo + Collapse Toggle */}
      <div
        className={cn(
          "h-14 border-b border-border/60 flex items-center flex-shrink-0",
          isCollapsed ? "justify-center px-2" : "justify-between px-3.5"
        )}
      >
        {!isCollapsed && (
          <Link
            href="/dashboard"
            className="flex items-center h-9 shrink-0 hover:opacity-80 transition-opacity"
          >
            <img
              src="/sipadin.png"
              alt="SIPADIN Logo"
              className="h-8 w-auto object-contain"
            />
          </Link>
        )}

        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={toggleCollapse}
          title={isCollapsed ? "Perluas Sidebar (Ctrl+B)" : "Ciutkan Sidebar (Ctrl+B)"}
          aria-label={isCollapsed ? "Perluas Sidebar (Ctrl+B)" : "Ciutkan Sidebar (Ctrl+B)"}
          className="text-muted-foreground hover:text-foreground shrink-0"
        >
          {isCollapsed ? (
            <PanelLeftOpen className="size-4" />
          ) : (
            <PanelLeftClose className="size-4" />
          )}
        </Button>
      </div>

      {/* Navigation */}
      <DashboardNav role={role} collapsed={isCollapsed} />

      {/* User Footer */}
      <div
        className={cn(
          "border-t border-border/60 flex-shrink-0",
          isCollapsed ? "p-2 flex flex-col items-center gap-2" : "p-3 space-y-2.5"
        )}
      >
        <div
          className={cn(
            "flex items-center",
            isCollapsed ? "justify-center" : "gap-2.5 px-1"
          )}
          title={isCollapsed ? `${userName || ""} (${teamName || ""})` : undefined}
        >
          <Avatar className="size-8 shrink-0">
            <AvatarFallback className="bg-primary/10 text-primary text-xs font-bold">
              {initials}
            </AvatarFallback>
          </Avatar>
          {!isCollapsed && (
            <>
              <div className="flex-1 min-w-0">
                <p className="text-foreground text-xs font-semibold truncate">
                  {userName}
                </p>
                <p className="text-muted-foreground text-[11px] truncate">
                  {teamName}
                </p>
              </div>
              <StatusBadge tone="primary" className="text-[10px] px-1.5 py-0 shrink-0">
                {role === "SUPER_ADMIN" ? "Admin" : "Tim"}
              </StatusBadge>
            </>
          )}
        </div>

        <form action={logoutAction} className="w-full">
          {isCollapsed ? (
            <Tooltip.Provider delay={120}>
              <Tooltip.Root>
                <Tooltip.Trigger
                  render={
                    <Button
                      type="submit"
                      variant="destructive"
                      size="icon-sm"
                      aria-label="Keluar"
                      className="w-full"
                    />
                  }
                >
                  <LogOut className="size-4" />
                </Tooltip.Trigger>
                <Tooltip.Portal>
                  <Tooltip.Positioner side="right" sideOffset={10} className="z-50">
                    <Tooltip.Popup className="rounded-md bg-foreground px-2.5 py-1 text-xs font-medium text-background shadow-md">
                      Keluar
                    </Tooltip.Popup>
                  </Tooltip.Positioner>
                </Tooltip.Portal>
              </Tooltip.Root>
            </Tooltip.Provider>
          ) : (
            <Button
              type="submit"
              variant="destructive"
              size="sm"
              className="w-full justify-center"
            >
              <LogOut className="size-3.5" />
              Keluar
            </Button>
          )}
        </form>
      </div>
    </aside>
  );
}
