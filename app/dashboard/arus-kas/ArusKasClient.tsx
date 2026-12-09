"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeftRight,
  Camera,
  ChevronDown,
  Download,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  Minus,
  Pencil,
  Plus,
  Search,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Combobox } from "@/components/ui/combobox";
import { BaseModal, SummaryCard, SummaryGrid } from "@/components/shared";
import MobileBottomNav from "@/components/dashboard/MobileBottomNav";
import {
  createArusKasTransaksi,
  createBukuKas,
  deleteArusKasTransaksi,
  deleteBukuKas,
  updateArusKasTransaksi,
  updateBukuKas,
  type ArusKasTransaksiDto,
  type BukuKasDto,
} from "@/app/actions/arus-kas";

type SpjOption = {
  id: string;
  perihal: string;
  jenisSpj: string;
  tanggalSpj: string;
  totalPengeluaran: number;
  terbayar: boolean;
};

interface ArusKasClientProps {
  initialBukuList: BukuKasDto[];
  initialTransaksi: ArusKasTransaksiDto[];
  spjOptions: SpjOption[];
}

const DEFAULT_CATEGORIES = [
  "Anggaran / Dana",
  "Operasional",
  "Perjalanan Dinas",
  "Konsumsi",
  "Transportasi",
  "Pengadaan",
  "Lainnya",
];

const CATEGORY_COLORS = [
  "bg-orange-500",
  "bg-blue-500",
  "bg-emerald-500",
  "bg-violet-500",
  "bg-rose-500",
  "bg-amber-500",
  "bg-cyan-500",
];

function formatRp(val: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(val);
}

function formatShortRp(val: number) {
  if (Math.abs(val) >= 1_000_000) {
    return `${(val / 1_000_000).toFixed(1).replace(/\.0$/, "")}jt`;
  }
  if (Math.abs(val) >= 1_000) {
    return `${Math.round(val / 1_000)}k`;
  }
  return String(val);
}

function getDateKey(iso: string) {
  const d = new Date(iso);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatDateHeader(dateKey: string) {
  const todayKey = getDateKey(new Date().toISOString());
  const yest = new Date();
  yest.setDate(yest.getDate() - 1);
  const yestKey = getDateKey(yest.toISOString());

  if (dateKey === todayKey) return "Hari Ini";
  if (dateKey === yestKey) return "Kemarin";
  const d = new Date(`${dateKey}T00:00:00`);
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
}

async function compressImageFile(file: File, maxDim = 1280, quality = 0.72): Promise<File> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        if (width >= height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve(file);
            return;
          }
          const baseName = file.name.replace(/\.[^.]+$/, "") || "nota";
          resolve(new File([blob], `${baseName}.jpg`, { type: "image/jpeg" }));
        },
        "image/jpeg",
        quality
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Gagal membaca gambar."));
    };
    img.src = objectUrl;
  });
}

export default function ArusKasClient({
  initialBukuList,
  initialTransaksi,
  spjOptions,
}: ArusKasClientProps) {
  const router = useRouter();
  const [bukuList, setBukuList] = useState<BukuKasDto[]>(initialBukuList);
  const [activeBukuId, setActiveBukuId] = useState<string>(initialBukuList[0]?.id || "");
  const [transaksiList, setTransaksiList] = useState<ArusKasTransaksiDto[]>(initialTransaksi);

  // Filters
  const [search, setSearch] = useState("");
  const [filterMode, setFilterMode] = useState<string>("ALL"); // ALL | type:MASUK | type:KELUAR | type:PINDAH | acc:TUNAI | acc:NON_TUNAI | cat:<name> | spj:LINKED

  // Modals
  const [bukuModalOpen, setBukuModalOpen] = useState(false);
  const [saldoAwalModalOpen, setSaldoAwalModalOpen] = useState(false);
  const [trxModalOpen, setTrxModalOpen] = useState(false);
  const [editingTrx, setEditingTrx] = useState<ArusKasTransaksiDto | null>(null);

  // Buku Kas form
  const [newBukuNama, setNewBukuNama] = useState("");
  const [newBukuTunai, setNewBukuTunai] = useState(0);
  const [newBukuNonTunai, setNewBukuNonTunai] = useState(0);
  const [renamingBukuId, setRenamingBukuId] = useState<string | null>(null);
  const [renameBukuText, setRenameBukuText] = useState("");

  // Edit Detail Kas (Nama, PJ, Saldo Awal) form
  const [editNamaInput, setEditNamaInput] = useState("");
  const [editPjInput, setEditPjInput] = useState("");
  const [saldoTunaiInput, setSaldoTunaiInput] = useState(0);
  const [saldoNonTunaiInput, setSaldoNonTunaiInput] = useState(0);

  // Transaksi form
  const [jenis, setJenis] = useState<"KELUAR" | "MASUK" | "PINDAH">("KELUAR");
  const [akun, setAkun] = useState<"TUNAI" | "NON_TUNAI" | "MULTI">("TUNAI");
  const [nominalSingle, setNominalSingle] = useState(0);
  const [nominalTunai, setNominalTunai] = useState(0);
  const [nominalNonTunai, setNominalNonTunai] = useState(0);
  const [arahPindah, setArahPindah] = useState<"NON_TUNAI_KE_TUNAI" | "TUNAI_KE_NON_TUNAI">(
    "NON_TUNAI_KE_TUNAI"
  );
  const [uraian, setUraian] = useState("");
  const [kategori, setKategori] = useState("Operasional");
  const [customCategories, setCustomCategories] = useState<string[]>([]);
  const [showNewCat, setShowNewCat] = useState(false);
  const [newCatInput, setNewCatInput] = useState("");
  const [tanggal, setTanggal] = useState(() => new Date().toISOString().slice(0, 10));
  const [nomorBukti, setNomorBukti] = useState("");
  const [fotoNotaUrl, setFotoNotaUrl] = useState<string | null>(null);
  const [uploadingNota, setUploadingNota] = useState(false);
  const [notaSizeKb, setNotaSizeKb] = useState<number | null>(null);
  const [previewNotaUrl, setPreviewNotaUrl] = useState<string | null>(null);
  const [spjId, setSpjId] = useState("");
  const [syncToSpjPembayaran, setSyncToSpjPembayaran] = useState(false);

  const [isPending, startTransition] = useTransition();

  const activeBuku = useMemo(
    () => bukuList.find((b) => b.id === activeBukuId) || bukuList[0],
    [bukuList, activeBukuId]
  );

  // Transaksi milik buku kas aktif, urut kronologis untuk hitung running balance
  const activeTransactionsWithBalance = useMemo(() => {
    if (!activeBuku) return [];
    const list = transaksiList
      .filter((t) => t.bukuKasId === activeBuku.id)
      .sort((a, b) => {
        const diff = new Date(a.tanggal).getTime() - new Date(b.tanggal).getTime();
        if (diff !== 0) return diff;
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      });

    let curTunai = activeBuku.saldoAwalTunai;
    let curNonTunai = activeBuku.saldoAwalNonTunai;

    const computed = list.map((t) => {
      const total = t.nominalTunai + t.nominalNonTunai;
      if (t.jenis === "MASUK") {
        curTunai += t.nominalTunai;
        curNonTunai += t.nominalNonTunai;
      } else if (t.jenis === "KELUAR") {
        curTunai -= t.nominalTunai;
        curNonTunai -= t.nominalNonTunai;
      } else if (t.jenis === "PINDAH") {
        if (t.arahPindah === "TUNAI_KE_NON_TUNAI") {
          curTunai -= total;
          curNonTunai += total;
        } else {
          curNonTunai -= total;
          curTunai += total;
        }
      }
      return {
        ...t,
        totalNominal: total,
        runningSaldo: curTunai + curNonTunai,
      };
    });

    // Tampilkan terbaru di atas
    return computed.reverse();
  }, [activeBuku, transaksiList]);

  // Ringkasan saldo & kategori
  const summary = useMemo(() => {
    if (!activeBuku) {
      return {
        saldoTunai: 0,
        saldoNonTunai: 0,
        totalSaldo: 0,
        pctTunai: 0,
        pctNonTunai: 0,
        totalMasuk: 0,
        countMasuk: 0,
        totalKeluar: 0,
        countKeluar: 0,
        categories: [] as { name: string; amount: number; pct: number; color: string }[],
      };
    }

    let saldoTunai = activeBuku.saldoAwalTunai;
    let saldoNonTunai = activeBuku.saldoAwalNonTunai;
    let totalMasuk = 0;
    let countMasuk = 0;
    let totalKeluar = 0;
    let countKeluar = 0;
    const catMap = new Map<string, number>();

    for (const t of activeTransactionsWithBalance) {
      if (t.jenis === "MASUK") {
        saldoTunai += t.nominalTunai;
        saldoNonTunai += t.nominalNonTunai;
        totalMasuk += t.totalNominal;
        countMasuk += 1;
      } else if (t.jenis === "KELUAR") {
        saldoTunai -= t.nominalTunai;
        saldoNonTunai -= t.nominalNonTunai;
        totalKeluar += t.totalNominal;
        countKeluar += 1;
        catMap.set(t.kategori, (catMap.get(t.kategori) || 0) + t.totalNominal);
      } else if (t.jenis === "PINDAH") {
        if (t.arahPindah === "TUNAI_KE_NON_TUNAI") {
          saldoTunai -= t.totalNominal;
          saldoNonTunai += t.totalNominal;
        } else {
          saldoNonTunai -= t.totalNominal;
          saldoTunai += t.totalNominal;
        }
      }
    }

    const totalSaldo = saldoTunai + saldoNonTunai;
    const absSum = Math.max(0, saldoTunai) + Math.max(0, saldoNonTunai);
    const pctTunai = absSum > 0 ? Math.round((Math.max(0, saldoTunai) / absSum) * 100) : 0;
    const pctNonTunai = absSum > 0 ? 100 - pctTunai : 0;

    const categories = Array.from(catMap.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name, amount], idx) => ({
        name,
        amount,
        pct: totalKeluar > 0 ? Math.round((amount / totalKeluar) * 100) : 0,
        color: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
      }));

    return {
      saldoTunai,
      saldoNonTunai,
      totalSaldo,
      pctTunai,
      pctNonTunai,
      totalMasuk,
      countMasuk,
      totalKeluar,
      countKeluar,
      categories,
    };
  }, [activeBuku, activeTransactionsWithBalance]);

  const allCategories = useMemo(() => {
    const set = new Set([...DEFAULT_CATEGORIES, ...customCategories]);
    for (const t of activeTransactionsWithBalance) {
      if (t.jenis !== "PINDAH" && t.kategori) set.add(t.kategori);
    }
    return Array.from(set);
  }, [customCategories, activeTransactionsWithBalance]);

  // Filter transaksi
  const filteredTransactions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeTransactionsWithBalance.filter((t) => {
      if (filterMode.startsWith("type:")) {
        if (t.jenis !== filterMode.slice(5)) return false;
      } else if (filterMode === "acc:TUNAI") {
        if (t.nominalTunai <= 0 && t.jenis !== "PINDAH") return false;
      } else if (filterMode === "acc:NON_TUNAI") {
        if (t.nominalNonTunai <= 0 && t.jenis !== "PINDAH") return false;
      } else if (filterMode.startsWith("cat:")) {
        if (t.kategori !== filterMode.slice(4)) return false;
      } else if (filterMode === "spj:LINKED") {
        if (!t.spjId) return false;
      }

      if (q) {
        const hay = `${t.uraian} ${t.kategori} ${t.nomorBukti || ""} ${t.spj?.perihal || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activeTransactionsWithBalance, filterMode, search]);

  // Grouping per tanggal
  const groupedByDate = useMemo(() => {
    const map = new Map<
      string,
      { dateKey: string; net: number; items: typeof filteredTransactions }
    >();
    for (const t of filteredTransactions) {
      const key = getDateKey(t.tanggal);
      if (!map.has(key)) {
        map.set(key, { dateKey: key, net: 0, items: [] });
      }
      const g = map.get(key)!;
      g.items.push(t);
      if (t.jenis === "MASUK") g.net += t.totalNominal;
      else if (t.jenis === "KELUAR") g.net -= t.totalNominal;
    }
    return Array.from(map.values());
  }, [filteredTransactions]);

  const spjComboboxOptions = useMemo(() => {
    return [
      { value: "", label: "Tidak dikaitkan ke SPJ" },
      ...spjOptions.map((s) => ({
        value: s.id,
        label: `[${s.jenisSpj === "PERJADIN" ? "Perjadin" : s.jenisSpj === "MAKAN_MINUM" ? "Mamin" : "Honor"}] ${s.perihal}`,
      })),
    ];
  }, [spjOptions]);

  const toggleFilter = (mode: string) => {
    setFilterMode((prev) => (prev === mode ? "ALL" : mode));
  };

  // Open Create / Edit Transaction Modal
  const openCreateModal = (initialJenis: "KELUAR" | "MASUK" | "PINDAH" = "KELUAR") => {
    setEditingTrx(null);
    setJenis(initialJenis);
    setAkun("TUNAI");
    setNominalSingle(0);
    setNominalTunai(0);
    setNominalNonTunai(0);
    setArahPindah("NON_TUNAI_KE_TUNAI");
    setUraian("");
    setKategori(initialJenis === "MASUK" ? "Anggaran / Dana" : "Operasional");
    setTanggal(new Date().toISOString().slice(0, 10));
    setNomorBukti("");
    setFotoNotaUrl(null);
    setNotaSizeKb(null);
    setSpjId("");
    setSyncToSpjPembayaran(false);
    setShowNewCat(false);
    setTrxModalOpen(true);
  };

  const openEditModal = (t: ArusKasTransaksiDto) => {
    setEditingTrx(t);
    setJenis(t.jenis);
    setAkun(t.akun);
    if (t.jenis === "PINDAH") {
      setNominalSingle(t.nominalTunai + t.nominalNonTunai);
      setArahPindah(t.arahPindah || "NON_TUNAI_KE_TUNAI");
    } else if (t.akun === "MULTI") {
      setNominalTunai(t.nominalTunai);
      setNominalNonTunai(t.nominalNonTunai);
    } else {
      setNominalSingle(t.akun === "TUNAI" ? t.nominalTunai : t.nominalNonTunai);
    }
    setUraian(t.uraian);
    setKategori(t.kategori);
    setTanggal(getDateKey(t.tanggal));
    setNomorBukti(t.nomorBukti || "");
    setFotoNotaUrl(t.fotoNotaUrl || null);
    setNotaSizeKb(null);
    setSpjId(t.spjId || "");
    setSyncToSpjPembayaran(false);
    setShowNewCat(false);
    setTrxModalOpen(true);
  };

  const handleNotaFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0];
    e.target.value = "";
    if (!rawFile) return;
    if (!rawFile.type.startsWith("image/")) {
      toast.error("Pilih berkas gambar (JPG/PNG/WebP).");
      return;
    }

    setUploadingNota(true);
    try {
      const compressed = await compressImageFile(rawFile);
      const fd = new FormData();
      fd.append("file", compressed);

      const res = await fetch("/api/arus-kas/upload-nota", {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error || "Gagal mengunggah foto nota.");
      }
      setFotoNotaUrl(json.url);
      setNotaSizeKb(Math.max(1, Math.round(compressed.size / 1024)));
      toast.success(`Foto nota diunggah (${Math.max(1, Math.round(compressed.size / 1024))} KB).`);
    } catch (err: any) {
      toast.error(err?.message || "Gagal mengunggah foto nota.");
    } finally {
      setUploadingNota(false);
    }
  };

  const handleSaveTrx = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBuku) return;

    let nTunai = 0;
    let nNonTunai = 0;
    if (jenis === "PINDAH") {
      if (arahPindah === "NON_TUNAI_KE_TUNAI") {
        nTunai = nominalSingle;
      } else {
        nNonTunai = nominalSingle;
      }
    } else if (akun === "MULTI") {
      nTunai = nominalTunai;
      nNonTunai = nominalNonTunai;
    } else if (akun === "TUNAI") {
      nTunai = nominalSingle;
    } else {
      nNonTunai = nominalSingle;
    }

    if (nTunai + nNonTunai <= 0) {
      toast.error("Nominal harus lebih dari 0.");
      return;
    }
    if (!uraian.trim()) {
      toast.error("Uraian wajib diisi.");
      return;
    }

    startTransition(async () => {
      try {
        if (editingTrx) {
          const updated = await updateArusKasTransaksi(editingTrx.id, {
            jenis,
            akun,
            nominalTunai: nTunai,
            nominalNonTunai: nNonTunai,
            arahPindah: jenis === "PINDAH" ? arahPindah : null,
            uraian,
            kategori,
            tanggal,
            nomorBukti,
            fotoNotaUrl,
            spjId: spjId || null,
          });
          setTransaksiList((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
          toast.success("Catatan transaksi diperbarui.");
        } else {
          const created = await createArusKasTransaksi({
            bukuKasId: activeBuku.id,
            jenis,
            akun,
            nominalTunai: nTunai,
            nominalNonTunai: nNonTunai,
            arahPindah: jenis === "PINDAH" ? arahPindah : null,
            uraian,
            kategori,
            tanggal,
            nomorBukti,
            fotoNotaUrl,
            spjId: spjId || null,
            syncToSpjPembayaran: Boolean(spjId && syncToSpjPembayaran),
          });
          setTransaksiList((prev) => [created, ...prev]);
          toast.success(
            spjId && syncToSpjPembayaran
              ? "Transaksi dicatat & disinkronkan ke Uang Muka SPJ."
              : "Transaksi berhasil dicatat."
          );
        }
        setTrxModalOpen(false);
        router.refresh();
      } catch (err: any) {
        toast.error(err?.message || "Gagal menyimpan transaksi.");
      }
    });
  };

  const handleDeleteTrx = () => {
    if (!editingTrx) return;
    startTransition(async () => {
      try {
        await deleteArusKasTransaksi(editingTrx.id);
        setTransaksiList((prev) => prev.filter((x) => x.id !== editingTrx.id));
        setTrxModalOpen(false);
        toast.success("Transaksi dihapus.");
        router.refresh();
      } catch (err: any) {
        toast.error(err?.message || "Gagal menghapus transaksi.");
      }
    });
  };

  const handleSaveSaldoAwal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBuku) return;
    if (!editNamaInput.trim()) {
      toast.error("Nama buku kas wajib diisi.");
      return;
    }
    startTransition(async () => {
      try {
        const updated = await updateBukuKas(activeBuku.id, {
          nama: editNamaInput.trim(),
          penanggungJawab: editPjInput.trim() || null,
          saldoAwalTunai: saldoTunaiInput,
          saldoAwalNonTunai: saldoNonTunaiInput,
        });
        setBukuList((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
        setSaldoAwalModalOpen(false);
        toast.success("Detail arus kas diperbarui.");
        router.refresh();
      } catch (err: any) {
        toast.error(err?.message || "Gagal menyimpan detail arus kas.");
      }
    });
  };

  const handleCreateBuku = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBukuNama.trim()) {
      toast.error("Nama buku kas wajib diisi.");
      return;
    }
    startTransition(async () => {
      try {
        const created = await createBukuKas({
          nama: newBukuNama,
          saldoAwalTunai: newBukuTunai,
          saldoAwalNonTunai: newBukuNonTunai,
        });
        setBukuList((prev) => [...prev, created]);
        setActiveBukuId(created.id);
        setNewBukuNama("");
        setNewBukuTunai(0);
        setNewBukuNonTunai(0);
        setBukuModalOpen(false);
        toast.success(`Buku kas "${created.nama}" dibuat.`);
      } catch (err: any) {
        toast.error(err?.message || "Gagal membuat buku kas.");
      }
    });
  };

  const handleRenameBuku = (id: string) => {
    if (!renameBukuText.trim()) return;
    startTransition(async () => {
      try {
        const updated = await updateBukuKas(id, { nama: renameBukuText });
        setBukuList((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
        setRenamingBukuId(null);
        toast.success("Nama buku kas diperbarui.");
      } catch (err: any) {
        toast.error(err?.message || "Gagal mengubah nama.");
      }
    });
  };

  const handleDeleteBuku = (id: string) => {
    startTransition(async () => {
      try {
        await deleteBukuKas(id);
        const remaining = bukuList.filter((b) => b.id !== id);
        setBukuList(remaining);
        if (activeBukuId === id && remaining[0]) {
          setActiveBukuId(remaining[0].id);
        }
        toast.success("Buku kas dihapus.");
      } catch (err: any) {
        toast.error(err?.message || "Gagal menghapus buku kas.");
      }
    });
  };

  const handleExportXlsx = async () => {
    if (!activeBuku) return;
    try {
      const XLSX = await import("xlsx");
      const rows = activeTransactionsWithBalance.map((t, idx) => ({
        No: idx + 1,
        Tanggal: getDateKey(t.tanggal),
        Jenis: t.jenis,
        Akun: t.akun,
        Kategori: t.kategori,
        Uraian: t.uraian,
        "No. Bukti": t.nomorBukti || "",
        "Nominal Tunai": t.nominalTunai,
        "Nominal Non-Tunai": t.nominalNonTunai,
        Total: t.totalNominal,
        "Saldo Berjalan": t.runningSaldo,
        "Bukti Nota": t.fotoNotaUrl || "",
      }));

      const ws = XLSX.utils.json_to_sheet(rows);
      ws["!cols"] = [
        { wch: 5 },
        { wch: 12 },
        { wch: 10 },
        { wch: 12 },
        { wch: 18 },
        { wch: 36 },
        { wch: 14 },
        { wch: 15 },
        { wch: 16 },
        { wch: 15 },
        { wch: 16 },
        { wch: 28 },
      ];
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Arus Kas");
      const safeName = activeBuku.nama.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      XLSX.writeFile(wb, `arus-kas-${safeName || "buku-kas"}.xlsx`);
    } catch {
      toast.error("Gagal mengekspor Excel.");
    }
  };

  return (
    <div className="w-full space-y-4 pb-16">
      {/* 1. KPI SUMMARY GRID (REUSABLE SummaryGrid, HORIZONTAL SCROLL DI MOBILE) */}
      <SummaryGrid columns={4}>
        <SummaryCard
          title="Total Saldo"
          value={formatRp(summary.totalSaldo)}
          tone="primary"
          icon={<Wallet />}
          subtitle={
            <button
              type="button"
              onClick={() => {
                setEditNamaInput(activeBuku?.nama || "");
                setEditPjInput(activeBuku?.penanggungJawab || "");
                setSaldoTunaiInput(activeBuku?.saldoAwalTunai || 0);
                setSaldoNonTunaiInput(activeBuku?.saldoAwalNonTunai || 0);
                setSaldoAwalModalOpen(true);
              }}
              className="inline-flex items-center gap-1 text-primary hover:underline font-medium cursor-pointer"
            >
              <Pencil className="w-3 h-3" />
              Edit Detail Kas
            </button>
          }
        />

        <div
          onClick={() => toggleFilter("acc:TUNAI")}
          className="cursor-pointer min-w-[200px] sm:min-w-0 shrink-0 sm:shrink snap-start"
        >
          <SummaryCard
            title={`Kas Tunai (${summary.pctTunai}%)`}
            value={formatRp(summary.saldoTunai)}
            tone="slate"
            icon={<Wallet />}
            subtitle="Klik untuk filter Tunai"
            className={
              filterMode === "acc:TUNAI"
                ? "ring-1 ring-primary border-primary bg-primary/5"
                : "hover:border-primary/40 transition-colors"
            }
          />
        </div>

        <div
          onClick={() => toggleFilter("acc:NON_TUNAI")}
          className="cursor-pointer min-w-[200px] sm:min-w-0 shrink-0 sm:shrink snap-start"
        >
          <SummaryCard
            title={`Non-Tunai (${summary.pctNonTunai}%)`}
            value={formatRp(summary.saldoNonTunai)}
            tone="primary"
            icon={<ArrowLeftRight />}
            subtitle="Klik untuk filter Non-Tunai"
            className={
              filterMode === "acc:NON_TUNAI"
                ? "ring-1 ring-primary border-primary bg-primary/5"
                : "hover:border-primary/40 transition-colors"
            }
          />
        </div>

        <SummaryCard
          title={`Arus Kas (${summary.countMasuk + summary.countKeluar} entri)`}
          value={
            <span className="text-emerald-600">+{formatRp(summary.totalMasuk)}</span>
          }
          tone="emerald"
          icon={<Plus />}
          subtitle={
            <span className="text-rose-600 font-medium">
              Keluar: -{formatRp(summary.totalKeluar)} ({summary.countKeluar})
            </span>
          }
        />
      </SummaryGrid>

      {/* Expense Category Breakdown Bar (Full Width) */}
      {summary.categories.length > 0 && (
        <div className="bg-white border border-slate-200/80 rounded-xl px-4 py-3 space-y-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold uppercase tracking-wider text-slate-500">
              Komposisi Pengeluaran
            </span>
            <span className="text-slate-500 tabular-nums">
              Total Keluar: {formatRp(summary.totalKeluar)}
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden flex">
            {summary.categories.map((cat) => (
              <div
                key={cat.name}
                className={`${cat.color} h-full transition-all`}
                style={{ width: `${cat.pct}%` }}
                title={`${cat.name}: ${formatRp(cat.amount)} (${cat.pct}%)`}
              />
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {summary.categories.map((cat) => (
              <button
                key={cat.name}
                type="button"
                onClick={() => toggleFilter(`cat:${cat.name}`)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
                  filterMode === `cat:${cat.name}`
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-slate-50 text-slate-700 border-slate-200 hover:border-primary/40"
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${cat.color}`} />
                <span>{cat.name}</span>
                <span className="tabular-nums opacity-75">{cat.pct}%</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 2. TOOLBAR: SEARCH, FILTER & PRIMARY ACTIONS (FULL WIDTH) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[200px] sm:max-w-sm">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari uraian atau no. bukti..."
              className="h-9 pl-8 text-xs bg-white"
            />
          </div>

          <select
            value={filterMode}
            onChange={(e) => setFilterMode(e.target.value)}
            className="h-9 rounded-md border border-input bg-white px-2.5 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-primary"
          >
            <option value="ALL">Semua Transaksi</option>
            <optgroup label="Jenis">
              <option value="type:MASUK">Masuk</option>
              <option value="type:KELUAR">Keluar</option>
              <option value="type:PINDAH">Pindah Saldo</option>
            </optgroup>
            <optgroup label="Akun">
              <option value="acc:TUNAI">Tunai</option>
              <option value="acc:NON_TUNAI">Non-Tunai</option>
            </optgroup>
            <optgroup label="Kategori">
              {allCategories.map((c) => (
                <option key={c} value={`cat:${c}`}>
                  {c}
                </option>
              ))}
            </optgroup>
          </select>
        </div>

        <div className="hidden md:flex items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportXlsx}
            className="h-9 px-3 text-xs bg-white shadow-none"
          >
            <Download className="w-3.5 h-3.5 mr-1.5" />
            Excel
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => openCreateModal("PINDAH")}
            className="h-9 px-3 text-xs bg-white shadow-none"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 mr-1.5 text-primary" />
            Pindah Saldo
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => openCreateModal("KELUAR")}
            className="h-9 px-3.5 text-xs shadow-none"
          >
            <Plus className="w-3.5 h-3.5 mr-1" />
            Catat Transaksi
          </Button>
        </div>
      </div>

      {/* 4. DATE-GROUPED LEDGER CARDS */}
      {groupedByDate.length === 0 ? (
        <div className="bg-white border border-slate-200/80 rounded-xl p-10 text-center space-y-2">
          <Wallet className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-sm font-semibold text-slate-700">Belum ada catatan transaksi</p>
          <p className="text-xs text-slate-500">
            Klik tombol <strong>+ Catat</strong> untuk mulai mencatat arus kas atau kaitkan dengan SPJ.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {groupedByDate.map((group) => (
            <div
              key={group.dateKey}
              className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-xs"
            >
              <div className="flex items-center justify-between px-4 py-2 bg-slate-50/70 border-b border-slate-100">
                <span className="text-xs font-bold text-slate-700">
                  {formatDateHeader(group.dateKey)}
                </span>
                {group.net !== 0 && (
                  <span
                    className={`text-xs font-bold tabular-nums ${
                      group.net > 0 ? "text-emerald-600" : "text-rose-600"
                    }`}
                  >
                    {group.net > 0 ? `+${formatRp(group.net)}` : `-${formatRp(Math.abs(group.net))}`}
                  </span>
                )}
              </div>

              <div className="divide-y divide-slate-100">
                {group.items.map((t) => {
                  const isMasuk = t.jenis === "MASUK";
                  const isKeluar = t.jenis === "KELUAR";
                  const isPindah = t.jenis === "PINDAH";

                  const akunLabel = isPindah
                    ? t.arahPindah === "TUNAI_KE_NON_TUNAI"
                      ? "Tunai → Non-Tunai"
                      : "Non-Tunai → Tunai"
                    : t.akun === "MULTI"
                    ? `Multi (T ${formatShortRp(t.nominalTunai)} + NT ${formatShortRp(t.nominalNonTunai)})`
                    : t.akun === "TUNAI"
                    ? "Tunai"
                    : "Non-Tunai";

                  return (
                    <div
                      key={t.id}
                      onClick={() => openEditModal(t)}
                      className="flex items-start justify-between gap-3 px-4 py-3 hover:bg-slate-50/80 transition-colors cursor-pointer"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                            isMasuk
                              ? "bg-emerald-50 text-emerald-600"
                              : isKeluar
                              ? "bg-rose-50 text-rose-600"
                              : "bg-blue-50 text-blue-600"
                          }`}
                        >
                          {isMasuk ? (
                            <Plus className="w-4 h-4" />
                          ) : isKeluar ? (
                            <Minus className="w-4 h-4" />
                          ) : (
                            <ArrowLeftRight className="w-4 h-4" />
                          )}
                        </div>

                        <div className="min-w-0 space-y-0.5">
                          <p className="text-xs sm:text-sm font-semibold text-slate-900 leading-snug">
                            {t.uraian}
                          </p>
                          <p
                            className={`text-[11px] truncate ${
                              isPindah ? "text-blue-600 font-medium" : "text-slate-500"
                            }`}
                          >
                            {akunLabel}
                            {!isPindah && ` • ${t.kategori}`}
                            {t.nomorBukti && ` • #${t.nomorBukti}`}
                          </p>
                          {(t.spj || t.fotoNotaUrl) && (
                            <div className="pt-0.5 flex flex-wrap items-center gap-1.5">
                              {t.fotoNotaUrl && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setPreviewNotaUrl(t.fotoNotaUrl);
                                  }}
                                  className="inline-flex items-center gap-1 text-[10px] font-medium text-primary bg-primary/10 hover:bg-primary/15 border border-primary/20 rounded px-1.5 py-0.5 cursor-pointer"
                                >
                                  <ImageIcon className="w-2.5 h-2.5 shrink-0" />
                                  <span>Lihat Nota</span>
                                </button>
                              )}
                              {t.spj && (
                                <Link
                                  href={`/dashboard/spj/${t.spj.id}`}
                                  onClick={(e) => e.stopPropagation()}
                                  className="inline-flex items-center gap-1 text-[10px] font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200/70 rounded px-1.5 py-0.5 max-w-full"
                                >
                                  <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                                  <span className="truncate max-w-[220px]">
                                    SPJ: {t.spj.perihal || t.spj.jenisSpj}
                                  </span>
                                </Link>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <p
                          className={`text-xs sm:text-sm font-bold tabular-nums ${
                            isMasuk
                              ? "text-emerald-600"
                              : isKeluar
                              ? "text-rose-600"
                              : "text-blue-600"
                          }`}
                        >
                          {isMasuk ? "+" : isKeluar ? "-" : ""}
                          {formatRp(t.totalNominal)}
                        </p>
                        <p className="text-[10px] text-slate-400 tabular-nums mt-0.5">
                          Saldo {formatRp(t.runningSaldo)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* MODAL A: CATAT / EDIT TRANSAKSI */}
      <BaseModal
        open={trxModalOpen}
        onOpenChange={setTrxModalOpen}
        title={editingTrx ? "Edit Catatan Transaksi" : "Catat Transaksi"}
        size="md"
      >
        <form onSubmit={handleSaveTrx} className="space-y-3.5">
          {/* Segmented Type Tabs */}
          <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-lg">
            {(
              [
                { id: "KELUAR", label: "− Keluar", active: "bg-rose-600 text-white" },
                { id: "MASUK", label: "+ Masuk", active: "bg-emerald-600 text-white" },
                { id: "PINDAH", label: "⇄ Pindah", active: "bg-blue-600 text-white" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setJenis(tab.id)}
                className={`py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                  jenis === tab.id ? tab.active : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Akun / Arah Mutasi */}
          {jenis === "PINDAH" ? (
            <div className="flex items-center gap-2 bg-blue-50/60 border border-blue-200/70 rounded-lg p-2.5">
              <div className="flex-1 text-center">
                <p className="text-[10px] text-slate-500 uppercase font-semibold">Dari</p>
                <p className="text-xs font-bold text-slate-900">
                  {arahPindah === "NON_TUNAI_KE_TUNAI" ? "Non-Tunai" : "Tunai"}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setArahPindah((prev) =>
                    prev === "NON_TUNAI_KE_TUNAI" ? "TUNAI_KE_NON_TUNAI" : "NON_TUNAI_KE_TUNAI"
                  )
                }
                className="h-7 px-2 text-xs bg-white"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
              </Button>
              <div className="flex-1 text-center">
                <p className="text-[10px] text-slate-500 uppercase font-semibold">Ke</p>
                <p className="text-xs font-bold text-slate-900">
                  {arahPindah === "NON_TUNAI_KE_TUNAI" ? "Tunai" : "Non-Tunai"}
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Sumber Akun</Label>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: "TUNAI", label: "Tunai", sub: formatShortRp(summary.saldoTunai) },
                    { id: "NON_TUNAI", label: "Non-Tunai", sub: formatShortRp(summary.saldoNonTunai) },
                    { id: "MULTI", label: "Multi (2 Akun)", sub: "Gabungan" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAkun(opt.id)}
                    className={`rounded-lg border p-2 text-left transition-all cursor-pointer ${
                      akun === opt.id
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-slate-200 bg-white text-slate-700 hover:border-primary/40"
                    }`}
                  >
                    <p className="text-xs font-semibold">{opt.label}</p>
                    <p className={`text-[10px] tabular-nums ${akun === opt.id ? "text-slate-300" : "text-slate-400"}`}>
                      {opt.sub}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Nominal */}
          {jenis !== "PINDAH" && akun === "MULTI" ? (
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <Label className="text-xs">Nominal Tunai</Label>
                <CurrencyInput value={nominalTunai} onChange={(v) => setNominalTunai(Number(v) || 0)} className="h-9 text-xs" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Nominal Non-Tunai</Label>
                <CurrencyInput value={nominalNonTunai} onChange={(v) => setNominalNonTunai(Number(v) || 0)} className="h-9 text-xs" />
              </div>
              <div className="col-span-2 text-right text-xs font-semibold text-slate-600 tabular-nums">
                Total: {formatRp(nominalTunai + nominalNonTunai)}
              </div>
            </div>
          ) : (
            <div className="space-y-1">
              <Label className="text-xs">Nominal</Label>
              <CurrencyInput value={nominalSingle} onChange={(v) => setNominalSingle(Number(v) || 0)} className="h-9 text-sm font-semibold" />
            </div>
          )}

          {/* Uraian */}
          <div className="space-y-1">
            <Label className="text-xs">Uraian</Label>
            <Input
              value={uraian}
              onChange={(e) => setUraian(e.target.value)}
              placeholder={
                jenis === "PINDAH"
                  ? "Contoh: Tarik tunai operasional"
                  : "Keterangan singkat transaksi..."
              }
              className="h-9 text-xs"
            />
          </div>

          {/* Kategori */}
          {jenis !== "PINDAH" && (
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <Label className="text-xs">Kategori</Label>
                <button
                  type="button"
                  onClick={() => setShowNewCat((v) => !v)}
                  className="text-[11px] text-indigo-600 hover:underline font-medium cursor-pointer"
                >
                  {showNewCat ? "Batal" : "+ Kategori Baru"}
                </button>
              </div>
              {showNewCat ? (
                <div className="flex gap-1.5">
                  <Input
                    value={newCatInput}
                    onChange={(e) => setNewCatInput(e.target.value)}
                    placeholder="Nama kategori baru..."
                    className="h-9 text-xs"
                  />
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      const clean = newCatInput.trim();
                      if (!clean) return;
                      setCustomCategories((prev) => Array.from(new Set([...prev, clean])));
                      setKategori(clean);
                      setNewCatInput("");
                      setShowNewCat(false);
                    }}
                    className="h-9 px-3 text-xs"
                  >
                    Simpan
                  </Button>
                </div>
              ) : (
                <select
                  value={kategori}
                  onChange={(e) => setKategori(e.target.value)}
                  className="w-full h-9 rounded-md border border-input bg-white px-3 text-xs"
                >
                  {allCategories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {/* Tanggal & No Bukti */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <Label className="text-xs">Tanggal</Label>
              <Input
                type="date"
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">No. Bukti (Opsional)</Label>
              <Input
                value={nomorBukti}
                onChange={(e) => setNomorBukti(e.target.value)}
                placeholder="NOTA-01 / BKM-01"
                className="h-9 text-xs"
              />
            </div>
          </div>

          {/* Foto Bukti Nota (Auto-Compress -> Cloudflare R2) */}
          <div className="space-y-1.5">
            <Label className="text-xs">Foto Bukti Nota (Opsional)</Label>
            {fotoNotaUrl ? (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/70 p-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => setPreviewNotaUrl(fotoNotaUrl)}
                    className="w-11 h-11 rounded-md overflow-hidden border border-slate-200 bg-white shrink-0 cursor-pointer"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={fotoNotaUrl} alt="Bukti nota" className="w-full h-full object-cover" />
                  </button>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-800 truncate">Foto nota terlampir</p>
                    <p className="text-[10px] text-slate-500">
                      {notaSizeKb ? `Terkompresi ${notaSizeKb} KB • ` : ""}Klik foto untuk perbesar
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setFotoNotaUrl(null);
                    setNotaSizeKb(null);
                  }}
                  className="p-1.5 rounded-md text-rose-600 hover:bg-rose-50 cursor-pointer"
                  title="Hapus foto nota"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <label className="flex items-center justify-center gap-2 h-10 rounded-lg border border-dashed border-slate-300 hover:border-primary/60 bg-slate-50/50 hover:bg-primary/5 text-xs font-medium text-slate-600 hover:text-primary transition-colors cursor-pointer">
                {uploadingNota ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-primary" />
                    <span>Mengompres &amp; mengunggah ke R2...</span>
                  </>
                ) : (
                  <>
                    <Camera className="w-4 h-4" />
                    <span>Kamera / Pilih Foto Nota</span>
                  </>
                )}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleNotaFileChange}
                  disabled={uploadingNota}
                  className="hidden"
                />
              </label>
            )}
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
            {editingTrx ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleDeleteTrx}
                disabled={isPending}
                className="h-8 px-3 text-xs bg-rose-500/10 text-rose-700 hover:bg-rose-500/20"
              >
                <Trash2 className="w-3.5 h-3.5 mr-1" />
                Hapus
              </Button>
            ) : (
              <div />
            )}
            <Button type="submit" size="sm" disabled={isPending} className="h-8 px-4 text-xs shadow-none">
              {isPending && <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />}
              Simpan
            </Button>
          </div>
        </form>
      </BaseModal>

      {/* MODAL B: EDIT DETAIL ARUS KAS */}
      <BaseModal
        open={saldoAwalModalOpen}
        onOpenChange={setSaldoAwalModalOpen}
        title="Edit Detail Arus Kas"
        description="Perbarui nama buku kas, penanggung jawab, atau saldo awal."
        size="md"
        footer={
          <div className="flex justify-end gap-2 w-full">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSaldoAwalModalOpen(false)}
              className="h-8 text-xs shadow-none"
            >
              Batal
            </Button>
            <Button
              type="submit"
              form="edit-detail-kas-form"
              size="sm"
              disabled={isPending}
              className="h-8 px-4 text-xs shadow-none"
            >
              {isPending && <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />}
              Simpan Perubahan
            </Button>
          </div>
        }
      >
        <form id="edit-detail-kas-form" onSubmit={handleSaveSaldoAwal} className="space-y-3">
          <div className="space-y-1">
            <Label className="text-xs font-medium">Nama Buku Arus Kas</Label>
            <Input
              value={editNamaInput}
              onChange={(e) => setEditNamaInput(e.target.value)}
              placeholder="Nama buku kas..."
              className="h-9 text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-medium">Penanggung Jawab (Opsional)</Label>
            <Input
              value={editPjInput}
              onChange={(e) => setEditPjInput(e.target.value)}
              placeholder="Nama bendahara / pelaksana kegiatan"
              className="h-9 text-xs"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <Label className="text-xs">Saldo Awal Tunai</Label>
              <CurrencyInput value={saldoTunaiInput} onChange={(v) => setSaldoTunaiInput(Number(v) || 0)} className="h-9 text-xs" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Saldo Awal Non-Tunai</Label>
              <CurrencyInput value={saldoNonTunaiInput} onChange={(v) => setSaldoNonTunaiInput(Number(v) || 0)} className="h-9 text-xs" />
            </div>
          </div>
        </form>
      </BaseModal>

      {/* MODAL C: KELOLA BUKU KAS / KEGIATAN */}
      <BaseModal
        open={bukuModalOpen}
        onOpenChange={setBukuModalOpen}
        title="Daftar Buku Kas"
        size="md"
      >
        <div className="space-y-4">
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
            {bukuList.map((b) => {
              const isCurrent = b.id === activeBuku?.id;
              return (
                <div
                  key={b.id}
                  className={`flex items-center justify-between gap-2 px-3 py-2.5 ${
                    isCurrent ? "bg-slate-50" : "bg-white hover:bg-slate-50/70"
                  }`}
                >
                  {renamingBukuId === b.id ? (
                    <div className="flex items-center gap-1.5 flex-1">
                      <Input
                        value={renameBukuText}
                        onChange={(e) => setRenameBukuText(e.target.value)}
                        className="h-8 text-xs"
                      />
                      <Button size="sm" className="h-8 text-xs" onClick={() => handleRenameBuku(b.id)}>
                        Simpan
                      </Button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveBukuId(b.id);
                        setBukuModalOpen(false);
                        toast.success(`Aktif: ${b.nama}`);
                      }}
                      className="text-left flex-1 min-w-0 cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-slate-900 truncate">{b.nama}</span>
                        {isCurrent && (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-900 text-white">
                            Aktif
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        Awal: T {formatShortRp(b.saldoAwalTunai)} • NT {formatShortRp(b.saldoAwalNonTunai)}
                      </p>
                    </button>
                  )}

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setRenamingBukuId(b.id);
                        setRenameBukuText(b.nama);
                      }}
                      className="p-1.5 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
                      title="Ubah Nama"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    {bukuList.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteBuku(b.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                        title="Hapus Buku Kas"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <form onSubmit={handleCreateBuku} className="space-y-2.5 pt-2 border-t border-slate-100">
            <p className="text-xs font-bold text-slate-800">Buat Buku Kas Baru</p>
            <Input
              value={newBukuNama}
              onChange={(e) => setNewBukuNama(e.target.value)}
              placeholder="Nama buku kas (mis. Kas Rapat Kerja)"
              className="h-9 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-[11px]">Saldo Awal Tunai</Label>
                <CurrencyInput value={newBukuTunai} onChange={(v) => setNewBukuTunai(Number(v) || 0)} className="h-8 text-xs" />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px]">Saldo Awal Non-Tunai</Label>
                <CurrencyInput value={newBukuNonTunai} onChange={(v) => setNewBukuNonTunai(Number(v) || 0)} className="h-8 text-xs" />
              </div>
            </div>
            <div className="flex justify-end">
              <Button type="submit" size="sm" disabled={isPending} className="h-8 px-3 text-xs bg-slate-900 text-white">
                {isPending && <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />}
                Buat Buku Kas
              </Button>
            </div>
          </form>
        </div>
      </BaseModal>
      {/* MODAL D: PREVIEW FOTO NOTA */}
      <BaseModal
        open={Boolean(previewNotaUrl)}
        onOpenChange={(open) => !open && setPreviewNotaUrl(null)}
        title="Pratinjau Bukti Nota"
        size="md"
      >
        {previewNotaUrl && (
          <div className="space-y-3">
            <div className="rounded-lg overflow-hidden border border-slate-200 bg-slate-100 flex items-center justify-center max-h-[70vh]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewNotaUrl}
                alt="Pratinjau Bukti Nota"
                className="max-h-[70vh] w-auto object-contain"
              />
            </div>
            <div className="flex justify-end">
              <a
                href={previewNotaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Buka ukuran penuh
              </a>
            </div>
          </div>
        )}
      </BaseModal>

      <MobileBottomNav
        primaryAction={
          <Button
            type="button"
            onClick={() => openCreateModal("KELUAR")}
            className="w-full h-10 bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs shadow-sm"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            Catat Transaksi
          </Button>
        }
        secondaryDrawer={{
          title: "Opsi Arus Kas",
          description: "Aksi cepat pindah saldo, edit detail kas, atau ekspor Excel",
          children: (close) => (
            <>
              <button
                type="button"
                onClick={() => {
                  close();
                  openCreateModal("PINDAH");
                }}
                className="w-full flex items-center justify-between p-3 rounded-xl hover:bg-slate-50 border border-transparent hover:border-slate-100 transition-colors text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <ArrowLeftRight className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-900">Pindah Saldo</p>
                    <p className="text-[11px] text-slate-500">Mutasi antara Tunai dan Non-Tunai</p>
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  close();
                  setEditNamaInput(activeBuku?.nama || "");
                  setEditPjInput(activeBuku?.penanggungJawab || "");
                  setSaldoTunaiInput(activeBuku?.saldoAwalTunai || 0);
                  setSaldoNonTunaiInput(activeBuku?.saldoAwalNonTunai || 0);
                  setSaldoAwalModalOpen(true);
                }}
                className="w-full flex items-center justify-between p-3 rounded-xl hover:bg-slate-50 border border-transparent hover:border-slate-100 transition-colors text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                    <Pencil className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-900">Edit Detail Kas</p>
                    <p className="text-[11px] text-slate-500">Ubah nama, penanggung jawab, atau saldo awal</p>
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  close();
                  handleExportXlsx();
                }}
                className="w-full flex items-center justify-between p-3 rounded-xl hover:bg-slate-50 border border-transparent hover:border-slate-100 transition-colors text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                    <Download className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-900">Ekspor Excel (.xlsx)</p>
                    <p className="text-[11px] text-slate-500">Unduh seluruh catatan arus kas ini</p>
                  </div>
                </div>
              </button>
            </>
          ),
        }}
      />
    </div>
  );
}
