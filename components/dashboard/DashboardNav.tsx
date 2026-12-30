"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Tooltip } from "@base-ui/react/tooltip";
import {
  LayoutDashboard,
  FileText,
  Users,
  Store,
  Calendar,
  CalendarDays,
  PlusCircle,
  PenBox,
  ClipboardCheck,
  Info,
  UserCheck,
  Trash2,
  RefreshCw,
  Wallet,
  Sparkles,
} from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { useSidebar } from "./SidebarProvider";

const navMain = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/spj/buat", label: "Buat SPJ", icon: PlusCircle },
  { href: "/dashboard/spj", label: "Daftar SPJ", icon: FileText, exact: true },
  { href: "/dashboard/arus-kas", label: "Arus Kas", icon: Wallet },
  { href: "/dashboard/tahun-anggaran", label: "Tahun Anggaran", icon: Calendar },
];

const navTambahan = [
  { href: "/dashboard/recap", label: "SIPADIN Recap", icon: Sparkles },
  { href: "/dashboard/agenda", label: "Agenda Tim", icon: CalendarDays },
  { href: "/dashboard/presensi", label: "Presensi Digital", icon: ClipboardCheck },
  { href: "/dashboard/naskah-dinas", label: "Naskah Dinas", icon: PenBox },
];

const navInformasi = [
  { href: "/dashboard/tentang", label: "Tentang Aplikasi", icon: Info, exact: true },
];

const navMaster = [
  { href: "/dashboard/pegawai-internal", label: "Pegawai Internal", icon: UserCheck },
  { href: "/dashboard/pegawai", label: "Master Pegawai", icon: Users },
  { href: "/dashboard/vendor", label: "Master Vendor", icon: Store },
];

const navSuperAdmin = [
  { href: "/dashboard/akun", label: "Master Akun", icon: Users },
  ...(process.env.NODE_ENV !== "production"
    ? [{ href: "/dashboard/migrasi", label: "Migrasi Data V1", icon: RefreshCw }]
    : []),
  { href: "/dashboard/recycle-bin", label: "Recycle Bin", icon: Trash2 },
];

function NavLink({
  href,
  label,
  icon: Icon,
  exact = false,
  collapsed = false,
}: {
  href: string;
  label: string;
  icon: React.ElementType;
  exact?: boolean;
  collapsed?: boolean;
}) {
  const pathname = usePathname();
  const { close } = useSidebar();

  const isActive = exact
    ? pathname === href
    : pathname === href || pathname.startsWith(`${href}/`);

  const linkEl = (
    <Link
      href={href}
      onClick={close}
      aria-label={collapsed ? label : undefined}
      className={cn(
        "w-full flex items-center rounded-lg text-[13px] transition-colors font-medium",
        collapsed ? "justify-center h-9 px-0" : "gap-2.5 px-2.5 py-2",
        isActive
          ? "bg-primary/10 text-primary font-semibold"
          : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
      )}
    >
      <Icon className="size-4 shrink-0" />
      {!collapsed && <span className="truncate">{label}</span>}
    </Link>
  );

  if (!collapsed) {
    return linkEl;
  }

  return (
    <Tooltip.Root>
      <Tooltip.Trigger render={linkEl} />
      <Tooltip.Portal>
        <Tooltip.Positioner side="right" sideOffset={10} className="z-50">
          <Tooltip.Popup className="rounded-md bg-foreground px-2.5 py-1 text-xs font-medium text-background shadow-md animate-in fade-in-0 zoom-in-95 duration-100">
            {label}
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

function NavGroup({
  title,
  items,
  collapsed,
  showSeparator = true,
}: {
  title: string;
  items: Array<{ href: string; label: string; icon: React.ElementType; exact?: boolean }>;
  collapsed: boolean;
  showSeparator?: boolean;
}) {
  return (
    <>
      {showSeparator && (
        <Separator className={cn("bg-border/60", collapsed ? "my-2" : "my-2.5")} />
      )}
      {!collapsed && (
        <p className="text-muted-foreground/70 text-[10px] font-semibold uppercase tracking-widest px-2.5 mb-1.5">
          {title}
        </p>
      )}
      <div className="space-y-0.5">
        {items.map((item) => (
          <NavLink key={item.href} {...item} collapsed={collapsed} />
        ))}
      </div>
    </>
  );
}

export default function DashboardNav({
  role,
  collapsed = false,
}: {
  role: string;
  collapsed?: boolean;
}) {
  return (
    <Tooltip.Provider delay={120}>
      <nav
        className={cn(
          "flex-1 py-3 overflow-y-auto no-scrollbar",
          collapsed ? "px-2" : "px-2.5"
        )}
      >
        <NavGroup
          title="Menu Utama"
          items={navMain}
          collapsed={collapsed}
          showSeparator={false}
        />
        <NavGroup
          title="Menu Tambahan"
          items={navTambahan}
          collapsed={collapsed}
        />
        <NavGroup
          title="Data Master"
          items={navMaster}
          collapsed={collapsed}
        />
        <NavGroup
          title="Informasi"
          items={navInformasi}
          collapsed={collapsed}
        />
        {role === "SUPER_ADMIN" && (
          <NavGroup
            title="Super Admin"
            items={navSuperAdmin}
            collapsed={collapsed}
          />
        )}
      </nav>
    </Tooltip.Provider>
  );
}
