"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Eye,
  ExternalLink,
  Loader2,
  Plus,
  Search,
  Trash2,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Combobox } from "@/components/ui/combobox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  BaseModal,
  EmptyState,
  PageHeader,
  SectionCard,
  StatusBadge,
} from "@/components/shared";
import MobileBottomNav from "@/components/dashboard/MobileBottomNav";
import { createBukuKas, deleteBukuKas } from "@/app/actions/arus-kas";

export type BukuKasListItem = {
  id: string;
  nama: string;
  penanggungJawab: string | null;
  saldoAwalTunai: number;
  saldoAwalNonTunai: number;
  totalMasuk: number;
  totalKeluar: number;
  saldoAkhir: number;
  jumlahTransaksi: number;
  spjId: string | null;
  spj: {
    id: string;
    perihal: string | null;
    jenisSpj: string;
    totalPengeluaran: number;
    terbayar: boolean;
  } | null;
  createdAt: string;
};

type SpjOption = {
  id: string;
  perihal: string;
  jenisSpj: string;
  totalPengeluaran: number;
  pembayaranCount: number;
  totalPembayaran: number;
};

interface ArusKasListClientProps {
  initialList: BukuKasListItem[];
  spjOptions: SpjOption[];
}

function formatRp(val: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(val);
}

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));
}

export default function ArusKasListClient({
  initialList,
  spjOptions,
}: ArusKasListClientProps) {
  const router = useRouter();
  const [list, setList] = useState<BukuKasListItem[]>(initialList);
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);

  // Create form state
  const [mode, setMode] = useState<"SPJ" | "ORPHAN">("SPJ");
  const [selectedSpjId, setSelectedSpjId] = useState("");
  const [loadInitFromSpj, setLoadInitFromSpj] = useState(true);
  const [nama, setNama] = useState("");
  const [penanggungJawab, setPenanggungJawab] = useState("");
  const [saldoAwalTunai, setSaldoAwalTunai] = useState(0);
  const [saldoAwalNonTunai, setSaldoAwalNonTunai] = useState(0);

  const [isPending, startTransition] = useTransition();
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const selectedSpj = useMemo(
    () => spjOptions.find((s) => s.id === selectedSpjId) || null,
    [spjOptions, selectedSpjId]
  );

  const spjComboboxOptions = useMemo(
    () =>
      spjOptions.map((s) => ({
        value: s.id,
        label: `[${
          s.jenisSpj === "PERJADIN"
            ? "Perjadin"
            : s.jenisSpj === "MAKAN_MINUM"
            ? "Mamin"
            : "Honor"
        }] ${s.perihal}`,
      })),
    [spjOptions]
  );

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter((item) => {
      const hay = `${item.nama} ${item.penanggungJawab || ""} ${item.spj?.perihal || ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [list, search]);

  const handleOpenCreate = () => {
    setMode("SPJ");
    setSelectedSpjId("");
    setLoadInitFromSpj(true);
    setNama("");
    setPenanggungJawab("");
    setSaldoAwalTunai(0);
    setSaldoAwalNonTunai(0);
    setCreateOpen(true);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === "SPJ" && !selectedSpjId) {
      toast.error("Pilih SPJ terlebih dahulu atau gunakan mode Mandiri.");
      return;
    }
    const finalNama = nama.trim() || (mode === "SPJ" ? selectedSpj?.perihal || "" : "");
    if (!finalNama) {
      toast.error("Nama arus kas wajib diisi.");
      return;
    }

    startTransition(async () => {
      try {
        const created = await createBukuKas({
          nama: finalNama,
          penanggungJawab: penanggungJawab.trim() || null,
          saldoAwalTunai,
          saldoAwalNonTunai,
          spjId: mode === "SPJ" ? selectedSpjId : null,
          loadInitFromSpj: mode === "SPJ" ? loadInitFromSpj : false,
        });
        toast.success(`Arus kas "${created.nama}" berhasil dibuat.`);
        setCreateOpen(false);
        router.push(`/dashboard/arus-kas/${created.id}`);
      } catch (err: any) {
        toast.error(err?.message || "Gagal membuat arus kas.");
      }
    });
  };

  const handleDelete = (item: BukuKasListItem) => {
    if (!confirm(`Hapus arus kas "${item.nama}" beserta seluruh catatannya?`)) return;
    setDeletingId(item.id);
    startTransition(async () => {
      try {
        await deleteBukuKas(item.id);
        setList((prev) => prev.filter((x) => x.id !== item.id));
        toast.success("Arus kas dihapus.");
        router.refresh();
      } catch (err: any) {
        toast.error(err?.message || "Gagal menghapus arus kas.");
      } finally {
        setDeletingId(null);
      }
    });
  };

  return (
    <>
      <PageHeader
        title="Arus Kas"
        description="Kelola buku arus kas operasional maupun yang terhubung langsung dengan SPJ."
        badge={
          <StatusBadge tone="neutral" className="tabular-nums">
            {list.length} Buku Kas
          </StatusBadge>
        }
        actions={
          <Button size="sm" onClick={handleOpenCreate} className="hidden md:inline-flex shadow-none">
            <Plus className="size-4 mr-1" />
            Buat Arus Kas
          </Button>
        }
      />

      {/* Search Bar */}
      <div className="flex items-center gap-2">
        <div className="relative w-full sm:w-80">
          <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama arus kas atau perihal SPJ..."
            className="h-9 pl-8 text-xs bg-white"
          />
        </div>
      </div>

      <SectionCard noPadding>
        {filteredList.length === 0 ? (
          <EmptyState
            title="Belum ada data Arus Kas"
            description="Buat buku arus kas baru, bisa dikaitkan ke SPJ yang ada atau dibuat mandiri."
            action={
              <Button size="sm" onClick={handleOpenCreate}>
                <Plus className="size-4 mr-1" />
                Buat Arus Kas
              </Button>
            }
          />
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block w-full">
              <Table className="table-fixed w-full">
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-28">Dibuat</TableHead>
                    <TableHead className="w-32">Tipe</TableHead>
                    <TableHead>Nama Arus Kas &amp; SPJ Terkait</TableHead>
                    <TableHead className="w-40">Penanggung Jawab</TableHead>
                    <TableHead className="w-24 text-center">Catatan</TableHead>
                    <TableHead className="w-36 text-right">Saldo Akhir</TableHead>
                    <TableHead className="w-24 text-right"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredList.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="text-xs text-muted-foreground tabular-nums">
                        {formatDate(item.createdAt)}
                      </TableCell>
                      <TableCell>
                        {item.spj ? (
                          <StatusBadge tone="info" className="text-[10px] py-0">
                            Terkait SPJ
                          </StatusBadge>
                        ) : (
                          <StatusBadge tone="neutral" className="text-[10px] py-0">
                            Mandiri
                          </StatusBadge>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-0.5 min-w-0">
                          <Link
                            href={`/dashboard/arus-kas/${item.id}`}
                            className="font-semibold text-foreground hover:text-indigo-600 line-clamp-1"
                          >
                            {item.nama}
                          </Link>
                          {item.spj && (
                            <Link
                              href={`/dashboard/spj/${item.spj.id}`}
                              className="inline-flex items-center gap-1 text-[11px] text-indigo-600 hover:underline truncate"
                            >
                              <ExternalLink className="size-3 shrink-0" />
                              <span className="truncate">
                                SPJ: {item.spj.perihal || item.spj.jenisSpj}
                              </span>
                            </Link>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-slate-700 truncate" title={item.penanggungJawab || ""}>
                        {item.penanggungJawab || <span className="text-muted-foreground/60">-</span>}
                      </TableCell>
                      <TableCell className="text-center text-xs text-muted-foreground tabular-nums">
                        {item.jumlahTransaksi} entri
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums text-foreground">
                        {formatRp(item.saldoAkhir)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <Link
                            href={`/dashboard/arus-kas/${item.id}`}
                            title="Buka Detail Arus Kas"
                            className="inline-flex items-center justify-center h-7 w-7 rounded-md border border-input bg-background hover:bg-accent transition-colors"
                          >
                            <Eye className="size-3.5" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDelete(item)}
                            disabled={deletingId === item.id}
                            title="Hapus Arus Kas"
                            className="inline-flex items-center justify-center h-7 w-7 rounded-md border border-input bg-background hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 transition-colors cursor-pointer"
                          >
                            {deletingId === item.id ? (
                              <Loader2 className="size-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="size-3.5" />
                            )}
                          </button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-border/60">
              {filteredList.map((item) => (
                <div key={item.id} className="p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    {item.spj ? (
                      <StatusBadge tone="info" className="text-[10px] py-0">
                        Terkait SPJ
                      </StatusBadge>
                    ) : (
                      <StatusBadge tone="neutral" className="text-[10px] py-0">
                        Mandiri
                      </StatusBadge>
                    )}
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      {formatDate(item.createdAt)}
                    </span>
                  </div>

                  <Link href={`/dashboard/arus-kas/${item.id}`} className="block space-y-0.5">
                    <p className="text-xs font-semibold text-foreground line-clamp-2">
                      {item.nama}
                    </p>
                    {item.spj && (
                      <p className="text-[11px] text-indigo-600 truncate">
                        SPJ: {item.spj.perihal || item.spj.jenisSpj}
                      </p>
                    )}
                    {item.penanggungJawab && (
                      <p className="text-[11px] text-muted-foreground truncate">
                        PJ: {item.penanggungJawab}
                      </p>
                    )}
                  </Link>

                  <div className="flex items-center justify-between pt-1 border-t border-border/40">
                    <div>
                      <p className="text-xs font-bold text-foreground tabular-nums">
                        {formatRp(item.saldoAkhir)}
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        {item.jumlahTransaksi} catatan
                      </p>
                    </div>
                    <div className="inline-flex items-center gap-1">
                      <Link
                        href={`/dashboard/arus-kas/${item.id}`}
                        className="inline-flex items-center justify-center h-7 px-2.5 text-xs font-medium rounded-md border border-input bg-background"
                      >
                        <Eye className="size-3.5 mr-1" />
                        Detail
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleDelete(item)}
                        disabled={deletingId === item.id}
                        className="inline-flex items-center justify-center h-7 w-7 rounded-md border border-input bg-background text-rose-600"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </SectionCard>

      {/* Modal Buat Arus Kas */}
      <BaseModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="Buat Arus Kas Baru"
        description="Kaitkan ke SPJ yang sudah ada untuk memuat data awal, atau buat buku kas mandiri."
        size="md"
        footer={
          <div className="flex justify-end gap-2 w-full">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCreateOpen(false)}
              className="h-8 text-xs shadow-none"
            >
              Batal
            </Button>
            <Button
              type="submit"
              form="create-arus-kas-form"
              size="sm"
              disabled={isPending}
              className="h-8 px-4 text-xs shadow-none"
            >
              {isPending && <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />}
              Buat &amp; Buka Detail
            </Button>
          </div>
        }
      >
        <form id="create-arus-kas-form" onSubmit={handleCreate} className="space-y-3.5">
          {/* Mode Toggle */}
          <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-lg">
            <button
              type="button"
              onClick={() => setMode("SPJ")}
              className={`py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                mode === "SPJ"
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Kaitkan ke SPJ
            </button>
            <button
              type="button"
              onClick={() => setMode("ORPHAN")}
              className={`py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                mode === "ORPHAN"
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Mandiri
            </button>
          </div>

          {mode === "SPJ" && (
            <div className="space-y-2">
              <div className="space-y-1">
                <Label className="text-xs font-medium">Pilih SPJ</Label>
                <Combobox
                  options={spjComboboxOptions}
                  value={selectedSpjId}
                  onChange={(val) => {
                    setSelectedSpjId(val);
                    const found = spjOptions.find((s) => s.id === val);
                    if (found && !nama.trim()) {
                      setNama(found.perihal);
                    }
                  }}
                  placeholder="Cari & pilih SPJ..."
                  emptyText="SPJ tidak ditemukan."
                />
              </div>

              {selectedSpj && (
                <div className="rounded-lg bg-primary/5 border border-primary/20 p-2.5 text-[11px] space-y-1">
                  <p className="font-semibold text-primary">
                    Total SPJ: {formatRp(selectedSpj.totalPengeluaran)}
                  </p>
                  {selectedSpj.pembayaranCount > 0 ? (
                    <p className="text-slate-700">
                      Terdapat {selectedSpj.pembayaranCount} catatan uang muka (
                      {formatRp(selectedSpj.totalPembayaran)}) yang siap dimuat.
                    </p>
                  ) : (
                    <p className="text-slate-700">
                      Belum ada catatan uang muka, nilai Total SPJ dapat dimuat sebagai dana awal.
                    </p>
                  )}
                  <label className="flex items-center gap-2 pt-1 text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={loadInitFromSpj}
                      onChange={(e) => setLoadInitFromSpj(e.target.checked)}
                      className="rounded border-slate-300 accent-primary"
                    />
                    <span>Muat data awal otomatis dari SPJ ini</span>
                  </label>
                </div>
              )}
            </div>
          )}

          <div className="space-y-1">
            <Label className="text-xs font-medium">Nama Buku Arus Kas</Label>
            <Input
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder={
                mode === "SPJ"
                  ? "Otomatis dari perihal SPJ (bisa diubah)"
                  : "Contoh: Kas Operasional Bidang Organisasi"
              }
              className="h-9 text-xs"
            />
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-medium">Penanggung Jawab (Opsional)</Label>
            <Input
              value={penanggungJawab}
              onChange={(e) => setPenanggungJawab(e.target.value)}
              placeholder="Contoh: Nama bendahara / pelaksana kegiatan"
              className="h-9 text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <Label className="text-xs">Saldo Awal Tunai</Label>
              <CurrencyInput
                value={saldoAwalTunai}
                onChange={(v) => setSaldoAwalTunai(Number(v) || 0)}
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Saldo Awal Non-Tunai</Label>
              <CurrencyInput
                value={saldoAwalNonTunai}
                onChange={(v) => setSaldoAwalNonTunai(Number(v) || 0)}
                className="h-9 text-xs"
              />
            </div>
          </div>
        </form>
      </BaseModal>

      <MobileBottomNav
        primaryAction={
          <Button
            type="button"
            onClick={handleOpenCreate}
            className="w-full h-10 bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs shadow-sm"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            Buat Arus Kas
          </Button>
        }
      />
    </>
  );
}
