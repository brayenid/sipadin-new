"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Combobox } from "@/components/ui/combobox";
import { BaseModal, StatusBadge } from "@/components/shared";
import {
  Copy,
  Loader2,
  AlertTriangle,
  Building2,
  Receipt,
  Wallet,
  AlertCircle,
} from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import {
  duplicateSpjTransaction,
  getSpjDuplicateContext,
} from "@/app/actions/spj";
import PerihalReviewHint from "@/components/spj/PerihalReviewHint";

export type SpjDuplicateTarget = {
  id: string;
  perihal?: string | null;
  kodeRekeningId?: string;
  totalPengeluaran?: bigint | number;
  jenisSpj?: string;
  kodeRekening?: {
    id: string;
    kodeRekening: string;
    judulRekening: string;
    sisaSaldo?: bigint | number;
    subKegiatan?: {
      judulSub?: string;
      kegiatan?: {
        tahunAnggaran?: {
          tahun?: string;
        };
      };
    };
  } | null;
};

export interface SpjDuplicateModalProps {
  isOpen: boolean;
  onClose: () => void;
  spj: SpjDuplicateTarget;
  onSuccess?: (newSpjId: string) => void;
}

type RekeningItem = {
  id: string;
  kodeRekening: string;
  judulRekening: string;
  sisaSaldo: number;
  subKegiatanJudul: string;
  subKegiatanKode: string;
  tahun: string;
};

export default function SpjDuplicateModal({
  isOpen,
  onClose,
  spj,
  onSuccess,
}: SpjDuplicateModalProps) {
  const router = useRouter();

  // State form
  const [perihal, setPerihal] = useState<string>(spj.perihal || "");
  const [perihalBlurSignal, setPerihalBlurSignal] = useState(0);
  const [selectedRekeningId, setSelectedRekeningId] = useState<string>(
    spj.kodeRekeningId || ""
  );
  const [totalPengeluaran, setTotalPengeluaran] = useState<number>(
    Number(spj.totalPengeluaran || 0)
  );
  const [jenisSpj, setJenisSpj] = useState<string>(spj.jenisSpj || "PERJADIN");

  const [rekeningList, setRekeningList] = useState<RekeningItem[]>([]);
  const [loadingContext, setLoadingContext] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);

  // Load context (detail SPJ + list rekening yang dapat diakses)
  useEffect(() => {
    if (!isOpen || !spj.id) return;

    let isCancelled = false;
    setLoadingContext(true);

    getSpjDuplicateContext(spj.id)
      .then((res) => {
        if (isCancelled) return;
        if (!res.success || !res.data) {
          toast.error(res.error || "Gagal memuat data rekening untuk duplikasi.");
          setLoadingContext(false);
          return;
        }

        const data = res.data;
        // Inisialisasi perihal bersih tanpa tulisan "(Salinan)"
        setPerihal((prev) => prev.trim() || data.perihal || "");
        setSelectedRekeningId((prev) => prev || data.kodeRekeningId || "");
        setTotalPengeluaran(data.totalPengeluaran);
        setJenisSpj(data.jenisSpj);
        setRekeningList(data.rekeningOptions);
        setLoadingContext(false);
      })
      .catch((err) => {
        if (isCancelled) return;
        console.error("Error loading duplicate context:", err);
        toast.error("Terjadi kesalahan saat memuat data.");
        setLoadingContext(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [isOpen, spj.id]);

  // Rekening yang sedang dipilih
  const selectedRekening = useMemo(() => {
    return rekeningList.find((r) => r.id === selectedRekeningId);
  }, [rekeningList, selectedRekeningId]);

  // Cek kecukupan saldo
  const isSaldoCukup = useMemo(() => {
    if (!selectedRekening) return true;
    if (totalPengeluaran <= 0) return true;
    return selectedRekening.sisaSaldo >= totalPengeluaran;
  }, [selectedRekening, totalPengeluaran]);

  // Format opsi untuk Combobox
  const comboboxOptions = useMemo(() => {
    return rekeningList.map((rek) => {
      const sisaFmt = formatCurrency(rek.sisaSaldo);
      const isCukup = totalPengeluaran <= 0 || rek.sisaSaldo >= totalPengeluaran;

      return {
        value: rek.id,
        label: `[TA ${rek.tahun}] ${rek.kodeRekening} - ${rek.judulRekening} (${rek.subKegiatanJudul}) • Sisa: ${sisaFmt}`,
        content: (
          <div className="flex flex-col py-1.5 gap-1 border-b border-slate-100 last:border-0 w-full overflow-hidden text-left">
            <div className="flex items-center gap-2">
              <span className="bg-indigo-100 text-indigo-700 px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0">
                TA {rek.tahun}
              </span>
              <span
                className="text-xs font-medium text-slate-500 truncate"
                title={rek.subKegiatanJudul}
              >
                {rek.subKegiatanJudul}
              </span>
            </div>
            <div className="text-xs font-semibold text-slate-800 leading-snug">
              <span className="font-mono text-slate-500 mr-1.5">{rek.kodeRekening}</span>
              {rek.judulRekening}
            </div>
            <div className="flex items-center gap-2 mt-0.5">
              <span
                className={`text-[11px] font-bold ${
                  isCukup ? "text-emerald-600" : "text-rose-600"
                }`}
              >
                Sisa Pagu: {sisaFmt}
              </span>
              {!isCukup && (
                <span className="text-[10px] bg-rose-50 text-rose-700 border border-rose-200 px-1.5 py-0.2 rounded font-semibold">
                  Saldo Kurang
                </span>
              )}
            </div>
          </div>
        ),
      };
    });
  }, [rekeningList, totalPengeluaran]);

  // Handle submit duplikasi
  const handleConfirmDuplicate = async () => {
    if (!perihal.trim()) {
      toast.error("Perihal SPJ tidak boleh kosong.");
      return;
    }

    if (!selectedRekeningId) {
      toast.error("Silakan pilih mata anggaran (kode rekening) terlebih dahulu.");
      return;
    }

    if (!isSaldoCukup) {
      toast.error("Saldo pada mata anggaran yang dipilih tidak mencukupi.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await duplicateSpjTransaction(spj.id, {
        perihal: perihal.trim(),
        kodeRekeningId: selectedRekeningId,
      });

      if (!res.success) {
        toast.error(res.error || "Gagal menduplikasi SPJ.");
        setSubmitting(false);
        return;
      }

      toast.success("SPJ berhasil diduplikasi.");
      onClose();

      // Panggil callback atau redirect ke SPJ baru
      setTimeout(() => {
        if (onSuccess && res.newSpjId) {
          onSuccess(res.newSpjId);
        } else if (res.newSpjId) {
          router.push(`/dashboard/spj/${res.newSpjId}`);
        }
      }, 250);
    } catch (err: any) {
      toast.error(err.message || "Gagal menduplikasi SPJ.");
      setSubmitting(false);
    }
  };

  const getJenisLabel = (j: string) => {
    if (j === "PERJADIN") return "Perjalanan Dinas";
    if (j === "MAKAN_MINUM") return "Makan & Minum / ATK";
    if (j === "HONORARIUM") return "Honorarium";
    return j;
  };

  return (
    <BaseModal
      open={isOpen}
      onOpenChange={(open) => !open && !submitting && onClose()}
      title="Konfirmasi Duplikat SPJ"
      description="Tentukan perihal dan pastikan mata anggaran sebelum menyalin seluruh data SPJ."
      size="md"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={submitting}
          >
            Batal
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleConfirmDuplicate}
            disabled={
              submitting ||
              loadingContext ||
              !isSaldoCukup ||
              !perihal.trim() ||
              !selectedRekeningId
            }
          >
            {submitting ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Copy className="size-3.5" />
            )}
            {submitting ? "Menyalin..." : "Duplikat"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {/* Ringkasan SPJ Asli */}
        <div className="grid grid-cols-2 gap-3 p-3 bg-muted/40 rounded-lg border border-border/60 text-xs">
          <div>
            <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block">
              Jenis Transaksi
            </span>
            <div className="mt-1 flex items-center gap-1.5">
              <Receipt className="size-3.5 text-muted-foreground shrink-0" />
              <StatusBadge tone="primary">{getJenisLabel(jenisSpj)}</StatusBadge>
            </div>
          </div>
          <div>
            <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block">
              Total Biaya
            </span>
            <div className="mt-1 flex items-center gap-1.5">
              <Wallet className="size-3.5 text-primary shrink-0" />
              <span className="font-bold text-sm text-foreground tabular-nums">
                {formatCurrency(totalPengeluaran)}
              </span>
            </div>
          </div>
        </div>

        {/* Form Input Perihal */}
        <div className="space-y-1.5">
          <Label className="text-xs font-medium text-foreground">
            Perihal SPJ Baru <span className="text-destructive">*</span>
          </Label>
          <Textarea
            value={perihal}
            onChange={(e) => setPerihal(e.target.value)}
            onBlur={() => setPerihalBlurSignal((n) => n + 1)}
            placeholder="Contoh: Perjalanan dinas koordinasi perencanaan..."
            className="text-xs min-h-[70px] resize-y bg-card border-input shadow-none"
            disabled={submitting || loadingContext}
          />
          <PerihalReviewHint
            value={perihal}
            jenisSpj={spj.jenisSpj}
            blurSignal={perihalBlurSignal}
            onApplySuggestion={(s) => setPerihal(s)}
          />
          <p className="text-[11px] text-muted-foreground">
            Sesuaikan narasi perihal agar sesuai dengan agenda atau transaksi baru.
          </p>
        </div>

        {/* Form Pemilihan Mata Anggaran */}
        <div className="space-y-1.5">
          <Label className="text-xs font-medium text-foreground">
            Mata Anggaran / Sumber Dana <span className="text-destructive">*</span>
          </Label>
          {loadingContext ? (
            <div className="h-9 bg-muted/60 rounded-lg animate-pulse flex items-center px-3 text-xs text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin mr-2" />
              Memuat daftar rekening belanja...
            </div>
          ) : (
            <Combobox
              options={comboboxOptions}
              value={selectedRekeningId}
              onChange={setSelectedRekeningId}
              placeholder="Pilih Mata Anggaran (Kode Rekening)..."
              emptyText="Mata anggaran tidak ditemukan."
            />
          )}

          {/* Info Rincian Rekening Terpilih */}
          {selectedRekening && (
            <div className="mt-2 p-2.5 bg-muted/40 rounded-lg border border-border/60 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-muted-foreground flex items-center gap-1 shrink-0">
                  <Building2 className="size-3.5" />
                  Sub-Kegiatan:
                </span>
                <span className="font-medium text-foreground text-right truncate">
                  {selectedRekening.subKegiatanJudul}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs pt-1.5 border-t border-border/50">
                <span className="text-muted-foreground">Sisa Pagu:</span>
                <span
                  className={`font-bold tabular-nums ${
                    isSaldoCukup
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-destructive"
                  }`}
                >
                  {formatCurrency(selectedRekening.sisaSaldo)}
                </span>
              </div>

              {!isSaldoCukup && (
                <div className="flex items-start gap-1.5 text-[11px] text-destructive font-medium bg-destructive/10 p-2 rounded-md border border-destructive/20">
                  <AlertCircle className="size-3.5 shrink-0 mt-0.5" />
                  <span>
                    Sisa pagu rekening ini tidak mencukupi untuk total pengeluaran SPJ (
                    {formatCurrency(totalPengeluaran)}). Pilih rekening lain.
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Warning Box */}
        <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-3 text-amber-900 dark:text-amber-300 text-xs flex items-start gap-2.5">
          <AlertTriangle className="size-4 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="font-semibold">Perhatian Mata Anggaran</p>
            <p className="opacity-90 leading-relaxed text-[11px]">
              Pastikan mata anggaran sudah sesuai. Saldo pagu rekening akan otomatis terpotong sebesar{" "}
              <strong className="tabular-nums">{formatCurrency(totalPengeluaran)}</strong> setelah duplikasi.
            </p>
          </div>
        </div>
      </div>
    </BaseModal>
  );
}
