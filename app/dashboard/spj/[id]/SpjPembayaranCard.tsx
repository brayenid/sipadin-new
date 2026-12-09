"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Wallet,
  Plus,
  X,
  Trash2,
  Loader2,
  CheckCircle2,
  ArrowDownLeft,
  ArrowUpRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { CurrencyInput } from "@/components/ui/currency-input";
import { addSpjPembayaran, deleteSpjPembayaran } from "@/app/actions/spj";

export type SpjPembayaranItem = {
  id: string;
  nominal: number | string;
  tanggal: string;
  keterangan?: string | null;
};

interface SpjPembayaranCardProps {
  spjId: string;
  totalPengeluaran: number;
  terbayar: boolean;
  initialPayments: SpjPembayaranItem[];
}

function formatRp(val: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(val);
}

function formatDateId(iso: string) {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export default function SpjPembayaranCard({
  spjId,
  totalPengeluaran,
  terbayar,
  initialPayments,
}: SpjPembayaranCardProps) {
  const router = useRouter();
  const [payments, setPayments] = useState<SpjPembayaranItem[]>(initialPayments);
  const [showForm, setShowForm] = useState(false);
  const [nominal, setNominal] = useState<number>(0);
  const [isPengembalian, setIsPengembalian] = useState(false);
  const [tanggal, setTanggal] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [keterangan, setKeterangan] = useState("");
  const [isPending, startTransition] = useTransition();
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const totalDiterima = payments.reduce((sum, p) => sum + Number(p.nominal || 0), 0);
  const sisa = totalPengeluaran - totalDiterima;
  const isLunas = terbayar || (totalPengeluaran > 0 && sisa === 0 && payments.length > 0);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nominal || nominal <= 0) {
      toast.error("Masukkan nominal lebih dari 0.");
      return;
    }

    const signedNominal = isPengembalian ? -Math.abs(nominal) : Math.abs(nominal);
    const defaultKet = isPengembalian
      ? "Pengembalian kelebihan uang muka"
      : payments.length === 0
      ? "Uang Muka 1"
      : sisa === signedNominal
      ? "Pelunasan"
      : `Uang Muka ${payments.length + 1}`;

    startTransition(async () => {
      try {
        const res = await addSpjPembayaran(spjId, {
          nominal: signedNominal,
          tanggal,
          keterangan: keterangan.trim() || defaultKet,
        });
        setPayments((prev) => [
          ...prev,
          {
            id: res.id,
            nominal: res.nominal,
            tanggal: res.tanggal,
            keterangan: res.keterangan,
          },
        ]);
        setNominal(0);
        setKeterangan("");
        setIsPengembalian(false);
        setShowForm(false);
        toast.success(
          res.terbayar
            ? "Catatan tersimpan — SPJ otomatis berstatus Terbayar (Lunas)."
            : "Catatan uang muka berhasil disimpan."
        );
        router.refresh();
      } catch (err: any) {
        toast.error(err?.message || "Gagal menyimpan catatan uang muka.");
      }
    });
  };

  const handleDelete = (id: string) => {
    setDeletingId(id);
    startTransition(async () => {
      try {
        await deleteSpjPembayaran(id);
        setPayments((prev) => prev.filter((p) => p.id !== id));
        toast.success("Catatan pembayaran dihapus.");
        router.refresh();
      } catch (err: any) {
        toast.error(err?.message || "Gagal menghapus catatan.");
      } finally {
        setDeletingId(null);
      }
    });
  };

  const handleFillSisa = () => {
    if (sisa > 0) {
      setIsPengembalian(false);
      setNominal(sisa);
      setKeterangan("Pelunasan sisa DOPD");
    } else if (sisa < 0) {
      setIsPengembalian(true);
      setNominal(Math.abs(sisa));
      setKeterangan("Pengembalian kelebihan uang muka");
    }
    setShowForm(true);
  };

  return (
    <Card className="p-0 overflow-hidden bg-white border-slate-200/60 shadow-[0_2px_8px_-3px_rgba(0,0,0,0.04)]">
      <CardHeader className="flex flex-row items-center justify-between px-4 py-3 sm:px-5 sm:py-3.5 bg-slate-50/40 border-b border-slate-100 gap-2">
        <CardTitle className="text-sm font-semibold text-slate-900">
          Uang Muka &amp; Pelunasan
        </CardTitle>

        <div className="flex items-center gap-1.5 shrink-0">
          {sisa !== 0 && payments.length > 0 && !showForm && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleFillSisa}
              className="h-7 px-2.5 text-xs font-medium shadow-none"
            >
              {sisa > 0 ? "Lunasi Sisa" : "Catat Pengembalian"}
            </Button>
          )}
          <Button
            type="button"
            variant={showForm ? "ghost" : "outline"}
            size="sm"
            onClick={() => setShowForm((v) => !v)}
            className={
              showForm
                ? "h-7 px-2.5 text-xs font-medium bg-rose-500/10 text-rose-700 hover:bg-rose-500/20 hover:text-rose-800 border border-rose-200/80 shadow-none"
                : "h-7 px-2.5 text-xs font-medium shadow-none"
            }
          >
            {showForm ? (
              <X className="w-3.5 h-3.5 mr-1" />
            ) : (
              <Plus className="w-3.5 h-3.5 mr-1" />
            )}
            {showForm ? "Batal" : "Tambah"}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="p-4 sm:p-5 space-y-4">
        {/* Ringkasan 3 Kolom — seragam dengan Master SPJ */}
        <div className="grid grid-cols-3 gap-4">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Total DOPD
            </p>
            <p className="text-xs sm:text-sm font-semibold text-slate-900 tabular-nums">
              {formatRp(totalPengeluaran)}
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Total Diterima
            </p>
            <p className="text-xs sm:text-sm font-semibold text-indigo-700 tabular-nums">
              {formatRp(totalDiterima)}
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {sisa < 0 ? "Kelebihan" : "Sisa Pelunasan"}
            </p>
            <p
              className={`text-xs sm:text-sm font-semibold tabular-nums flex items-center gap-1 ${
                isLunas
                  ? "text-emerald-700"
                  : sisa < 0
                  ? "text-rose-600"
                  : "text-amber-700"
              }`}
            >
              {isLunas ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  Lunas (Rp 0)
                </>
              ) : (
                formatRp(Math.abs(sisa))
              )}
            </p>
          </div>
        </div>

      {/* Form Tambah Catatan */}
      {showForm && (
        <form
          onSubmit={handleAdd}
          className="rounded-lg border border-indigo-200/80 bg-indigo-50/40 p-3 space-y-2.5"
        >
          <div className="flex items-center gap-2 text-[11px]">
            <button
              type="button"
              onClick={() => setIsPengembalian(false)}
              className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                !isPengembalian
                  ? "bg-indigo-600 text-white"
                  : "bg-white text-slate-600 border border-slate-200"
              }`}
            >
              Uang Muka / Pelunasan
            </button>
            <button
              type="button"
              onClick={() => setIsPengembalian(true)}
              className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                isPengembalian
                  ? "bg-rose-600 text-white"
                  : "bg-white text-slate-600 border border-slate-200"
              }`}
            >
              Pengembalian (-)
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div>
              <label className="text-[10px] font-medium text-slate-600 block mb-1">
                Nominal
              </label>
              <CurrencyInput
                value={nominal}
                onChange={(val) => setNominal(Number(val) || 0)}
                className="h-8 text-xs bg-white"
                placeholder="0"
              />
            </div>
            <div>
              <label className="text-[10px] font-medium text-slate-600 block mb-1">
                Tanggal
              </label>
              <Input
                type="date"
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                className="h-8 text-xs bg-white"
              />
            </div>
            <div>
              <label className="text-[10px] font-medium text-slate-600 block mb-1">
                Keterangan (Opsional)
              </label>
              <Input
                value={keterangan}
                onChange={(e) => setKeterangan(e.target.value)}
                placeholder={isPengembalian ? "Setor sisa ke bendahara" : "Uang Muka 1 / Transfer"}
                className="h-8 text-xs bg-white"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit" size="sm" disabled={isPending} className="h-7 px-3 text-xs">
              {isPending && <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />}
              Simpan Catatan
            </Button>
          </div>
        </form>
      )}

      {/* Riwayat Entri */}
      {payments.length > 0 && (
        <div className="divide-y divide-slate-100 border border-slate-100 rounded-lg overflow-hidden">
          {payments.map((p) => {
            const val = Number(p.nominal || 0);
            const isReturn = val < 0;
            return (
              <div
                key={p.id}
                className="flex items-center justify-between gap-2 px-3 py-2 text-xs bg-white hover:bg-slate-50/70"
              >
                <div className="flex items-center gap-2 min-w-0">
                  {isReturn ? (
                    <ArrowUpRight className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                  ) : (
                    <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="font-medium text-slate-800 truncate">
                      {p.keterangan || (isReturn ? "Pengembalian" : "Uang Muka")}
                    </p>
                    <p className="text-[10px] text-slate-500 tabular-nums">
                      {formatDateId(p.tanggal)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`font-semibold tabular-nums ${
                      isReturn ? "text-rose-600" : "text-slate-900"
                    }`}
                  >
                    {isReturn ? `- ${formatRp(Math.abs(val))}` : formatRp(val)}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDelete(p.id)}
                    disabled={deletingId === p.id}
                    title="Hapus catatan"
                    className="p-1 text-slate-400 hover:text-rose-600 rounded transition-colors cursor-pointer"
                  >
                    {deletingId === p.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      </CardContent>
    </Card>
  );
}
