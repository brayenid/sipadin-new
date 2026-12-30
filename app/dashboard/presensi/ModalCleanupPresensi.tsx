"use client";

import { useState, useEffect } from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  previewCleanupKehadiranKosong,
  executeCleanupKehadiranKosong,
} from "@/app/actions/absensi";
import {
  Loader2,
  Trash2,
  ShieldCheck,
  AlertTriangle,
  Database,
  CheckCircle2,
  RefreshCw,
} from "lucide-react";

type CleanupPreview = Awaited<ReturnType<typeof previewCleanupKehadiranKosong>>;

interface ModalCleanupPresensiProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function ModalCleanupPresensi({
  isOpen,
  onClose,
}: ModalCleanupPresensiProps) {
  const router = useRouter();
  const [scanning, setScanning] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [preview, setPreview] = useState<CleanupPreview | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [result, setResult] = useState<{
    deletedRows: number;
    updatedAgendas: number;
  } | null>(null);

  const runScan = async () => {
    setScanning(true);
    setErrorMsg(null);
    setConfirmed(false);
    setResult(null);
    try {
      const data = await previewCleanupKehadiranKosong();
      setPreview(data);
    } catch (err: any) {
      setErrorMsg(err?.message || "Gagal memindai data kehadiran kosong.");
    } finally {
      setScanning(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      runScan();
    }
  }, [isOpen]);

  const handleExecute = async () => {
    if (!confirmed || !preview || preview.totalRowsToDelete === 0) return;
    setExecuting(true);
    setErrorMsg(null);
    try {
      const res = await executeCleanupKehadiranKosong();
      setResult(res);
      toast.success(
        `Berhasil membersihkan ${res.deletedRows.toLocaleString("id-ID")} baris kehadiran kosong.`
      );
      router.refresh();
    } catch (err: any) {
      setErrorMsg(err?.message || "Gagal mengeksekusi pembersihan data.");
      toast.error(err?.message || "Gagal membersihkan data");
    } finally {
      setExecuting(false);
    }
  };

  const formatTanggal = (iso: string) => {
    try {
      return new Date(iso).toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
    } catch {
      return iso;
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && !executing && onClose()}>
      <DialogContent className="max-w-4xl w-full max-h-[90vh] flex flex-col p-6 overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <Database className="w-5 h-5 text-amber-600" />
            Bersihkan Baris Kehadiran Kosong (Warisan)
          </DialogTitle>
          <DialogDescription>
            Menghapus baris <code className="text-xs bg-muted px-1 py-0.5 rounded">KehadiranPeserta</code>{" "}
            yang berstatus <strong>TIDAK_HADIR</strong> tanpa waktu input, foto, perwakilan, atau keterangan.
            Daftar ID undangan lama otomatis diamankan terlebih dahulu agar rekap historis tetap utuh.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-4 py-2 pr-1">
          {scanning ? (
            <div className="flex flex-col items-center justify-center py-12 gap-3 text-muted-foreground">
              <Loader2 className="w-7 h-7 animate-spin text-amber-600" />
              <p className="text-sm font-medium">Memindai baris kehadiran kosong (Dry-Run)...</p>
            </div>
          ) : errorMsg ? (
            <div className="p-4 rounded-lg border border-destructive/40 bg-destructive/5 text-destructive text-sm flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
              <div>
                <p className="font-semibold">Terjadi Kesalahan</p>
                <p className="text-xs mt-1">{errorMsg}</p>
              </div>
            </div>
          ) : result ? (
            <div className="p-5 rounded-lg border border-emerald-500/30 bg-emerald-500/5 space-y-2 text-center">
              <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
              <h4 className="font-semibold text-base text-emerald-700 dark:text-emerald-400">
                Pembersihan Selesai
              </h4>
              <p className="text-sm text-muted-foreground">
                Sebanyak{" "}
                <strong className="text-foreground">
                  {result.deletedRows.toLocaleString("id-ID")} baris
                </strong>{" "}
                kehadiran kosong berhasil dihapus, dan{" "}
                <strong className="text-foreground">
                  {result.updatedAgendas.toLocaleString("id-ID")} agenda
                </strong>{" "}
                telah diamankan daftar undangannya ke <code className="text-xs">invitedPegawaiIds</code>.
              </p>
            </div>
          ) : preview ? (
            <>
              {/* Statistik Ringkas */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-lg border border-amber-500/30 bg-amber-500/5">
                  <p className="text-xs text-muted-foreground">Baris Kosong Akan Dihapus</p>
                  <p className="text-2xl font-bold text-amber-700 dark:text-amber-400 mt-0.5">
                    {preview.totalRowsToDelete.toLocaleString("id-ID")}
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Dari {preview.affectedAgendaCount.toLocaleString("id-ID")} agenda terdampak
                  </p>
                </div>

                <div className="p-3.5 rounded-lg border border-emerald-500/30 bg-emerald-500/5">
                  <p className="text-xs text-muted-foreground flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    Data Aktif &amp; Berbukti (Aman)
                  </p>
                  <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-0.5">
                    {preview.protectedRowsCount.toLocaleString("id-ID")}
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    HADIR / MEWAKILI / IZIN / ada foto/catatan
                  </p>
                </div>

                <div className="p-3.5 rounded-lg border bg-muted/30">
                  <p className="text-xs text-muted-foreground">Keamanan Rekap Historis</p>
                  <p className="text-sm font-semibold text-foreground mt-1">
                    Auto-Backup ID Undangan
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    ID terundang disalin ke array ringan sebelum baris kosong dihapus.
                  </p>
                </div>
              </div>

              {preview.totalRowsToDelete === 0 ? (
                <div className="p-6 rounded-lg border bg-muted/20 text-center text-sm text-muted-foreground">
                  Tidak ada baris kehadiran kosong yang perlu dibersihkan. Database Anda sudah bersih!
                </div>
              ) : (
                <>
                  {/* Tabel Sample Data */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Sample Data yang Akan Dihapus ({preview.sampleRows.length} dari{" "}
                        {preview.totalRowsToDelete.toLocaleString("id-ID")} baris)
                      </h4>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 text-xs gap-1"
                        onClick={runScan}
                        disabled={scanning || executing}
                      >
                        <RefreshCw className="w-3 h-3" />
                        Scan Ulang
                      </Button>
                    </div>

                    <div className="border rounded-lg overflow-hidden">
                      <div className="overflow-x-auto max-h-64">
                        <table className="w-full text-xs">
                          <thead className="bg-muted/60 sticky top-0 border-b">
                            <tr>
                              <th className="text-left p-2 font-semibold">Agenda &amp; Tanggal</th>
                              <th className="text-left p-2 font-semibold">Pegawai &amp; OPD</th>
                              <th className="text-center p-2 font-semibold">Status</th>
                              <th className="text-center p-2 font-semibold">Waktu Input</th>
                              <th className="text-center p-2 font-semibold">Bukti / Ket.</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y">
                            {preview.sampleRows.map((row) => (
                              <tr key={row.id} className="hover:bg-muted/30">
                                <td className="p-2 max-w-[200px]">
                                  <div className="font-medium truncate" title={row.namaKegiatan}>
                                    {row.namaKegiatan}
                                  </div>
                                  <div className="text-[11px] text-muted-foreground">
                                    {formatTanggal(row.tanggalAgenda)}
                                  </div>
                                </td>
                                <td className="p-2 max-w-[220px]">
                                  <div className="font-medium truncate" title={row.namaPegawai}>
                                    {row.namaPegawai}
                                  </div>
                                  <div className="text-[11px] text-muted-foreground truncate" title={row.instansi}>
                                    {row.instansi}
                                  </div>
                                </td>
                                <td className="p-2 text-center">
                                  <Badge variant="outline" className="text-[10px] text-muted-foreground">
                                    {row.status}
                                  </Badge>
                                </td>
                                <td className="p-2 text-center text-muted-foreground">
                                  {row.waktuInput ? formatTanggal(row.waktuInput) : "Kosong"}
                                </td>
                                <td className="p-2 text-center text-muted-foreground">
                                  {row.fotoUrl || row.keterangan ? "Ada" : "Kosong"}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>

                  {/* Checkbox Konfirmasi Eksplisit */}
                  <label className="flex items-start gap-2.5 p-3 rounded-lg border border-amber-500/30 bg-amber-500/5 cursor-pointer select-none">
                    <Checkbox
                      checked={confirmed}
                      onCheckedChange={(v) => setConfirmed(Boolean(v))}
                      className="mt-0.5"
                    />
                    <span className="text-xs leading-relaxed text-foreground">
                      Saya sudah memeriksa sample data di atas dan memahami bahwa{" "}
                      <strong>
                        {preview.totalRowsToDelete.toLocaleString("id-ID")} baris TIDAK_HADIR kosong
                      </strong>{" "}
                      akan dihapus secara permanen, sementara seluruh data kehadiran aktif &amp; rekap
                      historis tetap aman.
                    </span>
                  </label>
                </>
              )}
            </>
          ) : null}
        </div>

        <DialogFooter className="border-t pt-3 gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={executing}
          >
            {result ? "Tutup" : "Batal"}
          </Button>
          {!result && preview && preview.totalRowsToDelete > 0 && (
            <Button
              type="button"
              variant="destructive"
              disabled={!confirmed || executing || scanning}
              onClick={handleExecute}
              className="gap-1.5"
            >
              {executing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Membersihkan...
                </>
              ) : (
                <>
                  <Trash2 className="w-4 h-4" />
                  Bersihkan {preview.totalRowsToDelete.toLocaleString("id-ID")} Baris Kosong
                </>
              )}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
