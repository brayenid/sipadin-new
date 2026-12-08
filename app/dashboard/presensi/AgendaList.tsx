"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Search,
  Plus,
  Calendar,
  MapPin,
  Clock,
  ExternalLink,
  CheckCircle2,
  Trash2,
  Users,
  BarChart3,
  CheckCheck,
  Eye,
  Camera,
  Download,
  ChevronRight,
  Copy,
} from "lucide-react";
import {
  PageHeader,
  SummaryGrid,
  SummaryCard,
  SectionCard,
  DropdownButton,
  CompactSelect,
  StatusBadge,
  ActionMenu,
  PaginationBar,
  EmptyState,
} from "@/components/shared";
import MobileBottomNav from "@/components/dashboard/MobileBottomNav";
import { formatWita } from "@/lib/date-utils";
import { deleteAgendaAbsensi, updateAgendaAbsensi } from "@/app/actions/absensi";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

type AgendaItem = {
  id: string;
  publicToken?: string | null;
  namaKegiatan: string;
  hari: string | null;
  tanggal: Date;
  waktu: string | null;
  waktuBukaAbsen?: Date | string | null;
  waktuTutupAbsen?: Date | string | null;
  tempat: string;
  deskripsi: string | null;
  targetPeserta: string | null;
  requireLocation?: boolean;
  requirePhoto?: boolean;
  isRecurring?: boolean;
  recurringDays?: string[];
  recurringJamBuka?: string | null;
  recurringJamTutup?: string | null;
  kategori?: string | null;
  status: "BERLANGSUNG" | "SELESAI" | "DIBATALKAN";
  driveUrl: string | null;
  stats: {
    total: number;
    hadir: number;
    mewakili: number;
    tidakHadir: number;
    izin: number;
    persentase: number;
  };
};

const NAMA_BULAN = [
  { value: "ALL", label: "Seluruh Bulan" },
  { value: "1", label: "Januari" },
  { value: "2", label: "Februari" },
  { value: "3", label: "Maret" },
  { value: "4", label: "April" },
  { value: "5", label: "Mei" },
  { value: "6", label: "Juni" },
  { value: "7", label: "Juli" },
  { value: "8", label: "Agustus" },
  { value: "9", label: "September" },
  { value: "10", label: "Oktober" },
  { value: "11", label: "November" },
  { value: "12", label: "Desember" },
];

export default function AgendaList({
  initialData,
  totalPejabatTerdaftar,
  selectedYear = "",
  selectedBulan = "ALL",
  customStartDate = "",
  customEndDate = "",
}: {
  initialData: AgendaItem[];
  totalPejabatTerdaftar: number;
  allPegawai?: any[];
  selectedYear?: string;
  selectedBulan?: string;
  customStartDate?: string;
  customEndDate?: string;
}) {
  const router = useRouter();
  const [data, setData] = useState<AgendaItem[]>(initialData);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("ALL");
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; nama: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [finishingId, setFinishingId] = useState<string | null>(null);

  const handleCopyLinkMessage = async (item: AgendaItem) => {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const token = item.publicToken || item.id;
    const publicAbsenUrl = `${origin}/p/presensi/${token}`;

    const hourMatch = (item.waktu || "").match(/(\d{1,2})/);
    const hour = hourMatch ? parseInt(hourMatch[1], 10) : 9;
    const salam =
      hour < 11
        ? "Selamat pagi"
        : hour < 15
        ? "Selamat siang"
        : hour < 18
        ? "Selamat sore"
        : "Selamat malam";

    let textToCopy = `${salam} Bapak/Ibu 🙏\n\nDengan hormat, kami sampaikan link Website Presensi Kehadiran untuk kegiatan:\n📌 *${item.namaKegiatan}*`;

    if (item.tanggal) {
      textToCopy += `\n📅 Hari, Tanggal: ${formatWita(item.tanggal, "EEEE, dd MMMM yyyy")}`;
    }
    if (item.waktu) {
      textToCopy += `\n⏰ Waktu Pelaksanaan: ${item.waktu}`;
    }
    if (item.tempat) {
      textToCopy += `\n📍 Tempat: ${item.tempat}`;
    }
    if (item.waktuBukaAbsen && item.waktuTutupAbsen) {
      const jamBuka = formatWita(item.waktuBukaAbsen, "HH:mm");
      const jamTutup = formatWita(item.waktuTutupAbsen, "HH:mm");
      textToCopy += `\n⏳ Rentang Presensi: ${jamBuka} s/d ${jamTutup} WITA`;
    }

    textToCopy += `\n\n${publicAbsenUrl}\n\nAtas perhatian dan partisipasinya kami ucapkan terima kasih 🙏`;

    try {
      await navigator.clipboard.writeText(textToCopy);
      toast.success("Tautan & pesan presensi berhasil disalin");
    } catch {
      toast.error("Gagal menyalin tautan ke clipboard");
    }
  };

  const handleToggleStatus = async (item: AgendaItem) => {
    const nextStatus = item.status === "SELESAI" ? "BERLANGSUNG" : "SELESAI";
    setFinishingId(item.id);
    try {
      await updateAgendaAbsensi(item.id, { status: nextStatus });
      setData((prev) =>
        prev.map((row) => (row.id === item.id ? { ...row, status: nextStatus } : row))
      );
      toast.success(
        nextStatus === "SELESAI"
          ? `"${item.namaKegiatan}" ditandai selesai.`
          : `"${item.namaKegiatan}" diaktifkan kembali.`
      );
      router.refresh();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Gagal mengubah status acara.";
      toast.error(msg);
    } finally {
      setFinishingId(null);
    }
  };

  const renderStatusButton = (item: AgendaItem) => {
    const finished = item.status === "SELESAI";
    return (
      <button
        type="button"
        onClick={() => handleToggleStatus(item)}
        disabled={finishingId === item.id}
        title={finished ? "Klik untuk aktifkan kembali" : "Klik untuk tandai selesai"}
        className="inline-flex rounded-full cursor-pointer transition-opacity hover:opacity-75 disabled:opacity-50 disabled:cursor-wait focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {finished ? (
          <StatusBadge tone="success" icon={<CheckCheck />}>
            Selesai
          </StatusBadge>
        ) : (
          <StatusBadge tone="warning" icon={<Clock />}>
            Aktif
          </StatusBadge>
        )}
      </button>
    );
  };

  const handleQuickFinish = async (item: AgendaItem) => {
    setFinishingId(item.id);
    try {
      await updateAgendaAbsensi(item.id, { status: "SELESAI" });
      setData((prev) =>
        prev.map((row) => (row.id === item.id ? { ...row, status: "SELESAI" } : row))
      );
      toast.success(`"${item.namaKegiatan}" ditandai selesai.`);
      router.refresh();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Gagal menyelesaikan acara.";
      toast.error(msg);
    } finally {
      setFinishingId(null);
    }
  };

  // Filter Waktu State
  const [startDateInput, setStartDateInput] = useState(customStartDate);
  const [endDateInput, setEndDateInput] = useState(customEndDate);
  const [isCustomRange, setIsCustomRange] = useState(!!(customStartDate && customEndDate));

  React.useEffect(() => {
    setData(initialData);
  }, [initialData]);

  const updateFilters = (newParams: {
    tahun?: string;
    bulan?: string;
    startDate?: string;
    endDate?: string;
  }) => {
    const params = new URLSearchParams();
    const yr = newParams.tahun !== undefined ? newParams.tahun : selectedYear;
    const bln = newParams.bulan !== undefined ? newParams.bulan : selectedBulan;
    const sDate = newParams.startDate !== undefined ? newParams.startDate : startDateInput;
    const eDate = newParams.endDate !== undefined ? newParams.endDate : endDateInput;

    if (yr) params.set("tahun", yr);
    if (sDate && eDate) {
      params.set("startDate", sDate);
      params.set("endDate", eDate);
    } else if (bln && bln !== "ALL") {
      params.set("bulan", bln);
    }

    router.push(`?${params.toString()}`);
  };

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;

    setIsDeleting(true);
    try {
      await deleteAgendaAbsensi(deleteTarget.id);
      setData((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      toast.success("Agenda berhasil dihapus");
      setDeleteTarget(null);
      router.refresh();
    } catch (err: any) {
      toast.error(err.message || "Gagal menghapus agenda");
    } finally {
      setIsDeleting(false);
    }
  };

  const filteredData = data.filter((item) => {
    const matchSearch =
      item.namaKegiatan.toLowerCase().includes(search.toLowerCase()) ||
      item.tempat.toLowerCase().includes(search.toLowerCase());

    const matchStatus = filterStatus === "ALL" || item.status === filterStatus;

    return matchSearch && matchStatus;
  });

  const paginatedData = filteredData.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );
  const totalPages = Math.max(1, Math.ceil(filteredData.length / itemsPerPage));

  const totalAgenda = data.length;
  const countBerlangsung = data.filter((d) => d.status === "BERLANGSUNG").length;
  const countSelesai = data.filter((d) => d.status === "SELESAI").length;

  const yearOptions = [
    { value: "", label: "Semua Tahun" },
    ...Array.from(
      { length: new Date().getFullYear() - 2024 + 2 },
      (_, i) => 2024 + i
    )
      .reverse()
      .map((yr) => ({ value: String(yr), label: `TA ${yr}` })),
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Presensi Digital"
        description="Pencatatan dan rekapitulasi kehadiran resmi Pegawai pada seluruh kegiatan dinas."
        badge={
          <StatusBadge tone="neutral" className="tabular-nums">
            {totalAgenda} Agenda
          </StatusBadge>
        }
        actions={
          <div className="hidden lg:flex items-center gap-2">
            <DropdownButton
              label="Lainnya"
              variant="outline"
              size="sm"
              items={[
                {
                  label: "Buat Banyak (Excel)",
                  icon: <Plus />,
                  href: "/dashboard/presensi/buat-banyak",
                },
                {
                  label: "Rekapitulasi Kehadiran",
                  icon: <BarChart3 />,
                  separatorBefore: true,
                  onClick: () => router.push("/dashboard/presensi/rekap"),
                },
                {
                  label: "Master Pegawai",
                  icon: <Users />,
                  onClick: () => router.push("/dashboard/presensi/pejabat"),
                },
                {
                  label: "Backup JSON",
                  icon: <Download />,
                  separatorBefore: true,
                  onClick: () => {
                    if (typeof window !== "undefined") {
                      window.location.href = "/api/presensi/export-json";
                    }
                  },
                },
              ]}
            />
            <Link href="/dashboard/presensi/buat">
              <Button size="sm">
                <Plus className="size-3.5" />
                Buat Agenda
              </Button>
            </Link>
          </div>
        }
      />

      {/* Uniform Summary Grid (horizontal scroll on mobile, 4 columns on desktop) */}
      <SummaryGrid columns={4}>
        <SummaryCard
          title="Total Agenda"
          value={totalAgenda.toString()}
          subtitle="Kegiatan tercatat"
          icon={<Calendar />}
          tone="primary"
        />
        <SummaryCard
          title="Berlangsung"
          value={countBerlangsung.toString()}
          subtitle="Perlu pengisian hadir"
          icon={<Clock />}
          tone="amber"
        />
        <SummaryCard
          title="Selesai"
          value={countSelesai.toString()}
          subtitle="Absensi tuntas"
          icon={<CheckCircle2 />}
          tone="emerald"
        />
        <SummaryCard
          title="Pegawai Ditetapkan"
          value={totalPejabatTerdaftar.toString()}
          subtitle={
            <Link
              href="/dashboard/presensi/pejabat"
              className="text-primary hover:underline font-medium"
            >
              Kelola Daftar →
            </Link>
          }
          icon={<Users />}
          tone="slate"
        />
      </SummaryGrid>

      {/* Main Content List */}
      <SectionCard
        noPadding
        footer={
          filteredData.length > 0 ? (
            <PaginationBar
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={filteredData.length}
              pageSize={itemsPerPage}
              onPageChange={setCurrentPage}
              itemLabel="agenda"
            />
          ) : undefined
        }
      >
        {/* Filter Bar (Unified h-9) */}
        <div className="p-3 sm:p-3.5 border-b border-border/60 bg-muted/25 flex flex-col lg:flex-row lg:items-center justify-between gap-2">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1">
            <div className="relative flex-1 max-w-xs">
              <Search className="size-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
              <Input
                placeholder="Cari kegiatan atau lokasi..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setCurrentPage(1);
                }}
                className="pl-8 h-9 text-xs bg-card"
              />
            </div>

            <CompactSelect
              aria-label="Filter status"
              value={filterStatus}
              onChange={(e) => {
                setFilterStatus(e.target.value);
                setCurrentPage(1);
              }}
              options={[
                { value: "ALL", label: `Semua (${totalAgenda})` },
                { value: "BERLANGSUNG", label: `Berlangsung (${countBerlangsung})` },
                { value: "SELESAI", label: `Selesai (${countSelesai})` },
              ]}
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <CompactSelect
              aria-label="Filter tahun"
              value={selectedYear || new Date().getFullYear().toString()}
              onChange={(e) => updateFilters({ tahun: e.target.value })}
              options={yearOptions}
            />

            <CompactSelect
              aria-label="Filter bulan"
              value={isCustomRange ? "ALL" : selectedBulan}
              disabled={isCustomRange}
              onChange={(e) =>
                updateFilters({ bulan: e.target.value, startDate: "", endDate: "" })
              }
              options={NAMA_BULAN}
            />

            <Button
              type="button"
              variant={isCustomRange ? "default" : "outline"}
              size="default"
              onClick={() => {
                if (isCustomRange) {
                  setIsCustomRange(false);
                  setStartDateInput("");
                  setEndDateInput("");
                  updateFilters({ startDate: "", endDate: "" });
                } else {
                  setIsCustomRange(true);
                }
              }}
              className="text-xs px-2.5"
            >
              <Calendar className="size-3.5" />
              Rentang
            </Button>

            {isCustomRange && (
              <div className="flex items-center gap-1.5">
                <Input
                  type="date"
                  value={startDateInput}
                  onChange={(e) => setStartDateInput(e.target.value)}
                  className="text-xs h-9 w-32 bg-card"
                />
                <span className="text-xs text-muted-foreground">-</span>
                <Input
                  type="date"
                  value={endDateInput}
                  onChange={(e) => setEndDateInput(e.target.value)}
                  className="text-xs h-9 w-32 bg-card"
                />
                <Button
                  type="button"
                  size="default"
                  onClick={() => {
                    if (startDateInput && endDateInput) {
                      updateFilters({
                        startDate: startDateInput,
                        endDate: endDateInput,
                      });
                    }
                  }}
                  className="text-xs px-2.5"
                >
                  OK
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Data View */}
        {paginatedData.length === 0 ? (
          <EmptyState
            icon={<Calendar />}
            title="Belum ada agenda presensi"
            description="Coba ubah filter atau buat agenda presensi baru."
          />
        ) : (
          <>
            {/* Desktop: Anti-Melar Fixed Table */}
            <div className="hidden md:block w-full">
              <Table className="table-fixed w-full">
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-10 text-center">No</TableHead>
                    <TableHead>Kegiatan &amp; Lokasi</TableHead>
                    <TableHead className="w-36">Waktu</TableHead>
                    <TableHead className="w-32 text-center">Kehadiran</TableHead>
                    <TableHead className="w-24 text-center">Status</TableHead>
                    <TableHead className="w-24 text-center">Arsip</TableHead>
                    <TableHead className="w-12 text-center"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedData.map((item, idx) => {
                    const isFinished = item.status === "SELESAI";
                    const rowNumber = (currentPage - 1) * itemsPerPage + idx + 1;

                    return (
                      <TableRow key={item.id}>
                        <TableCell className="text-center text-xs font-medium text-muted-foreground tabular-nums">
                          {rowNumber}
                        </TableCell>

                        <TableCell>
                          <div className="min-w-0">
                            <Link
                              href={`/dashboard/presensi/${item.id}`}
                              className="font-semibold text-foreground hover:text-primary transition-colors line-clamp-2 leading-snug text-[13px]"
                              title={item.namaKegiatan}
                            >
                              {item.namaKegiatan}
                            </Link>
                            <div className="flex flex-wrap items-center gap-1 mt-1">
                              {item.isRecurring && (
                                <StatusBadge tone="primary" className="text-[10px] py-0">
                                  Rutin
                                </StatusBadge>
                              )}
                              {item.targetPeserta && (
                                <StatusBadge tone="neutral" className="text-[10px] py-0">
                                  {item.targetPeserta}
                                </StatusBadge>
                              )}
                              {item.requirePhoto !== false && (
                                <StatusBadge tone="info" icon={<Camera />} className="text-[10px] py-0">
                                  Selfie
                                </StatusBadge>
                              )}
                              {item.requireLocation !== false && (
                                <StatusBadge tone="primary" icon={<MapPin />} className="text-[10px] py-0">
                                  GPS
                                </StatusBadge>
                              )}
                            </div>
                          </div>
                        </TableCell>

                        <TableCell className="text-xs">
                          {item.isRecurring ? (
                            <div>
                              <div className="font-semibold text-foreground truncate">
                                Rutin ({item.recurringDays?.join(", ") || "Pekan"})
                              </div>
                              <div className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5 tabular-nums">
                                <Clock className="size-3 shrink-0" />
                                {item.recurringJamBuka && item.recurringJamTutup
                                  ? `${item.recurringJamBuka}-${item.recurringJamTutup}`
                                  : item.waktu || "-"}
                              </div>
                            </div>
                          ) : (
                            <div>
                              <div className="font-medium text-foreground whitespace-nowrap tabular-nums">
                                {formatWita(item.tanggal, "dd MMM yyyy")}
                              </div>
                              <div className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5 tabular-nums truncate">
                                <Clock className="size-3 shrink-0" />
                                {item.waktu || "-"}
                              </div>
                            </div>
                          )}
                        </TableCell>

                        <TableCell className="text-center text-xs">
                          <div className="font-bold text-foreground tabular-nums">
                            {item.stats.persentase}%
                          </div>
                          <div className="text-[10px] text-muted-foreground mt-0.5 tabular-nums">
                            <span className="text-emerald-600 font-semibold">
                              {item.stats.hadir}
                            </span>
                            {item.stats.mewakili > 0 && (
                              <span className="text-amber-600"> +{item.stats.mewakili}</span>
                            )}
                            <span> / {item.stats.total}</span>
                          </div>
                          <div className="w-full bg-muted rounded-full h-1.5 mt-1 overflow-hidden">
                            <div
                              className="bg-primary h-1.5 rounded-full"
                              style={{ width: `${Math.min(100, item.stats.persentase)}%` }}
                            />
                          </div>
                        </TableCell>

                        <TableCell className="text-center">
                          {renderStatusButton(item)}
                        </TableCell>

                        <TableCell className="text-center">
                          {item.driveUrl ? (
                            <a
                              href={item.driveUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary bg-primary/10 hover:bg-primary/15 px-2 py-0.5 rounded-md whitespace-nowrap"
                            >
                              <ExternalLink className="size-3" />
                              Drive
                            </a>
                          ) : (
                            <span className="text-[11px] text-muted-foreground/60 italic">
                              Belum ada
                            </span>
                          )}
                        </TableCell>

                        <TableCell className="text-center">
                          <ActionMenu
                            label="Aksi Agenda"
                            items={[
                              {
                                label: "Kelola",
                                icon: <Eye />,
                                onClick: () => router.push(`/dashboard/presensi/${item.id}`),
                              },
                              {
                                label: "Salin Tautan",
                                icon: <Copy />,
                                onClick: () => handleCopyLinkMessage(item),
                              },
                              ...(!isFinished
                                ? [
                                    {
                                      label: "Selesaikan Acara",
                                      icon: <CheckCheck />,
                                      disabled: finishingId === item.id,
                                      onClick: () => handleQuickFinish(item),
                                    },
                                  ]
                                : []),
                              {
                                label: "Hapus",
                                icon: <Trash2 />,
                                variant: "destructive",
                                separatorBefore: true,
                                disabled: isDeleting && deleteTarget?.id === item.id,
                                onClick: () =>
                                  setDeleteTarget({ id: item.id, nama: item.namaKegiatan }),
                              },
                            ]}
                          />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            {/* Mobile: Compact List Cards */}
            <div className="md:hidden divide-y divide-border/60">
              {paginatedData.map((item) => {
                const isFinished = item.status === "SELESAI";
                return (
                  <div key={item.id} className="p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      {renderStatusButton(item)}
                      <span className="text-[11px] text-muted-foreground tabular-nums">
                        {formatWita(item.tanggal, "dd MMM yyyy")}
                      </span>
                    </div>

                    <Link
                      href={`/dashboard/presensi/${item.id}`}
                      className="block space-y-1"
                    >
                      <p className="text-xs font-semibold text-foreground line-clamp-2 leading-snug">
                        {item.namaKegiatan}
                      </p>
                      <div className="flex items-center gap-2 text-[11px] text-muted-foreground tabular-nums">
                        <span>Kehadiran: <strong className="text-foreground">{item.stats.persentase}%</strong> ({item.stats.hadir}/{item.stats.total})</span>
                      </div>
                    </Link>

                    <div className="flex items-center justify-between pt-1 border-t border-border/40">
                      <div className="flex items-center gap-1">
                        {item.requirePhoto !== false && (
                          <StatusBadge tone="info" className="text-[10px] py-0">Selfie</StatusBadge>
                        )}
                        {item.requireLocation !== false && (
                          <StatusBadge tone="primary" className="text-[10px] py-0">GPS</StatusBadge>
                        )}
                      </div>
                      <ActionMenu
                        label="Aksi Agenda"
                        items={[
                          {
                            label: "Kelola",
                            icon: <Eye />,
                            onClick: () => router.push(`/dashboard/presensi/${item.id}`),
                          },
                          {
                            label: "Salin Tautan",
                            icon: <Copy />,
                            onClick: () => handleCopyLinkMessage(item),
                          },
                          ...(!isFinished
                            ? [
                                {
                                  label: "Selesaikan Acara",
                                  icon: <CheckCheck />,
                                  disabled: finishingId === item.id,
                                  onClick: () => handleQuickFinish(item),
                                },
                              ]
                            : []),
                          {
                            label: "Hapus",
                            icon: <Trash2 />,
                            variant: "destructive",
                            separatorBefore: true,
                            onClick: () =>
                              setDeleteTarget({ id: item.id, nama: item.namaKegiatan }),
                          },
                        ]}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </SectionCard>

      {/* Modal Konfirmasi Hapus Agenda */}
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open && !isDeleting) setDeleteTarget(null);
        }}
        variant="danger"
        title="Hapus Agenda Presensi?"
        description={
          deleteTarget ? (
            <div className="text-xs text-muted-foreground space-y-2 leading-relaxed">
              <p>
                Apakah Anda yakin ingin menghapus agenda presensi{" "}
                <span className="font-semibold text-foreground">&quot;{deleteTarget.nama}&quot;</span>?
              </p>
              <div className="p-2.5 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-[11px]">
                Seluruh data kehadiran, daftar hadir peserta, koordinat GPS, dan foto selfie pada agenda ini akan dihapus permanen.
              </div>
            </div>
          ) : null
        }
        confirmText={isDeleting ? "Menghapus..." : "Hapus"}
        cancelText="Batal"
        isLoading={isDeleting}
        onConfirm={handleConfirmDelete}
      />

      {/* Mobile Bottom Fixed Action Bar */}
      <MobileBottomNav
        primaryAction={
          <Link href="/dashboard/presensi/buat" className="block w-full">
            <Button className="w-full h-10 font-semibold text-xs">
              <Plus className="size-4" />
              Buat Agenda
            </Button>
          </Link>
        }
        secondaryDrawer={{
          title: "Menu Presensi Digital",
          description: "Akses rekapitulasi kehadiran dan master pegawai",
          children: (close) => (
            <>
              <Link
                href="/dashboard/presensi/buat-banyak"
                onClick={close}
                className="flex items-center justify-between p-3 rounded-xl hover:bg-muted/60 transition-colors group"
              >
                <div className="flex items-center gap-3">
                  <div className="size-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <Plus className="size-4" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-foreground group-hover:text-primary">
                      Buat Banyak (Excel / AI)
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Input banyak agenda sekaligus atau ekstrak dari screenshot
                    </p>
                  </div>
                </div>
                <ChevronRight className="size-4 text-muted-foreground group-hover:text-primary" />
              </Link>

              <Link
                href="/dashboard/presensi/rekap"
                onClick={close}
                className="flex items-center justify-between p-3 rounded-xl hover:bg-muted/60 transition-colors group"
              >
                <div className="flex items-center gap-3">
                  <div className="size-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <BarChart3 className="size-4" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-foreground group-hover:text-primary">
                      Rekapitulasi Kehadiran
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Statistik dan laporan kehadiran presensi gabungan
                    </p>
                  </div>
                </div>
                <ChevronRight className="size-4 text-muted-foreground group-hover:text-primary" />
              </Link>

              <Link
                href="/dashboard/presensi/pejabat"
                onClick={close}
                className="flex items-center justify-between p-3 rounded-xl hover:bg-muted/60 transition-colors group"
              >
                <div className="flex items-center gap-3">
                  <div className="size-9 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
                    <Users className="size-4" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-foreground group-hover:text-emerald-600">
                      Master Pegawai Wajib Absen
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Kelola daftar pegawai dan pejabat OPD
                    </p>
                  </div>
                </div>
                <ChevronRight className="size-4 text-muted-foreground group-hover:text-emerald-600" />
              </Link>
            </>
          ),
        }}
      />
    </div>
  );
}
