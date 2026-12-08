"use client";

import { useState } from "react";
import { toast } from "sonner";
import Link from "next/link";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useDebouncedCallback } from "use-debounce";
import {
  Loader2,
  Plus,
  Trash2,
  Settings2,
  PieChart,
  ChevronRight,
  Calendar,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  PageHeader,
  SectionCard,
  FilterToolbar,
  PaginationBar,
  BaseModal,
  ActionMenu,
  StatusBadge,
  EmptyState,
} from "@/components/shared";
import { createTahunAnggaran, deleteTahunAnggaran } from "@/app/actions/anggaran";
import { formatCurrency } from "@/lib/utils";
import MobileBottomNav from "@/components/dashboard/MobileBottomNav";

type TahunAnggaranSummary = {
  id: string;
  tahun: string;
  totalPagu: bigint;
  totalSisa: bigint;
};

type AnggaranListProps = {
  initialData: TahunAnggaranSummary[];
  totalData: number;
  totalPages: number;
  currentPage: number;
  searchQuery: string;
  isSuperAdmin?: boolean;
};

export default function AnggaranList({
  initialData,
  totalData,
  totalPages,
  currentPage,
  searchQuery,
  isSuperAdmin = false,
}: AnggaranListProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [localSearch, setLocalSearch] = useState(searchQuery || "");
  const [loading, setLoading] = useState(false);
  const [isTahunOpen, setIsTahunOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const handleCreateTahun = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    const formData = new FormData(e.currentTarget);
    const tahun = formData.get("tahun") as string;

    try {
      await createTahunAnggaran(tahun);
      setIsTahunOpen(false);
      window.location.reload();
    } catch (err: any) {
      toast.error(err.message || "Gagal membuat Tahun Anggaran");
    }
    setLoading(false);
  };

  const handleDeleteTahun = (id: string) => {
    setDeleteId(id);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    setLoading(true);
    try {
      await deleteTahunAnggaran(deleteId);
      window.location.reload();
    } catch (err: any) {
      toast.error(err.message || "Gagal menghapus Tahun Anggaran");
    }
    setLoading(false);
    setDeleteDialogOpen(false);
    setDeleteId(null);
  };

  const handleSearch = useDebouncedCallback((term: string) => {
    const params = new URLSearchParams(searchParams);
    params.set("page", "1");
    if (term) {
      params.set("q", term);
    } else {
      params.delete("q");
    }
    router.replace(`${pathname}?${params.toString()}`);
  }, 300);

  const createPageUrl = (pageNumber: number) => {
    const params = new URLSearchParams(searchParams);
    if (pageNumber > 1) {
      params.set("page", pageNumber.toString());
    } else {
      params.delete("page");
    }
    const qs = params.toString();
    return qs ? `${pathname}?${qs}` : pathname;
  };

  const currentYear = new Date().getFullYear();

  return (
    <>
      {/* Konfirmasi Hapus (BaseModal) */}
      <BaseModal
        open={deleteDialogOpen}
        onOpenChange={(val) => {
          setDeleteDialogOpen(val);
          if (!val) setDeleteId(null);
        }}
        title="Hapus Tahun Anggaran"
        description="Tindakan ini akan menghapus seluruh kegiatan dan rekening di dalamnya."
        size="sm"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading}
              onClick={() => {
                setDeleteDialogOpen(false);
                setDeleteId(null);
              }}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={confirmDelete}
              disabled={loading}
            >
              {loading && <Loader2 className="size-3.5 animate-spin" />}
              Hapus
            </Button>
          </>
        }
      >
        <p className="text-xs sm:text-[13px] text-muted-foreground">
          Yakin ingin menghapus Tahun Anggaran ini beserta seluruh isinya?
        </p>
      </BaseModal>

      {/* Buat Tahun Anggaran (BaseModal) */}
      <BaseModal
        open={isTahunOpen}
        onOpenChange={setIsTahunOpen}
        title="Buat Tahun Anggaran"
        description="Tambahkan periode tahun anggaran baru."
        size="sm"
      >
        <form onSubmit={handleCreateTahun} className="space-y-4">
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Tahun (Misal: 2026)</Label>
            <Input name="tahun" required placeholder="2026" />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-border/60">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsTahunOpen(false)}
              disabled={loading}
            >
              Batal
            </Button>
            <Button type="submit" size="sm" disabled={loading}>
              {loading && <Loader2 className="size-3.5 animate-spin" />}
              Simpan
            </Button>
          </div>
        </form>
      </BaseModal>

      <div className="space-y-4">
        <PageHeader
          title="Tahun Anggaran"
          description="Kelola Tahun Anggaran dan alokasi pagu dana."
          badge={
            <StatusBadge tone="neutral" className="tabular-nums">
              {totalData} Tahun
            </StatusBadge>
          }
          actions={
            <div className="hidden lg:flex items-center gap-2">
              <Link href={`/dashboard/tahun-anggaran/serapan?tahun=${currentYear}`}>
                <Button variant="outline" size="sm">
                  <PieChart className="size-3.5" />
                  Serapan
                </Button>
              </Link>
              {isSuperAdmin && (
                <Button size="sm" onClick={() => setIsTahunOpen(true)}>
                  <Plus className="size-3.5" />
                  Tambah
                </Button>
              )}
            </div>
          }
        />

        <FilterToolbar
          searchValue={localSearch}
          onSearchChange={(val) => {
            setLocalSearch(val);
            handleSearch(val);
          }}
          searchPlaceholder="Cari tahun anggaran..."
        />

        <SectionCard
          noPadding
          footer={
            totalData > 0 ? (
              <PaginationBar
                currentPage={currentPage}
                totalPages={totalPages}
                totalItems={totalData}
                pageSize={12}
                getPageHref={createPageUrl}
                itemLabel="tahun"
              />
            ) : undefined
          }
        >
          {initialData.length === 0 ? (
            <EmptyState
              icon={<Calendar />}
              title={searchQuery ? "Tidak ditemukan" : "Belum ada Tahun Anggaran"}
              description={
                searchQuery
                  ? "Coba ubah kata kunci pencarian Anda."
                  : "Tambahkan Tahun Anggaran baru untuk mulai mengelola pagu."
              }
            />
          ) : (
            <>
              {/* Desktop: Anti-Melar Fixed Table */}
              <div className="hidden md:block w-full">
                <Table className="table-fixed w-full">
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="w-32">Tahun</TableHead>
                      <TableHead className="text-right">Total Pagu</TableHead>
                      <TableHead className="text-right">Sisa Pagu</TableHead>
                      <TableHead className="w-12 text-center"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {initialData.map((tahun) => (
                      <TableRow key={tahun.id}>
                        <TableCell className="font-semibold text-foreground tabular-nums">
                          <Link
                            href={`/dashboard/tahun-anggaran/${tahun.tahun}`}
                            className="hover:text-primary transition-colors"
                          >
                            TA {tahun.tahun}
                          </Link>
                        </TableCell>
                        <TableCell className="text-right font-medium text-foreground whitespace-nowrap tabular-nums">
                          {formatCurrency(Number(tahun.totalPagu))}
                        </TableCell>
                        <TableCell className="text-right font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap tabular-nums">
                          {formatCurrency(Number(tahun.totalSisa))}
                        </TableCell>
                        <TableCell className="text-center">
                          <ActionMenu
                            label="Aksi Tahun Anggaran"
                            items={[
                              {
                                label: "Kelola",
                                icon: <Settings2 />,
                                onClick: () =>
                                  router.push(`/dashboard/tahun-anggaran/${tahun.tahun}`),
                              },
                              {
                                label: "Hapus",
                                icon: <Trash2 />,
                                variant: "destructive",
                                separatorBefore: true,
                                onClick: () => handleDeleteTahun(tahun.id),
                              },
                            ]}
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile: Compact List Cards */}
              <div className="md:hidden divide-y divide-border/60">
                {initialData.map((tahun) => (
                  <div key={tahun.id} className="p-3 flex items-center justify-between gap-3">
                    <Link
                      href={`/dashboard/tahun-anggaran/${tahun.tahun}`}
                      className="flex-1 min-w-0 space-y-1"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-foreground tabular-nums">
                          TA {tahun.tahun}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <span className="text-[10px] text-muted-foreground block">
                            Total Pagu
                          </span>
                          <span className="font-semibold text-foreground tabular-nums">
                            {formatCurrency(Number(tahun.totalPagu))}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-muted-foreground block">
                            Sisa Pagu
                          </span>
                          <span className="font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                            {formatCurrency(Number(tahun.totalSisa))}
                          </span>
                        </div>
                      </div>
                    </Link>

                    <ActionMenu
                      label="Aksi Tahun Anggaran"
                      items={[
                        {
                          label: "Kelola",
                          icon: <Settings2 />,
                          onClick: () =>
                            router.push(`/dashboard/tahun-anggaran/${tahun.tahun}`),
                        },
                        {
                          label: "Hapus",
                          icon: <Trash2 />,
                          variant: "destructive",
                          separatorBefore: true,
                          onClick: () => handleDeleteTahun(tahun.id),
                        },
                      ]}
                    />
                  </div>
                ))}
              </div>
            </>
          )}
        </SectionCard>

        <MobileBottomNav
          primaryAction={
            isSuperAdmin ? (
              <Button
                onClick={() => setIsTahunOpen(true)}
                className="w-full h-10 font-semibold text-xs"
              >
                <Plus className="size-4" />
                Tambah
              </Button>
            ) : (
              <Link
                href={`/dashboard/tahun-anggaran/serapan?tahun=${currentYear}`}
                className="block w-full"
              >
                <Button className="w-full h-10 font-semibold text-xs">
                  <PieChart className="size-4" />
                  Serapan
                </Button>
              </Link>
            )
          }
          secondaryDrawer={{
            title: "Opsi Tahun Anggaran",
            description: "Akses visualisasi dan laporan serapan anggaran",
            children: (close) => (
              <Link
                href={`/dashboard/tahun-anggaran/serapan?tahun=${currentYear}`}
                onClick={close}
                className="flex items-center justify-between p-3 rounded-xl hover:bg-muted/60 transition-colors group"
              >
                <div className="flex items-center gap-3">
                  <div className="size-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <PieChart className="size-4" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-foreground group-hover:text-primary">
                      Serapan Anggaran
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Pantau grafik realisasi per kegiatan &amp; rekening
                    </p>
                  </div>
                </div>
                <ChevronRight className="size-4 text-muted-foreground group-hover:text-primary" />
              </Link>
            ),
          }}
        />
      </div>
    </>
  );
}
