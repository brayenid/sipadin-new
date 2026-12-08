"use client";

import { useState, useMemo, useEffect } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  PageHeader,
  SummaryGrid,
  SummaryCard,
  SectionCard,
  DropdownButton,
  EmptyState,
  BaseModal,
} from "@/components/shared";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  createKegiatan,
  createSubKegiatan,
  createKodeRekening,
  deleteKegiatan,
  deleteSubKegiatan,
  deleteKodeRekening,
  updateKegiatan,
  updateSubKegiatan,
  updateKodeRekening,
  adjustPaguRekening,
  getRiwayatPerubahanRekening,
} from "@/app/actions/anggaran";
import {
  Loader2,
  Plus,
  Trash2,
  Save,
  Edit,
  X,
  ChevronLeft,
  FileDown,
  FileText,
  MoreVertical,
  History,
  SlidersHorizontal,
  ArrowUpRight,
  ArrowDownRight,
  ClipboardList,
} from "lucide-react";
import { formatCurrency, parseCurrency } from "@/lib/utils";
import Link from "next/link";
import MobileBottomNav from "@/components/dashboard/MobileBottomNav";
import * as XLSX from "xlsx";
import { PDFDownloadLink } from "@react-pdf/renderer";
import { ReportPDF } from "@/components/ReportPDF";
import { Wallet, TrendingDown, FolderKanban } from "lucide-react";

// Tipe data berdasarkan Prisma include
type KodeRekening = {
  id: string;
  kodeRekening: string;
  judulRekening: string;
  saldoAwal: bigint;
  sisaSaldo: bigint;
  _count?: { riwayatPerubahan: number };
};
type SubKegiatan = { id: string; kodeSub: string; judulSub: string; rekening: KodeRekening[]; users?: any[] };
type Kegiatan = { id: string; kodeKegiatan: string; judulKegiatan: string; subKegiatan: SubKegiatan[] };
type TahunAnggaran = { id: string; tahun: string; kegiatan: Kegiatan[] };

type DeleteTarget = { type: "kegiatan" | "sub" | "rekening"; id: string } | null;

const deleteLabel: Record<"kegiatan" | "sub" | "rekening", string> = {
  kegiatan: "Kegiatan",
  sub: "Sub-Kegiatan",
  rekening: "Kode Rekening",
};

export default function AnggaranDetailView({ tahunData, session, allTimKerja = [] }: { tahunData: TahunAnggaran, session?: any, allTimKerja?: any[] }) {
  const router = useRouter();
  const [data] = useState<TahunAnggaran>(tahunData);
  const [loading, setLoading] = useState(false);

  const summary = useMemo(() => {
    let totalPagu = BigInt(0);
    let totalSisa = BigInt(0);
    let totalSub = 0;
    data.kegiatan.forEach((k) => {
      totalSub += k.subKegiatan.length;
      k.subKegiatan.forEach((s) => {
        s.rekening.forEach((r) => {
          totalPagu += BigInt(r.saldoAwal);
          totalSisa += BigInt(r.sisaSaldo);
        });
      });
    });
    return {
      totalKegiatan: data.kegiatan.length,
      totalSub,
      totalPagu,
      totalTerpakai: totalPagu - totalSisa,
      totalSisa,
    };
  }, [data]);
  
  const isSuperAdmin = session?.user?.role === "SUPER_ADMIN";
  const userTeamId = session?.user?.teamId;

  // Function to check if user has access to edit/add on a subKegiatan
  const hasSubAccess = (sub: SubKegiatan) => {
    if (isSuperAdmin) return true;
    if (!sub.users || !session?.user?.id) return false;
    return sub.users.some((u: any) => u.id === session.user.id);
  };

  // Edit mode states
  const [isEditMode, setIsEditMode] = useState(false);
  const [editForm, setEditForm] = useState<any>({});
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
  }, []);

  const exportToExcel = () => {
    const excelData: any[] = [];
    
    data.kegiatan.forEach(keg => {
      let kegPagu = BigInt(0);
      let kegSisa = BigInt(0);
      keg.subKegiatan.forEach(sub => {
        sub.rekening.forEach(rek => {
          kegPagu += BigInt(rek.saldoAwal);
          kegSisa += BigInt(rek.sisaSaldo);
        });
      });
      excelData.push({
        'Kode': keg.kodeKegiatan,
        'Tingkat': 'Kegiatan',
        'Uraian': keg.judulKegiatan,
        'Pagu (Rp)': Number(kegPagu),
        'Terpakai (Rp)': Number(kegPagu - kegSisa),
        'Sisa (Rp)': Number(kegSisa),
      });

      keg.subKegiatan.forEach(sub => {
        let subPagu = BigInt(0);
        let subSisa = BigInt(0);
        sub.rekening.forEach(rek => {
          subPagu += BigInt(rek.saldoAwal);
          subSisa += BigInt(rek.sisaSaldo);
        });
        excelData.push({
          'Kode': sub.kodeSub,
          'Tingkat': 'Sub-Kegiatan',
          'Uraian': sub.judulSub,
          'Pagu (Rp)': Number(subPagu),
          'Terpakai (Rp)': Number(subPagu - subSisa),
          'Sisa (Rp)': Number(subSisa),
        });

        sub.rekening.forEach(rek => {
          const pagu = BigInt(rek.saldoAwal);
          const sisa = BigInt(rek.sisaSaldo);
          excelData.push({
            'Kode': rek.kodeRekening,
            'Tingkat': 'Rekening',
            'Uraian': rek.judulRekening,
            'Pagu (Rp)': Number(pagu),
            'Terpakai (Rp)': Number(pagu - sisa),
            'Sisa (Rp)': Number(sisa),
          });
        });
      });
    });

    const worksheet = XLSX.utils.json_to_sheet(excelData);

    // Set column widths
    worksheet['!cols'] = [
      { wch: 35 }, // Kode
      { wch: 15 }, // Tingkat
      { wch: 60 }, // Uraian
      { wch: 20 }, // Pagu
      { wch: 20 }, // Terpakai
      { wch: 20 }, // Sisa
    ];

    // Format currency columns
    for (const key in worksheet) {
      if (!key.startsWith('!')) {
        const cell = worksheet[key];
        // Apply number format with thousands separator to columns D, E, F (skip row 1)
        if ((key.startsWith('D') || key.startsWith('E') || key.startsWith('F')) && !key.endsWith('1')) {
          if (cell.t === 'n') {
            cell.z = '#,##0';
          }
        }
      }
    }

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Rincian Anggaran");
    XLSX.writeFile(workbook, `Laporan_Anggaran_${data.tahun}.xlsx`);
  };
  const [isSaving, setIsSaving] = useState(false);

  // Modals for Create
  const [isKegiatanOpen, setIsKegiatanOpen] = useState(false);
  const [isSubOpen, setIsSubOpen] = useState(false);
  const [isRekeningOpen, setIsRekeningOpen] = useState(false);

  // Modals for Penyesuaian Anggaran & Riwayat
  const [adjustTargetRek, setAdjustTargetRek] = useState<KodeRekening | null>(null);
  const [adjustMode, setAdjustMode] = useState<"TAMBAH" | "KURANG" | "SET">("TAMBAH");
  const [adjustAmount, setAdjustAmount] = useState<string>("");
  const [adjustKeterangan, setAdjustKeterangan] = useState<string>("");
  const [isAdjusting, setIsAdjusting] = useState<boolean>(false);

  const [historyTargetRek, setHistoryTargetRek] = useState<KodeRekening | null>(null);
  const [historyList, setHistoryList] = useState<any[]>([]);
  const [historyLoading, setHistoryLoading] = useState<boolean>(false);

  const [activeKegiatanId, setActiveKegiatanId] = useState<string | null>(null);
  const [activeSubId, setActiveSubId] = useState<string | null>(null);
  const [selectedUsersForSub, setSelectedUsersForSub] = useState<string[]>([]);

  const openAdjustDialog = (rek: KodeRekening) => {
    setAdjustTargetRek(rek);
    setAdjustMode("TAMBAH");
    setAdjustAmount("");
    setAdjustKeterangan("");
  };

  const openHistoryDialog = async (rek: KodeRekening) => {
    setHistoryTargetRek(rek);
    setHistoryLoading(true);
    try {
      const logs = await getRiwayatPerubahanRekening(rek.id);
      setHistoryList(logs);
    } catch (err: any) {
      toast.error(err.message || "Gagal memuat riwayat perubahan");
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTargetRek) return;

    const rawInput = parseCurrency(adjustAmount);
    const amountVal = BigInt(rawInput || 0);

    if (amountVal <= BigInt(0) && adjustMode !== "SET") {
      toast.error("Nominal penyesuaian harus lebih besar dari 0");
      return;
    }

    if (!adjustKeterangan.trim()) {
      toast.error("Harap isi keterangan/alasan perubahan anggaran");
      return;
    }

    let newPagu = adjustTargetRek.saldoAwal;
    if (adjustMode === "TAMBAH") {
      newPagu = adjustTargetRek.saldoAwal + amountVal;
    } else if (adjustMode === "KURANG") {
      newPagu = adjustTargetRek.saldoAwal - amountVal;
    } else {
      newPagu = amountVal;
    }

    if (newPagu < BigInt(0)) {
      toast.error("Nominal pagu anggaran baru tidak boleh negatif");
      return;
    }

    const selisih = newPagu - adjustTargetRek.saldoAwal;
    if (selisih === BigInt(0)) {
      toast.error("Pagu baru sama persis dengan pagu saat ini");
      return;
    }

    if (adjustTargetRek.sisaSaldo + selisih < BigInt(0)) {
      toast.error("Pengurangan pagu melebihi sisa saldo anggaran yang belum terpakai!");
      return;
    }

    setIsAdjusting(true);
    try {
      await adjustPaguRekening(adjustTargetRek.id, newPagu, adjustKeterangan);
      toast.success("Perubahan pagu anggaran berhasil dicatat!");
      setAdjustTargetRek(null);
      window.location.reload();
    } catch (err: any) {
      toast.error(err.message || "Gagal menyesuaikan anggaran");
    } finally {
      setIsAdjusting(false);
    }
  };

  // Delete confirmation dialog
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const handleDelete = (type: "kegiatan" | "sub" | "rekening", id: string) => {
    setDeleteTarget({ type, id });
    setDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setLoading(true);
    try {
      if (deleteTarget.type === "kegiatan") await deleteKegiatan(deleteTarget.id);
      if (deleteTarget.type === "sub") await deleteSubKegiatan(deleteTarget.id);
      if (deleteTarget.type === "rekening") await deleteKodeRekening(deleteTarget.id);
      window.location.reload();
    } catch (err: any) {
      toast.error(err.message || "Gagal menghapus data.");
    }
    setLoading(false);
    setDeleteDialogOpen(false);
    setDeleteTarget(null);
  };

  const handleCreateKegiatan = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    const formData = new FormData(e.currentTarget);
    try {
      await createKegiatan(data.id, formData.get("kode") as string, formData.get("judul") as string);
      setIsKegiatanOpen(false);
      window.location.reload();
    } catch (err: any) {
      toast.error(err.message || "Gagal membuat Kegiatan");
    }
    setLoading(false);
  };

  const handleCreateSubKegiatan = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!activeKegiatanId) return;
    setLoading(true);
    try {
      const formData = new FormData(e.currentTarget);
      const kodeSub = formData.get("kode") as string;
      const judulSub = formData.get("judul") as string;
      
      await createSubKegiatan(activeKegiatanId, kodeSub, judulSub, selectedUsersForSub);
      setIsSubOpen(false);
      setSelectedUsersForSub([]);
      window.location.reload();
    } catch (err: any) {
      toast.error(err.message || "Gagal membuat Sub-Kegiatan");
    }
    setLoading(false);
  };

  const handleCreateKodeRekening = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!activeSubId) return;
    setLoading(true);
    const formData = new FormData(e.currentTarget);
    const saldoAwal = BigInt(parseCurrency(formData.get("saldoAwal") as string));
    try {
      await createKodeRekening(activeSubId, formData.get("kode") as string, formData.get("judul") as string, saldoAwal);
      setIsRekeningOpen(false);
      window.location.reload();
    } catch (err: any) {
      toast.error(err.message || "Gagal membuat Kode Rekening");
    }
    setLoading(false);
  };

  const handleEditChange = (type: "kegiatan" | "sub" | "rekening", id: string, field: string, value: string) => {
    setEditForm((prev: any) => ({
      ...prev,
      [`${type}_${id}_${field}`]: value,
    }));
  };

  const isChanged = (type: "kegiatan" | "sub" | "rekening", id: string, field: string, originalValue: any) => {
    const currentValue = editForm[`${type}_${id}_${field}`];
    if (currentValue === undefined) return false;
    if (Array.isArray(originalValue)) {
      if (!Array.isArray(currentValue)) return false;
      return JSON.stringify([...originalValue].sort()) !== JSON.stringify([...currentValue].sort());
    }
    return currentValue !== originalValue;
  };

  const toggleEditMode = () => {
    if (!isEditMode) {
      const initialForm: any = {};
      data.kegiatan.forEach((k) => {
        initialForm[`kegiatan_${k.id}_kode`] = k.kodeKegiatan;
        initialForm[`kegiatan_${k.id}_judul`] = k.judulKegiatan;
        k.subKegiatan.forEach((s) => {
          initialForm[`sub_${s.id}_kode`] = s.kodeSub;
          initialForm[`sub_${s.id}_judul`] = s.judulSub;
          initialForm[`sub_${s.id}_users`] = s.users?.map((u: any) => u.id) || [];
          s.rekening.forEach((r) => {
            initialForm[`rekening_${r.id}_kode`] = r.kodeRekening;
            initialForm[`rekening_${r.id}_judul`] = r.judulRekening;
            initialForm[`rekening_${r.id}_saldo`] = new Intl.NumberFormat("id-ID").format(Number(r.saldoAwal));
          });
        });
      });
      setEditForm(initialForm);
    }
    setIsEditMode(!isEditMode);
  };

  const saveBulkEdit = async () => {
    setIsSaving(true);
    try {
      const promises: Promise<any>[] = [];
      data.kegiatan.forEach((k) => {
        const newKode = editForm[`kegiatan_${k.id}_kode`];
        const newJudul = editForm[`kegiatan_${k.id}_judul`];
        if (newKode !== k.kodeKegiatan || newJudul !== k.judulKegiatan) {
          promises.push(updateKegiatan(k.id, newKode, newJudul));
        }
        k.subKegiatan.forEach((s) => {
          if (!hasSubAccess(s)) return;
          const newSKode = editForm[`sub_${s.id}_kode`];
          const newSJudul = editForm[`sub_${s.id}_judul`];
          const newSUsers = editForm[`sub_${s.id}_users`];
          const oldUsersString = JSON.stringify([...(s.users?.map((u: any) => u.id) || [])].sort());
          const newUsersString = newSUsers ? JSON.stringify([...newSUsers].sort()) : oldUsersString;

          if (newSKode !== s.kodeSub || newSJudul !== s.judulSub || oldUsersString !== newUsersString) {
            promises.push(updateSubKegiatan(s.id, newSKode, newSJudul, newSUsers));
          }
          s.rekening.forEach((r) => {
            const newRKode = editForm[`rekening_${r.id}_kode`];
            const newRJudul = editForm[`rekening_${r.id}_judul`];
            const newRSaldo = BigInt(parseCurrency(editForm[`rekening_${r.id}_saldo`]));
            if (newRKode !== r.kodeRekening || newRJudul !== r.judulRekening || newRSaldo !== r.saldoAwal) {
              promises.push(updateKodeRekening(r.id, newRKode, newRJudul, newRSaldo));
            }
          });
        });
      });
      await Promise.all(promises);
      setIsEditMode(false);
      window.location.reload();
    } catch (err: any) {
      toast.error(err.message || "Terjadi kesalahan saat menyimpan perubahan massal.");
    }
    setIsSaving(false);
  };

  return (
    <>
      {/* ── Dialogs ─────────────────────────────────────────── */}

      {/* Delete Confirmation */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Konfirmasi Hapus</DialogTitle>
          </DialogHeader>
          <p className="text-sm mt-2">
            Yakin ingin menghapus{" "}
            <span className="font-semibold text-slate-900">
              {deleteTarget ? deleteLabel[deleteTarget.type] : "item"}
            </span>{" "}
            ini? Tindakan ini tidak dapat dibatalkan.
          </p>
          <div className="flex justify-end space-x-2 mt-4">
            <Button
              variant="outline"
              onClick={() => {
                setDeleteDialogOpen(false);
                setDeleteTarget(null);
              }}
              disabled={loading}
            >
              Batal
            </Button>
            <Button variant="destructive" onClick={confirmDelete} disabled={loading}>
              {loading ? <Loader2 className="animate-spin w-4 h-4 mr-2" /> : null}
              Hapus
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Create Kegiatan (BaseModal) */}
      <BaseModal
        open={isKegiatanOpen}
        onOpenChange={setIsKegiatanOpen}
        title="Buat Kegiatan Baru"
        description={`Tambahkan kegiatan baru untuk TA ${data.tahun}.`}
        size="sm"
      >
        <form onSubmit={handleCreateKegiatan} className="space-y-4">
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Kode Kegiatan</Label>
            <Input name="kode" required placeholder="Misal: 4.01.4..." />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Judul Kegiatan</Label>
            <Input name="judul" required placeholder="Koordinasi dan Konsultasi..." />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-border/60">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsKegiatanOpen(false)}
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

      {/* Create Sub-Kegiatan (BaseModal) */}
      <BaseModal
        open={isSubOpen}
        onOpenChange={setIsSubOpen}
        title="Buat Sub-Kegiatan"
        description="Tambahkan sub-kegiatan di bawah kegiatan terpilih."
        size="sm"
      >
        <form onSubmit={handleCreateSubKegiatan} className="space-y-4">
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Kode Sub-Kegiatan</Label>
            <Input name="kode" required placeholder="Misal: 4.01.4...001" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Judul Sub-Kegiatan</Label>
            <Input name="judul" required placeholder="Perjalanan Dinas..." />
          </div>

          {isSuperAdmin && (
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Tim yang Berhak Akses</Label>
              <div className="max-h-32 overflow-y-auto border border-input rounded-lg p-2.5 space-y-2 bg-muted/20">
                {allTimKerja?.map((t) => (
                  <label key={t.id} className="flex items-center gap-2 cursor-pointer text-xs">
                    <input
                      type="checkbox"
                      value={t.id}
                      checked={selectedUsersForSub.includes(t.id)}
                      onChange={(e) => {
                        if (e.target.checked) setSelectedUsersForSub([...selectedUsersForSub, t.id]);
                        else setSelectedUsersForSub(selectedUsersForSub.filter((id) => id !== t.id));
                      }}
                    />
                    <span>{t.name}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-border/60">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsSubOpen(false)}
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

      {/* Create Kode Rekening (BaseModal) */}
      <BaseModal
        open={isRekeningOpen}
        onOpenChange={setIsRekeningOpen}
        title="Buat Kode Rekening"
        description="Tambahkan mata anggaran dan pagu awal."
        size="sm"
      >
        <form onSubmit={handleCreateKodeRekening} className="space-y-4">
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Kode Rekening</Label>
            <Input name="kode" required placeholder="Misal: 5.1.02..." />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="judul-sub" className="text-xs font-medium">Judul Rekening</Label>
            <Input id="judul-sub" name="judul" required placeholder="Contoh: Belanja Perjalanan Dinas" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Saldo Awal (Pagu)</Label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs font-medium">Rp</span>
              <Input
                name="saldoAwal"
                required
                className="pl-9 tabular-nums"
                placeholder="50.000.000"
                onChange={(e) => {
                  const val = parseCurrency(e.target.value);
                  e.target.value = formatCurrency(Number(val)).replace("Rp", "").trim();
                }}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-border/60">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsRekeningOpen(false)}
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

      {/* Penyesuaian Anggaran (BaseModal) */}
      <BaseModal
        open={!!adjustTargetRek}
        onOpenChange={(open) => !open && setAdjustTargetRek(null)}
        title="Penyesuaian Anggaran"
        description="Tambah, kurangi, atau tetapkan pagu baru rekening."
        size="sm"
      >
        {adjustTargetRek && (
          <form onSubmit={handleAdjustSubmit} className="space-y-4">
            {/* Info Rekening */}
            <div className="bg-muted/40 border border-border/60 rounded-lg p-3 space-y-1 text-xs">
              <div className="font-mono text-muted-foreground font-semibold">{adjustTargetRek.kodeRekening}</div>
              <div className="font-medium text-foreground">{adjustTargetRek.judulRekening}</div>
              <div className="flex justify-between gap-2 pt-1.5 border-t border-border/50 mt-1.5 text-muted-foreground">
                <span>
                  Pagu:{" "}
                  <strong className="text-foreground tabular-nums">
                    Rp {Number(adjustTargetRek.saldoAwal).toLocaleString("id-ID")}
                  </strong>
                </span>
                <span>
                  Sisa:{" "}
                  <strong className="text-primary tabular-nums">
                    Rp {Number(adjustTargetRek.sisaSaldo).toLocaleString("id-ID")}
                  </strong>
                </span>
              </div>
            </div>

            {/* Mode Penyesuaian */}
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-foreground">Jenis Perubahan</Label>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-muted/60 rounded-lg">
                {(
                  [
                    { id: "TAMBAH", label: "Tambah (+)" },
                    { id: "KURANG", label: "Kurang (-)" },
                    { id: "SET", label: "Pagu Baru" },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className={`h-8 text-xs font-semibold rounded-md transition-colors ${
                      adjustMode === m.id
                        ? "bg-card text-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                    onClick={() => setAdjustMode(m.id)}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Input Nominal */}
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-foreground">
                {adjustMode === "TAMBAH" && "Nominal Tambahan (Rp)"}
                {adjustMode === "KURANG" && "Nominal Pengurangan (Rp)"}
                {adjustMode === "SET" && "Nominal Pagu Baru (Rp)"}
              </Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs font-medium">
                  Rp
                </span>
                <Input
                  required
                  value={adjustAmount}
                  onChange={(e) => {
                    const raw = e.target.value.replace(/[^0-9]/g, "");
                    setAdjustAmount(
                      raw ? new Intl.NumberFormat("id-ID").format(parseInt(raw, 10)) : ""
                    );
                  }}
                  placeholder={
                    adjustMode === "SET"
                      ? Number(adjustTargetRek.saldoAwal).toLocaleString("id-ID")
                      : "10.000.000"
                  }
                  className="pl-9 font-semibold tabular-nums"
                />
              </div>
            </div>

            {/* Preview Kalkulasi */}
            {adjustAmount &&
              (() => {
                const val = BigInt(parseCurrency(adjustAmount) || 0);
                let calculatedPagu = adjustTargetRek.saldoAwal;
                if (adjustMode === "TAMBAH") calculatedPagu += val;
                else if (adjustMode === "KURANG") calculatedPagu -= val;
                else calculatedPagu = val;

                const selisih = calculatedPagu - adjustTargetRek.saldoAwal;
                const calculatedSisa = adjustTargetRek.sisaSaldo + selisih;
                const isSisaMinus = calculatedSisa < BigInt(0);

                return (
                  <div
                    className={`p-2.5 rounded-lg border text-xs space-y-1 ${
                      isSisaMinus
                        ? "bg-destructive/10 border-destructive/20 text-destructive"
                        : "bg-primary/8 border-primary/15 text-foreground"
                    }`}
                  >
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Pagu Baru:</span>
                      <strong className="tabular-nums">
                        Rp {Number(calculatedPagu).toLocaleString("id-ID")}
                      </strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Estimasi Sisa:</span>
                      <strong
                        className={`tabular-nums ${
                          isSisaMinus ? "text-destructive" : "text-primary"
                        }`}
                      >
                        Rp {Number(calculatedSisa).toLocaleString("id-ID")}
                      </strong>
                    </div>
                    {isSisaMinus && (
                      <p className="text-[11px] font-medium pt-1">
                        Sisa saldo menjadi minus karena anggaran sudah terpakai oleh SPJ.
                      </p>
                    )}
                  </div>
                );
              })()}

            {/* Keterangan / Alasan Perubahan */}
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-foreground">
                Alasan / Keterangan <span className="text-destructive">*</span>
              </Label>
              <Input
                required
                value={adjustKeterangan}
                onChange={(e) => setAdjustKeterangan(e.target.value)}
                placeholder="Contoh: APBD-P TA 2026 / Pergeseran Kas..."
              />
              <p className="text-[11px] text-muted-foreground">
                Akan disimpan ke riwayat jejak rekam anggaran.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-border/60">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setAdjustTargetRek(null)}
                disabled={isAdjusting}
              >
                Batal
              </Button>
              <Button type="submit" size="sm" disabled={isAdjusting || !adjustAmount}>
                {isAdjusting ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Save className="size-3.5" />
                )}
                Simpan
              </Button>
            </div>
          </form>
        )}
      </BaseModal>

      {/* Riwayat Perubahan Anggaran (BaseModal) */}
      <BaseModal
        open={!!historyTargetRek}
        onOpenChange={(open) => !open && setHistoryTargetRek(null)}
        title="Riwayat Perubahan Anggaran"
        description="Jejak rekam penyesuaian pagu pada rekening terpilih."
        size="lg"
      >
        <div className="space-y-3">
          {historyTargetRek && (
            <div className="bg-muted/40 border border-border/60 rounded-lg p-3 text-xs space-y-1">
              <div className="font-mono text-muted-foreground font-semibold">
                {historyTargetRek.kodeRekening}
              </div>
              <div className="font-medium text-foreground">
                {historyTargetRek.judulRekening}
              </div>
              <div className="flex flex-wrap gap-4 pt-1.5 border-t border-border/50 mt-1 text-muted-foreground">
                <span>
                  Pagu Saat Ini:{" "}
                  <strong className="text-foreground tabular-nums">
                    Rp {Number(historyTargetRek.saldoAwal).toLocaleString("id-ID")}
                  </strong>
                </span>
                <span>
                  Sisa Saldo:{" "}
                  <strong className="text-primary tabular-nums">
                    Rp {Number(historyTargetRek.sisaSaldo).toLocaleString("id-ID")}
                  </strong>
                </span>
              </div>
            </div>
          )}

          {historyLoading ? (
            <div className="flex flex-col items-center justify-center py-10 text-muted-foreground">
              <Loader2 className="size-5 animate-spin mb-2 text-primary" />
              <p className="text-xs">Memuat riwayat perubahan...</p>
            </div>
          ) : historyList.length === 0 ? (
            <EmptyState
              icon={<History />}
              title="Belum ada riwayat perubahan"
              description="Setiap penyesuaian pagu akan otomatis tercatat di sini."
              className="py-8"
            />
          ) : (
            <div className="space-y-2.5">
              {historyList.map((log) => {
                const selisihBig = BigInt(log.selisih || "0");
                const isPositif = selisihBig > BigInt(0);
                return (
                  <div
                    key={log.id}
                    className="p-3 bg-card border border-border/60 rounded-lg space-y-2 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-medium text-foreground tabular-nums">
                          {new Date(log.createdAt).toLocaleDateString("id-ID", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                        <span className="text-muted-foreground text-[11px] ml-2">
                          oleh {log.createdByNama || "Pengguna"}
                        </span>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold tabular-nums border ${
                          isPositif
                            ? "bg-emerald-500/10 text-emerald-700 border-emerald-500/20 dark:text-emerald-400"
                            : "bg-rose-500/10 text-rose-700 border-rose-500/20 dark:text-rose-400"
                        }`}
                      >
                        {isPositif ? (
                          <ArrowUpRight className="size-3" />
                        ) : (
                          <ArrowDownRight className="size-3" />
                        )}
                        {isPositif ? "+" : ""}
                        Rp {Number(log.selisih).toLocaleString("id-ID")}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-muted-foreground text-[11px] bg-muted/40 px-2.5 py-1.5 rounded-md">
                      <span>
                        Pagu Semula:{" "}
                        <strong className="text-foreground tabular-nums">
                          Rp {Number(log.saldoSebelum).toLocaleString("id-ID")}
                        </strong>
                      </span>
                      <span>→</span>
                      <span>
                        Menjadi:{" "}
                        <strong className="text-foreground tabular-nums">
                          Rp {Number(log.saldoSesudah).toLocaleString("id-ID")}
                        </strong>
                      </span>
                    </div>

                    {log.keterangan && (
                      <p className="text-foreground font-medium text-[11px] bg-primary/5 border border-primary/15 px-2.5 py-1.5 rounded-md">
                        <span className="text-muted-foreground font-normal">Keterangan: </span>
                        {log.keterangan}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </BaseModal>

      {/* ── Main Content ─────────────────────────────────────── */}
      <div className="space-y-4">
        <PageHeader
          title={`Anggaran TA ${data.tahun}`}
          description="Kelola Kegiatan, Sub-Kegiatan, dan Kode Rekening."
          backHref="/dashboard/tahun-anggaran"
          backLabel="Kembali ke Tahun Anggaran"
          actions={
            <div className="hidden lg:flex items-center gap-2">
              {!isEditMode ? (
                <>
                  <DropdownButton
                    label="Lainnya"
                    variant="outline"
                    size="sm"
                    items={[
                      {
                        label: "Audit Penggunaan",
                        icon: <ClipboardList />,
                        onClick: () =>
                          router.push(`/dashboard/tahun-anggaran/${data.tahun}/audit`),
                      },
                      {
                        label: "Export Excel",
                        icon: <FileDown />,
                        onClick: exportToExcel,
                      },
                      {
                        label: "Edit Mode",
                        icon: <Edit />,
                        onClick: toggleEditMode,
                        separatorBefore: true,
                      },
                    ]}
                  />
                  {mounted && (
                    <PDFDownloadLink
                      document={<ReportPDF data={data} />}
                      fileName={`Laporan_Anggaran_${data.tahun}.pdf`}
                      className={buttonVariants({ variant: "outline", size: "sm" })}
                    >
                      {({ loading: pdfLoading }) => (
                        <>
                          {pdfLoading ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <FileText className="size-3.5" />
                          )}
                          PDF
                        </>
                      )}
                    </PDFDownloadLink>
                  )}
                  {isSuperAdmin && (
                    <Button size="sm" onClick={() => setIsKegiatanOpen(true)}>
                      <Plus className="size-3.5" />
                      Kegiatan
                    </Button>
                  )}
                </>
              ) : (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={toggleEditMode}
                    disabled={isSaving}
                  >
                    Batal
                  </Button>
                  <Button size="sm" onClick={saveBulkEdit} disabled={isSaving}>
                    {isSaving ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Save className="size-3.5" />
                    )}
                    Simpan
                  </Button>
                </>
              )}
            </div>
          }
        />

        {/* Uniform Summary Grid (horizontal scroll on mobile) */}
        <SummaryGrid columns={4}>
          <SummaryCard
            title="Kegiatan"
            value={summary.totalKegiatan.toString()}
            subtitle={`${summary.totalSub} sub-kegiatan`}
            icon={<FolderKanban />}
            tone="primary"
          />
          <SummaryCard
            title="Total Pagu"
            value={formatCurrency(Number(summary.totalPagu))}
            subtitle={`TA ${data.tahun}`}
            icon={<FileText />}
            tone="slate"
          />
          <SummaryCard
            title="Realisasi"
            value={formatCurrency(Number(summary.totalTerpakai))}
            subtitle={`TA ${data.tahun}`}
            icon={<TrendingDown />}
            tone="rose"
          />
          <SummaryCard
            title="Sisa Saldo"
            value={formatCurrency(Number(summary.totalSisa))}
            subtitle={`TA ${data.tahun}`}
            icon={<Wallet />}
            tone="emerald"
          />
        </SummaryGrid>

        {/* Rincian List */}
        <SectionCard noPadding>
          {data.kegiatan.length === 0 ? (
            <EmptyState
              icon={<FolderKanban />}
              title="Belum ada Kegiatan"
              description="Tambahkan kegiatan baru untuk mulai menyusun rincian anggaran tahun ini."
            />
          ) : (
            <div className="flex flex-col divide-y divide-border/60">
              {data.kegiatan.map((keg) => (
                <div key={keg.id} className="flex flex-col">
                  {/* Kegiatan header */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between p-5 bg-white gap-4">
                    <div className="flex-1">
                      {isEditMode ? (
                        <div className="flex gap-2 w-full">
                          <Input
                            placeholder="Kode Kegiatan (contoh: 4.01.4.01.0)"
                            value={editForm[`kegiatan_${keg.id}_kode`] || ""}
                            onChange={(e) => handleEditChange("kegiatan", keg.id, "kode", e.target.value)}
                            className={`w-1/3 bg-white ${isChanged("kegiatan", keg.id, "kode", keg.kodeKegiatan) ? "bg-amber-50 border-amber-400" : ""}`}
                          />
                          <Input
                            placeholder="Judul Kegiatan"
                            value={editForm[`kegiatan_${keg.id}_judul`] || ""}
                            onChange={(e) => handleEditChange("kegiatan", keg.id, "judul", e.target.value)}
                            className={`flex-1 bg-white ${isChanged("kegiatan", keg.id, "judul", keg.judulKegiatan) ? "bg-amber-50 border-amber-400" : ""}`}
                          />
                        </div>
                      ) : (
                        <>
                          <div className="text-[10px] sm:text-xs text-slate-500 font-mono mb-0.5 sm:mb-1">{keg.kodeKegiatan}</div>
                          <div className="text-sm sm:text-base font-medium text-slate-900">{keg.judulKegiatan}</div>
                        </>
                      )}
                    </div>
                    
                    {!isEditMode && (
                      <div className="flex flex-col items-start sm:items-end mt-2 sm:mt-0 mr-0 sm:mr-4">
                        {(() => {
                          let kegPagu = BigInt(0);
                          let kegSisa = BigInt(0);
                          keg.subKegiatan.forEach((s: any) => {
                            s.rekening.forEach((r: any) => {
                              kegPagu += r.saldoAwal;
                              kegSisa += r.sisaSaldo;
                            });
                          });
                          return (
                            <>
                              <div className="text-[10px] sm:text-sm text-slate-500">Pagu: Rp {Number(kegPagu).toLocaleString("id-ID")}</div>
                              <div className="text-xs sm:text-sm font-bold text-slate-800">Sisa: Rp {Number(kegSisa).toLocaleString("id-ID")}</div>
                            </>
                          );
                        })()}
                      </div>
                    )}

                    {!isEditMode && isSuperAdmin && (
                      <div className="flex gap-1 shrink-0">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setActiveKegiatanId(keg.id);
                            setIsSubOpen(true);
                          }}
                        >
                          <Plus className="w-3 h-3 mr-1" /> Sub-Kegiatan
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive hover:bg-destructive/10"
                          onClick={() => handleDelete("kegiatan", keg.id)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col">
                    {keg.subKegiatan.length === 0 ? (
                      <div className="px-5 pb-5 pt-0 text-sm text-slate-400">Belum ada Sub-Kegiatan.</div>
                    ) : (
                      keg.subKegiatan.map((sub) => (
                        <div key={sub.id} className="flex flex-col border-t border-slate-100">
                          {/* Sub-Kegiatan row */}
                          <div className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between bg-white gap-3 sm:gap-4 ml-2 sm:ml-8 border-l-2 border-slate-200 pl-3 sm:pl-4`}>
                            <div className="flex-1">
                              {isEditMode && hasSubAccess(sub) ? (
                                <div className="flex flex-col gap-2 w-full">
                                  <div className="flex gap-2 w-full">
                                    <Input
                                      placeholder="Kode Sub-Kegiatan (contoh: 4.01.4.01.0.00.0.000.001.001)"
                                      value={editForm[`sub_${sub.id}_kode`] || ""}
                                      onChange={(e) => handleEditChange("sub", sub.id, "kode", e.target.value)}
                                      className={`w-1/3 ${isChanged("sub", sub.id, "kode", sub.kodeSub) ? "bg-amber-50 border-amber-400" : ""}`}
                                    />
                                    <Input
                                      placeholder="Judul Sub-Kegiatan"
                                      value={editForm[`sub_${sub.id}_judul`] || ""}
                                      onChange={(e) => handleEditChange("sub", sub.id, "judul", e.target.value)}
                                      className={`flex-1 ${isChanged("sub", sub.id, "judul", sub.judulSub) ? "bg-amber-50 border-amber-400" : ""}`}
                                    />
                                  </div>
                                  {isSuperAdmin && (
                                    <div className={`flex flex-wrap gap-3 p-2 border rounded-md ${isChanged("sub", sub.id, "users", sub.users?.map((u: any) => u.id) || []) ? "bg-amber-50 border-amber-400" : "bg-slate-50/50"}`}>
                                      <div className="w-full text-xs font-semibold text-slate-500">Edit Akses Tim Kerja:</div>
                                      {allTimKerja?.map(t => {
                                        const currentUsers = editForm[`sub_${sub.id}_users`] || [];
                                        return (
                                          <label key={t.id} className="flex items-center gap-1.5 cursor-pointer text-xs">
                                            <input 
                                              type="checkbox" 
                                              checked={currentUsers.includes(t.id)}
                                              onChange={(e) => {
                                                const newUsers = e.target.checked 
                                                  ? [...currentUsers, t.id]
                                                  : currentUsers.filter((id: string) => id !== t.id);
                                                handleEditChange("sub", sub.id, "users", newUsers);
                                              }}
                                            />
                                            <span>{t.name}</span>
                                          </label>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <>
                                  <div className="text-[10px] sm:text-xs text-slate-500 font-mono mb-0.5 sm:mb-1">{sub.kodeSub}</div>
                                  <div className="font-medium text-slate-800 text-xs sm:text-sm">{sub.judulSub}</div>
                                </>
                              )}
                            </div>
                            
                            {!isEditMode && (
                              <div className="flex flex-col items-start sm:items-end mt-2 sm:mt-0 mr-0 sm:mr-4">
                                {(() => {
                                  let subPagu = BigInt(0);
                                  let subSisa = BigInt(0);
                                  sub.rekening.forEach((r: any) => {
                                    subPagu += r.saldoAwal;
                                    subSisa += r.sisaSaldo;
                                  });
                                  return (
                                    <>
                                      <div className="text-[10px] sm:text-sm text-slate-500">Pagu: Rp {Number(subPagu).toLocaleString("id-ID")}</div>
                                      <div className="text-xs sm:text-sm font-bold text-slate-700">Sisa: Rp {Number(subSisa).toLocaleString("id-ID")}</div>
                                    </>
                                  );
                                })()}
                              </div>
                            )}

                            {!isEditMode && hasSubAccess(sub) && (
                              <div className="flex gap-1 shrink-0">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setActiveSubId(sub.id);
                                    setIsRekeningOpen(true);
                                  }}
                                >
                                  <Plus className="w-3 h-3 mr-1" /> Rekening
                                </Button>
                                {isSuperAdmin && (
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="text-destructive hover:bg-destructive/10"
                                    onClick={() => handleDelete("sub", sub.id)}
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </Button>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Rekening rows */}
                          <div className={`px-3 sm:px-5 pb-3 sm:pb-5 space-y-2 sm:space-y-3 ml-2 sm:ml-8 pl-3 sm:pl-4`}>
                            {sub.rekening.length === 0 ? (
                              <div className="p-3 bg-slate-50/50 rounded-md text-xs sm:text-sm text-slate-400 text-center border border-dashed border-slate-200">
                                Belum ada Kode Rekening yang dianggarkan.
                              </div>
                            ) : (
                              sub.rekening.map((rek) => (
                                <div
                                  key={rek.id}
                                  className="flex flex-col lg:flex-row lg:items-center justify-between p-3 sm:p-4 rounded-lg border border-slate-100 bg-white gap-3 sm:gap-4"
                                >
                                  <div className="flex-1 min-w-0 sm:min-w-[200px]">
                                    {isEditMode && hasSubAccess(sub) ? (
                                      <div className="flex flex-col gap-2">
                                        <div className="flex gap-2">
                                          <Input
                                            placeholder="Kode Rekening"
                                            value={editForm[`rekening_${rek.id}_kode`] || ""}
                                            onChange={(e) =>
                                              handleEditChange("rekening", rek.id, "kode", e.target.value)
                                            }
                                            className={`w-1/3 h-8 text-xs focus:border-solid border-slate-300 ${isChanged("rekening", rek.id, "kode", rek.kodeRekening) ? "bg-amber-50 border-amber-400 border-solid" : "border-dashed"}`}
                                          />
                                          <Input
                                            placeholder="Judul Rekening"
                                            value={editForm[`rekening_${rek.id}_judul`] || ""}
                                            onChange={(e) =>
                                              handleEditChange("rekening", rek.id, "judul", e.target.value)
                                            }
                                            className={`flex-1 h-8 text-xs focus:border-solid border-slate-300 ${isChanged("rekening", rek.id, "judul", rek.judulRekening) ? "bg-amber-50 border-amber-400 border-solid" : "border-dashed"}`}
                                          />
                                        </div>
                                      </div>
                                    ) : (
                                      <div className="flex flex-col gap-0.5 sm:gap-1">
                                        <span className="text-[10px] sm:text-xs font-mono text-slate-500">{rek.kodeRekening}</span>
                                        <span className="text-xs sm:text-sm font-medium text-slate-700">{rek.judulRekening}</span>
                                      </div>
                                    )}
                                  </div>

                                  <div className="text-left sm:text-right mt-1 sm:mt-0">
                                    {isEditMode && hasSubAccess(sub) ? (
                                      <div className="relative w-full sm:w-32">
                                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-500">
                                          Rp
                                        </span>
                                        <Input
                                          value={editForm[`rekening_${rek.id}_saldo`] || ""}
                                          onChange={(e) => {
                                            const rawValue = e.target.value.replace(/[^0-9]/g, "");
                                            const formattedValue = rawValue ? new Intl.NumberFormat("id-ID").format(parseInt(rawValue, 10)) : "";
                                            handleEditChange("rekening", rek.id, "saldo", formattedValue);
                                          }}
                                          className={`pl-8 text-xs text-right ${isChanged("rekening", rek.id, "saldo", new Intl.NumberFormat("id-ID").format(Number(rek.saldoAwal))) ? "bg-amber-50 border-amber-400" : ""}`}
                                        />
                                      </div>
                                    ) : (
                                      <div className="flex flex-col items-start sm:items-end gap-0.5">
                                        <div className="text-[10px] sm:text-sm text-slate-500">
                                          Pagu: Rp {Number(rek.saldoAwal).toLocaleString("id-ID")}
                                        </div>
                                        <div className="text-xs sm:text-sm font-bold text-slate-900">
                                          Sisa: Rp {Number(rek.sisaSaldo).toLocaleString("id-ID")}
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                  {!isEditMode && (
                                    <div className="flex items-center gap-1 shrink-0 justify-end">
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        className="h-8 w-8 p-0 text-slate-600 hover:text-blue-600 hover:bg-blue-50 relative"
                                        title="Riwayat Perubahan Anggaran"
                                        onClick={() => openHistoryDialog(rek)}
                                      >
                                        <History className="w-3.5 h-3.5" />
                                        {(rek._count?.riwayatPerubahan ?? 0) > 0 && (
                                          <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-blue-600 text-[9px] font-bold text-white">
                                            {rek._count?.riwayatPerubahan}
                                          </span>
                                        )}
                                      </Button>

                                      {hasSubAccess(sub) && (
                                        <>
                                          <Button
                                            size="sm"
                                            variant="ghost"
                                            className="h-8 w-8 p-0 text-slate-600 hover:text-amber-600 hover:bg-amber-50"
                                            title="Sesuaikan Anggaran (Tambah/Kurang)"
                                            onClick={() => openAdjustDialog(rek)}
                                          >
                                            <SlidersHorizontal className="w-3.5 h-3.5" />
                                          </Button>

                                          <Button
                                            size="sm"
                                            variant="ghost"
                                            className="h-8 w-8 p-0 text-destructive hover:bg-destructive/10"
                                            title="Hapus Rekening"
                                            onClick={() => handleDelete("rekening", rek.id)}
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </Button>
                                        </>
                                      )}
                                    </div>
                                  )}
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        {/* Mobile Actions */}
        {/* Mobile Actions (3-button standard) */}
        {isEditMode ? (
          <MobileBottomNav
            primaryAction={
              <Button
                className="w-full h-10 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-sm"
                onClick={saveBulkEdit}
                disabled={isSaving}
              >
                {isSaving ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Save className="w-4 h-4 mr-1.5" />}
                Simpan Perubahan
              </Button>
            }
            secondaryDrawer={{
              title: "Batal Pengeditan",
              description: "Kembalikan perubahan formulir anggaran",
              children: (close) => (
                <Button
                  variant="outline"
                  className="w-full text-xs text-rose-600 border-rose-200 hover:bg-rose-50"
                  onClick={() => {
                    close();
                    toggleEditMode();
                  }}
                  disabled={isSaving}
                >
                  <X className="w-4 h-4 mr-1.5" /> Batalkan Mode Edit
                </Button>
              ),
            }}
          />
        ) : (
          <MobileBottomNav
            primaryAction={
              isSuperAdmin ? (
                <Button
                  className="w-full h-10 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-sm"
                  onClick={() => setIsKegiatanOpen(true)}
                >
                  <Plus className="w-4 h-4 mr-1.5" />
                  Kegiatan Baru
                </Button>
              ) : (
                <Button
                  variant="outline"
                  className="w-full h-10 bg-white font-semibold text-xs border-slate-200"
                  onClick={toggleEditMode}
                >
                  <Edit className="w-4 h-4 mr-1.5 text-slate-600" />
                  Mode Edit Massal
                </Button>
              )
            }
            secondaryDrawer={{
              title: "Opsi & Ekspor Anggaran",
              description: "Pengaturan pengeditan massal dan ekspor berkas",
              children: (close) => (
                <div className="space-y-1.5">
                  <Link
                    href={`/dashboard/tahun-anggaran/${data.tahun}/audit`}
                    onClick={close}
                    className="w-full flex items-center justify-between p-3 rounded-xl hover:bg-slate-50 border border-transparent hover:border-slate-100 transition-colors group text-left"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                        <ClipboardList className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-900 group-hover:text-blue-600">
                          Audit Penggunaan Anggaran
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Lihat daftar SPJ per kode rekening &amp; cek kesesuaian saldo
                        </p>
                      </div>
                    </div>
                  </Link>

                  <button
                    type="button"
                    onClick={() => {
                      close();
                      toggleEditMode();
                    }}
                    className="w-full flex items-center justify-between p-3 rounded-xl hover:bg-slate-50 border border-transparent hover:border-slate-100 transition-colors group text-left"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                        <Edit className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-900 group-hover:text-indigo-600">
                          Bulk Edit Anggaran
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Ubah kode, judul, dan pagu langsung di tabel
                        </p>
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      close();
                      exportToExcel();
                    }}
                    className="w-full flex items-center justify-between p-3 rounded-xl hover:bg-slate-50 border border-transparent hover:border-slate-100 transition-colors group text-left"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                        <FileDown className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-900 group-hover:text-emerald-600">
                          Ekspor ke Excel
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Unduh rincian anggaran ke dalam file .xlsx
                        </p>
                      </div>
                    </div>
                  </button>

                  {mounted && (
                    <div className="p-1">
                      <PDFDownloadLink
                        document={<ReportPDF data={data} />}
                        fileName={`Laporan_Anggaran_${data.tahun}.pdf`}
                        className="flex items-center justify-between p-2.5 rounded-xl hover:bg-slate-50 border border-transparent hover:border-slate-100 transition-colors group text-left"
                        onClick={close}
                      >
                        {({ loading }) => (
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                              <FileText className="w-5 h-5" />
                            </div>
                            <div>
                              <p className="text-xs font-bold text-slate-900 group-hover:text-rose-600">
                                Ekspor ke PDF
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {loading ? "Menyiapkan PDF..." : "Unduh lembar laporan cetak format PDF"}
                              </p>
                            </div>
                          </div>
                        )}
                      </PDFDownloadLink>
                    </div>
                  )}
                </div>
              ),
            }}
          />
        )}
      </div>
    </>
  );
}
