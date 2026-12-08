"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Combobox } from "@/components/ui/combobox";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SectionCard, EmptyState } from "@/components/shared";
import { Trash2, Plus, Loader2, ArrowRight, ArrowLeft, CheckCircle2, ExternalLink, Users, ChevronRight } from "lucide-react";
import { createSpjTransaction } from "@/app/actions/spj";
import { cn } from "@/lib/utils";
import PerihalReviewHint from "@/components/spj/PerihalReviewHint";

// -- TYPES --
type SpjWizardProps = {
  pegawais: any[];
  vendors: any[];
  tahunAnggarans: any[];
  teams?: any[];
  userRole?: string;
  userTeamId?: string;
  userId?: string;
};

export default function SpjWizard({ pegawais, vendors, tahunAnggarans, teams = [], userRole, userTeamId, userId }: SpjWizardProps) {
  const router = useRouter();
  
  // -- STATE: TAB NAV --
  const [activeTab, setActiveTab] = useState("step-1");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // -- STATE: FORM DATA --
  const [jenisSpj, setJenisSpj] = useState("PERJADIN");
  const [tanggalSpj, setTanggalSpj] = useState("");
  const [tanggalPelaksanaan, setTanggalPelaksanaan] = useState("");
  const [kodeRekeningId, setKodeRekeningId] = useState("");
  const [nomorBku, setNomorBku] = useState("");
  const [driveUrl, setDriveUrl] = useState("");
  const [perihal, setPerihal] = useState("");
  const [perihalBlurSignal, setPerihalBlurSignal] = useState(0);
  const [selectedUserId, setSelectedUserId] = useState(userRole !== "SUPER_ADMIN" ? userId : "");
  
  // Derived state
  const selectedTeamId = useMemo(() => {
    if (userRole !== "SUPER_ADMIN") return userTeamId;
    if (!selectedUserId) return "";
    const selectedUser = teams.find(t => t.id === selectedUserId);
    return selectedUser ? selectedUser.teamId : "";
  }, [selectedUserId, teams, userRole, userTeamId]);
  
  // Step 2: Spesifik
  const [perjadin, setPerjadin] = useState({
    tempatBerangkat: "Sendawar",
    tempatTujuan: "",
    tglBerangkat: "",
    tglKembali: "",
    lamaPerjalanan: "",
    alatAngkut: "Darat",
    tingkatPerjadin: "C",
  });

  const [mamin, setMamin] = useState({
    vendorId: "",
    jumlahPeserta: "",
  });

  // Step 3: Rincian Harga
  const [rincian, setRincian] = useState<any[]>([{ id: `temp-initial-1`, uraian: "", hargaSatuan: "0", qty: "1", satuan: "Kali", total: "0" }]);

  // Step 4: Roster (Pegawai)
  const [roster, setRoster] = useState<any[]>([]);

  // -- OPTIONS FORMATTING --
  const kodeRekeningOptions = useMemo(() => {
    if (userRole === "SUPER_ADMIN" && !selectedUserId) return [];
    const options: any[] = [];
    tahunAnggarans.forEach((ta) => {
      ta.kegiatan.forEach((k: any) => {
        k.subKegiatan.forEach((sk: any) => {
          // If super admin, verify the subKegiatan is accessible to the selected user (Tim Kerja account)
          if (userRole === "SUPER_ADMIN") {
            const hasUserAccess = sk.users?.some((u: any) => u.id === selectedUserId);
            if (!hasUserAccess) return;
          }
          sk.rekening?.forEach((rek: any) => {
            const sisaFmt = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(rek.sisaSaldo));
            options.push({
              value: rek.id,
              label: `[${ta.tahun}] ${sk.judulSub} - ${rek.judulRekening} (Sisa: ${sisaFmt})`,
              content: (
                <div className="flex flex-col py-1 gap-1 border-b border-slate-50 last:border-0 w-full overflow-hidden">
                  <div className="flex items-center gap-2">
                    <span className="bg-indigo-100 text-indigo-700 px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0">
                      TA {ta.tahun}
                    </span>
                    <span className="text-xs font-medium text-slate-500 truncate" title={sk.judulSub}>
                      {sk.judulSub}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-slate-800 whitespace-normal leading-snug">
                    {rek.judulRekening}
                  </div>
                  <div className="text-xs font-bold text-emerald-600 mt-0.5">
                    Sisa Pagu: {sisaFmt}
                  </div>
                </div>
              ),
              sisaSaldo: rek.sisaSaldo,
              tahun: ta.tahun,
            });
          });
        });
      });
    });

    const currentYear = new Date().getFullYear().toString();
    options.sort((a, b) => {
      if (a.tahun === currentYear && b.tahun !== currentYear) return -1;
      if (b.tahun === currentYear && a.tahun !== currentYear) return 1;
      return b.tahun.localeCompare(a.tahun);
    });

    return options;
  }, [tahunAnggarans, selectedUserId, userRole]);

  const pegawaiOptions = useMemo(() => {
    return pegawais.filter(p => p.teamId === selectedTeamId).map(p => ({ value: p.id, label: p.nama }));
  }, [pegawais, selectedTeamId]);

  const vendorOptions = useMemo(() => {
    return vendors.filter(v => v.teamId === selectedTeamId).map(v => ({ value: v.id, label: v.namaVendor }));
  }, [vendors, selectedTeamId]);

  // -- COMPUTATIONS --
  const totalPengeluaran = jenisSpj === "PERJADIN" 
    ? BigInt(0) 
    : rincian.reduce((acc, curr) => acc + (BigInt(curr.total || 0)), BigInt(0));
    
  const selectedRekening = kodeRekeningOptions.find(o => o.value === kodeRekeningId);
  const isValidSaldo = selectedRekening ? BigInt(selectedRekening.sisaSaldo) >= totalPengeluaran : true;

  // -- HANDLERS --
  const addRincian = () => {
    setRincian([...rincian, { id: `temp-${Date.now()}`, uraian: "", hargaSatuan: "0", qty: "1", satuan: "Kali", total: "0" }]);
  };
  const updateRincian = (idx: number, field: string, val: string) => {
    const newR = [...rincian];
    newR[idx][field] = val;
    // Auto hitung total jika hargaSatuan atau qty berubah
    if (field === "hargaSatuan" || field === "qty") {
      const harga = BigInt(newR[idx].hargaSatuan || 0);
      const qty = BigInt(newR[idx].qty || 1);
      newR[idx].total = (harga * qty).toString();
    }
    setRincian(newR);
  };
  const removeRincian = (idx: number) => {
    setRincian(rincian.filter((_, i) => i !== idx));
  };

  const addRoster = () => {
    setRoster([...roster, { id: `temp-${Date.now()}`, pegawaiId: "", role: "PENGIKUT" }]);
  };
  const updateRoster = (idx: number, field: string, val: string) => {
    const newR = [...roster];
    newR[idx][field] = val;
    setRoster(newR);
  };
  const removeRoster = (idx: number) => {
    setRoster(roster.filter((_, i) => i !== idx));
  };

  const handleSubmit = async () => {
    setLoading(true);
    setErrorMsg("");

    // Siapkan data Roster (Snapshots)
    const processedRoster = roster.filter(r => r.pegawaiId).map(r => {
      const p = pegawais.find(peg => peg.id === r.pegawaiId);
      return {
        pegawaiId: p.id,
        role: r.role,
        nama: p.nama,
        nip: p.nip,
        jabatan: p.jabatan,
        golongan: p.golongan,
        pangkat: p.pangkat,
      };
    });

    try {
      const result = await createSpjTransaction({
        jenisSpj,
        tanggalSpj,
        tanggalPelaksanaan: tanggalPelaksanaan || undefined,
        kodeRekeningId,
        nomorBku,
        driveUrl,
        perihal,
        totalPengeluaran: totalPengeluaran.toString(),
        pengeluaranDetails: rincian,
        roster: processedRoster,
        spesifik: jenisSpj === "PERJADIN" ? perjadin : (jenisSpj === "MAKAN_MINUM" ? mamin : null),
        teamId: selectedTeamId,
        userId: selectedUserId,
      });

      // Tunda sedikit agar React bisa menyelesaikan state internal sebelum routing
      setTimeout(() => {
        router.push(`/dashboard/spj/${result.id}`);
      }, 300);
    } catch (err: any) {
      setErrorMsg(err.message || "Terjadi kesalahan saat memproses SPJ.");
      setLoading(false);
    }
  };

  const steps = useMemo(() => {
    const list: Array<{ id: string; label: string }> = [
      { id: "step-1", label: "Info Dasar" },
    ];
    if (jenisSpj !== "HONORARIUM") {
      list.push({ id: "step-2", label: "Detail SPJ" });
    }
    if (!["PERJADIN", "HONORARIUM"].includes(jenisSpj)) {
      list.push({ id: "step-3", label: "Rincian Biaya" });
    }
    if (!["MAKAN_MINUM", "HONORARIUM"].includes(jenisSpj)) {
      list.push({ id: "step-4", label: "Personil" });
    }
    return list;
  }, [jenisSpj]);

  const currentStepIdx = steps.findIndex((s) => s.id === activeTab);

  const selectClass =
    "flex h-9 w-full rounded-lg border border-input bg-card px-3 py-1.5 text-[13px] text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 focus-visible:border-ring transition-colors disabled:opacity-50";

  return (
    <SectionCard
      title="Form Wizard SPJ"
      description="Lengkapi tahapan berikut secara berurutan."
      noPadding
    >
      {/* Compact Step Indicator */}
      <div className="px-3.5 py-2.5 sm:px-4 border-b border-border/60 bg-muted/25 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1.5 min-w-max">
          {steps.map((step, idx) => {
            const isActive = step.id === activeTab;
            const isCompleted = idx < currentStepIdx;
            return (
              <div key={step.id} className="flex items-center gap-1.5">
                <div
                  className={cn(
                    "inline-flex items-center gap-1.5 px-1.5 py-0.5 text-xs transition-colors",
                    isActive
                      ? "text-primary font-bold"
                      : isCompleted
                        ? "text-foreground font-medium"
                        : "text-muted-foreground font-medium"
                  )}
                >
                  <span className="tabular-nums">{idx + 1}.</span>
                  <span>{step.label}</span>
                </div>
                {idx < steps.length - 1 && (
                  <ChevronRight className="size-3.5 text-muted-foreground/50 shrink-0" />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* STEP 1: INFO DASAR */}
      {activeTab === "step-1" && (
        <div className="p-3.5 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {userRole === "SUPER_ADMIN" && (
              <div className="space-y-1.5 md:col-span-2">
                <Label className="text-xs font-medium">
                  Pilih Tim Kerja (Khusus Super Admin) <span className="text-destructive">*</span>
                </Label>
                <select
                  className={selectClass}
                  value={selectedUserId || ""}
                  onChange={(e) => {
                    setSelectedUserId(e.target.value);
                    setKodeRekeningId("");
                  }}
                >
                  <option value="" disabled>Pilih Tim Kerja...</option>
                  {teams?.map((t: any) => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
                <p className="text-[11px] text-amber-600">
                  Pilih Tim Kerja terlebih dahulu sebelum memilih Sumber Dana.
                </p>
              </div>
            )}

            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Jenis SPJ</Label>
              <select
                className={selectClass}
                value={jenisSpj}
                onChange={(e) => setJenisSpj(e.target.value)}
              >
                <option value="PERJADIN">Perjalanan Dinas (Perjadin)</option>
                <option value="MAKAN_MINUM">Makan/Minum Rapat & ATK</option>
                <option value="HONORARIUM">Honorarium</option>
                <option value="OPERASIONAL">Operasional Kantor</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium">
                Sumber Dana (Kode Rekening) <span className="text-destructive">*</span>
              </Label>
              <Combobox
                options={kodeRekeningOptions}
                value={kodeRekeningId}
                onChange={setKodeRekeningId}
                placeholder="Pilih Kode Rekening..."
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium">
                Tanggal SPJ <span className="text-destructive">*</span>
              </Label>
              <Input
                type="date"
                className="h-9 text-[13px]"
                value={tanggalSpj}
                onChange={(e) => setTanggalSpj(e.target.value)}
              />
            </div>

            {["HONORARIUM", "MAKAN_MINUM", "OPERASIONAL"].includes(jenisSpj) && (
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">
                  Tanggal Pelaksanaan <span className="text-destructive">*</span>
                </Label>
                <Input
                  type="date"
                  className="h-9 text-[13px]"
                  value={tanggalPelaksanaan}
                  onChange={(e) => setTanggalPelaksanaan(e.target.value)}
                />
                <p className="text-[11px] text-muted-foreground">
                  Wajib diisi untuk SPJ jenis ini.
                </p>
              </div>
            )}

            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Nomor BKU (Opsional)</Label>
              <Input
                className="h-9 text-[13px]"
                placeholder="001/BKU/2026"
                value={nomorBku}
                onChange={(e) => setNomorBku(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label className="text-xs font-medium">URL Eksternal / Drive (Opsional)</Label>
                <a
                  href="https://drive.google.com/drive/u/3/folders/10N-NmZSzQ8QYYWqwlmgfoqb5EP471snp"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] text-primary hover:underline font-medium inline-flex items-center gap-1 shrink-0"
                >
                  <ExternalLink className="size-3" />
                  Buka Drive
                </a>
              </div>
              <Input
                className="h-9 text-[13px]"
                placeholder="Opsional (Scan & upload PDF tersedia setelah SPJ disimpan)"
                value={driveUrl}
                onChange={(e) => setDriveUrl(e.target.value)}
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <Label className="text-xs font-medium">
                Perihal Kegiatan <span className="text-destructive">*</span>
              </Label>
              <Input
                className="h-9 text-[13px]"
                placeholder="Contoh: Perjalanan Dinas dalam rangka Koordinasi Anggaran ke Provinsi..."
                value={perihal}
                onChange={(e) => setPerihal(e.target.value)}
                onBlur={() => setPerihalBlurSignal((n) => n + 1)}
              />
              <PerihalReviewHint
                value={perihal}
                jenisSpj={jenisSpj}
                blurSignal={perihalBlurSignal}
                onApplySuggestion={(s) => setPerihal(s)}
              />
              <p className="text-[11px] text-muted-foreground">
                Digunakan otomatis pada dokumen Surat Tugas, Telaahan, dan laporan.
              </p>
            </div>
          </div>

          {errorMsg && jenisSpj === "HONORARIUM" && (
            <div className="p-3 bg-destructive/10 text-destructive rounded-lg text-xs border border-destructive/20">
              {errorMsg}
            </div>
          )}

          <div className="flex justify-end pt-3 border-t border-border/60">
            {jenisSpj === "HONORARIUM" ? (
              <Button
                onClick={handleSubmit}
                disabled={
                  loading ||
                  !isValidSaldo ||
                  !kodeRekeningId ||
                  !tanggalSpj ||
                  !perihal ||
                  !tanggalPelaksanaan
                }
              >
                {loading ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="size-3.5" />
                )}
                Simpan SPJ
              </Button>
            ) : (
              <Button
                onClick={() => setActiveTab("step-2")}
                disabled={
                  !kodeRekeningId ||
                  !tanggalSpj ||
                  !perihal ||
                  (["MAKAN_MINUM", "OPERASIONAL"].includes(jenisSpj) && !tanggalPelaksanaan)
                }
              >
                Lanjut
                <ArrowRight className="size-3.5" />
              </Button>
            )}
          </div>
        </div>
      )}

      {/* STEP 2: DETAIL SPESIFIK */}
      {activeTab === "step-2" && (
        <div className="p-3.5 sm:p-5 space-y-4">
          {jenisSpj === "PERJADIN" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Tempat Berangkat</Label>
                <Input
                  className="h-9 text-[13px]"
                  value={perjadin.tempatBerangkat}
                  onChange={(e) =>
                    setPerjadin({ ...perjadin, tempatBerangkat: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Tempat Tujuan</Label>
                <Input
                  className="h-9 text-[13px]"
                  value={perjadin.tempatTujuan}
                  onChange={(e) =>
                    setPerjadin({ ...perjadin, tempatTujuan: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Tanggal Berangkat</Label>
                <Input
                  type="date"
                  className="h-9 text-[13px]"
                  value={perjadin.tglBerangkat}
                  onChange={(e) => {
                    const newBerangkat = e.target.value;
                    setPerjadin((prev) => {
                      const updated = { ...prev, tglBerangkat: newBerangkat };
                      if (
                        updated.tglKembali &&
                        newBerangkat &&
                        updated.tglKembali < newBerangkat
                      ) {
                        updated.tglKembali = newBerangkat;
                      }
                      return updated;
                    });
                  }}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Tanggal Kembali</Label>
                <Input
                  type="date"
                  className="h-9 text-[13px]"
                  value={perjadin.tglKembali}
                  min={perjadin.tglBerangkat || undefined}
                  onChange={(e) =>
                    setPerjadin({ ...perjadin, tglKembali: e.target.value })
                  }
                />
                {perjadin.tglBerangkat &&
                  perjadin.tglKembali &&
                  perjadin.tglKembali < perjadin.tglBerangkat && (
                    <p className="text-[11px] text-destructive font-medium">
                      Tanggal kembali tidak boleh sebelum tanggal berangkat.
                    </p>
                  )}
              </div>
              <div className="space-y-1.5 md:col-span-2">
                <Label className="text-xs font-medium">Alat Angkut</Label>
                <Input
                  className="h-9 text-[13px]"
                  value={perjadin.alatAngkut}
                  onChange={(e) =>
                    setPerjadin({ ...perjadin, alatAngkut: e.target.value })
                  }
                />
              </div>
            </div>
          )}

          {jenisSpj === "MAKAN_MINUM" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start bg-muted/30 border border-border/60 p-4 rounded-xl">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Pilih Vendor / Katering</Label>
                <Combobox
                  options={vendorOptions}
                  value={mamin.vendorId}
                  onChange={(v) => setMamin({ ...mamin, vendorId: v })}
                  placeholder="Cari Vendor..."
                />
                <p className="text-[11px] text-muted-foreground">
                  Pilih penyedia makan/minum dari master data.
                </p>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Jumlah Peserta</Label>
                <Input
                  type="number"
                  min="1"
                  className="h-9 text-[13px] bg-card"
                  value={mamin.jumlahPeserta}
                  onChange={(e) =>
                    setMamin({ ...mamin, jumlahPeserta: e.target.value })
                  }
                  placeholder="Contoh: 50"
                />
                <p className="text-[11px] text-muted-foreground">
                  Estimasi kuantitas porsi konsumsi.
                </p>
              </div>
            </div>
          )}

          {jenisSpj === "OPERASIONAL" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start bg-muted/30 border border-border/60 p-4 rounded-xl">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">
                  Tanggal Pelaksanaan <span className="text-destructive">*</span>
                </Label>
                <Input
                  type="date"
                  className="h-9 text-[13px] bg-card"
                  value={tanggalPelaksanaan}
                  onChange={(e) => setTanggalPelaksanaan(e.target.value)}
                />
                <p className="text-[11px] text-muted-foreground">
                  Tanggal spesifik pelaksanaan kegiatan.
                </p>
              </div>
            </div>
          )}

          <div className="flex justify-between pt-3 border-t border-border/60">
            <Button variant="outline" onClick={() => setActiveTab("step-1")}>
              <ArrowLeft className="size-3.5" />
              Kembali
            </Button>
            <Button
              onClick={() =>
                setActiveTab(jenisSpj === "PERJADIN" ? "step-4" : "step-3")
              }
              disabled={
                (jenisSpj === "PERJADIN" &&
                  (!perjadin.tempatBerangkat ||
                    !perjadin.tempatTujuan ||
                    !perjadin.tglBerangkat ||
                    !perjadin.tglKembali ||
                    perjadin.tglKembali < perjadin.tglBerangkat)) ||
                (jenisSpj === "MAKAN_MINUM" &&
                  (!mamin.vendorId || !mamin.jumlahPeserta)) ||
                (jenisSpj === "OPERASIONAL" && !tanggalPelaksanaan)
              }
            >
              Lanjut
              <ArrowRight className="size-3.5" />
            </Button>
          </div>
        </div>
      )}

      {/* STEP 3: RINCIAN PENGELUARAN */}
      {activeTab === "step-3" && (
        <div className="p-3.5 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-foreground">Rincian Pengeluaran</h3>
              <p className="text-xs text-muted-foreground">Masukkan detail kuitansi belanja.</p>
            </div>
            <Button size="sm" onClick={addRincian} variant="secondary">
              <Plus className="size-3.5" />
              Tambah
            </Button>
          </div>

          {/* Desktop: Fixed Anti-Melar Table */}
          <div className="hidden md:block border border-border/60 rounded-lg overflow-hidden">
            <Table className="table-fixed w-full">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Uraian</TableHead>
                  <TableHead className="w-36">Harga Satuan</TableHead>
                  <TableHead className="w-20">Qty</TableHead>
                  <TableHead className="w-24">Satuan</TableHead>
                  <TableHead className="w-36">Total</TableHead>
                  <TableHead className="w-11 text-center"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rincian.map((item, idx) => (
                  <TableRow key={item.id}>
                    <TableCell className="p-2">
                      <Input
                        className="h-8 text-xs"
                        value={item.uraian}
                        onChange={(e) => updateRincian(idx, "uraian", e.target.value)}
                        placeholder="Tiket pesawat / Nasi Kotak..."
                      />
                    </TableCell>
                    <TableCell className="p-2">
                      <CurrencyInput
                        value={item.hargaSatuan}
                        onChange={(v) => updateRincian(idx, "hargaSatuan", v)}
                      />
                    </TableCell>
                    <TableCell className="p-2">
                      <Input
                        type="number"
                        min="1"
                        className="h-8 text-xs tabular-nums"
                        value={item.qty}
                        onChange={(e) => updateRincian(idx, "qty", e.target.value)}
                      />
                    </TableCell>
                    <TableCell className="p-2">
                      <Input
                        className="h-8 text-xs"
                        value={item.satuan}
                        onChange={(e) => updateRincian(idx, "satuan", e.target.value)}
                        placeholder="Dus, Kali"
                      />
                    </TableCell>
                    <TableCell className="p-2">
                      <CurrencyInput
                        value={item.total}
                        onChange={(v) => updateRincian(idx, "total", v)}
                        disabled
                        className="bg-muted/50 text-muted-foreground font-semibold tabular-nums"
                      />
                    </TableCell>
                    <TableCell className="p-2 text-center">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => removeRincian(idx)}
                        aria-label="Hapus item"
                        className="text-destructive hover:text-destructive hover:bg-destructive/10"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Mobile: Compact Item Cards */}
          <div className="md:hidden space-y-2.5">
            {rincian.map((item, idx) => (
              <div
                key={item.id}
                className="p-3 rounded-lg bg-muted/30 border border-border/60 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-muted-foreground tabular-nums">
                    Item #{idx + 1}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    onClick={() => removeRincian(idx)}
                    aria-label="Hapus item"
                    className="text-destructive hover:bg-destructive/10"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
                <Input
                  className="h-8 text-xs bg-card"
                  value={item.uraian}
                  onChange={(e) => updateRincian(idx, "uraian", e.target.value)}
                  placeholder="Uraian belanja..."
                />
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label className="text-[11px] text-muted-foreground">Harga Satuan</Label>
                    <CurrencyInput
                      value={item.hargaSatuan}
                      onChange={(v) => updateRincian(idx, "hargaSatuan", v)}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <div className="space-y-1">
                      <Label className="text-[11px] text-muted-foreground">Qty</Label>
                      <Input
                        type="number"
                        min="1"
                        className="h-9 text-xs bg-card tabular-nums"
                        value={item.qty}
                        onChange={(e) => updateRincian(idx, "qty", e.target.value)}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px] text-muted-foreground">Satuan</Label>
                      <Input
                        className="h-9 text-xs bg-card"
                        value={item.satuan}
                        onChange={(e) => updateRincian(idx, "satuan", e.target.value)}
                      />
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-1 border-t border-border/50 text-xs">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span className="font-bold text-foreground tabular-nums">
                    Rp {new Intl.NumberFormat("id-ID").format(Number(item.total || 0))}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-col items-end gap-1 pt-3 border-t border-border/60">
            <span className="text-xs text-muted-foreground font-medium">Grand Total</span>
            <span
              className={cn(
                "text-xl font-bold tabular-nums",
                !isValidSaldo ? "text-destructive" : "text-foreground"
              )}
            >
              Rp {new Intl.NumberFormat("id-ID").format(Number(totalPengeluaran))}
            </span>
            {!isValidSaldo && (
              <span className="text-[11px] text-destructive font-medium bg-destructive/10 px-2 py-0.5 rounded">
                Total pengeluaran melebihi sisa saldo pagu anggaran!
              </span>
            )}
          </div>

          {errorMsg && jenisSpj === "MAKAN_MINUM" && (
            <div className="p-3 bg-destructive/10 text-destructive rounded-lg text-xs border border-destructive/20">
              {errorMsg}
            </div>
          )}

          <div className="flex justify-between pt-3 border-t border-border/60">
            <Button variant="outline" onClick={() => setActiveTab("step-2")}>
              <ArrowLeft className="size-3.5" />
              Kembali
            </Button>
            {jenisSpj === "MAKAN_MINUM" ? (
              <Button
                onClick={handleSubmit}
                disabled={loading || !isValidSaldo || !kodeRekeningId || !tanggalSpj}
              >
                {loading ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="size-3.5" />
                )}
                Simpan SPJ
              </Button>
            ) : (
              <Button onClick={() => setActiveTab("step-4")}>
                Lanjut
                <ArrowRight className="size-3.5" />
              </Button>
            )}
          </div>
        </div>
      )}

      {/* STEP 4: ROSTER & FINAL */}
      {activeTab === "step-4" && (
        <div className="p-3.5 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                Personil Terlibat (Opsional)
              </h3>
              <p className="text-xs text-muted-foreground">
                Pilih pegawai yang melakukan perjalanan atau menerima honor.
              </p>
            </div>
            <Button size="sm" onClick={addRoster} variant="secondary">
              <Plus className="size-3.5" />
              Tambah
            </Button>
          </div>

          <div className="space-y-2.5">
            {roster.map((item, idx) => (
              <div
                key={item.id}
                className="flex flex-col sm:flex-row gap-3 sm:items-end bg-muted/30 p-3 rounded-lg border border-border/60"
              >
                <div className="flex-1 space-y-1.5">
                  <Label className="text-xs font-medium">Nama Pegawai</Label>
                  <Combobox
                    options={pegawaiOptions}
                    value={item.pegawaiId}
                    onChange={(v) => updateRoster(idx, "pegawaiId", v)}
                    className="bg-card"
                  />
                </div>
                <div className="flex items-end gap-2">
                  <div className="flex-1 sm:w-44 space-y-1.5">
                    <Label className="text-xs font-medium">Peran</Label>
                    <select
                      className={selectClass}
                      value={item.role}
                      onChange={(e) => updateRoster(idx, "role", e.target.value)}
                    >
                      <option value="PENGIKUT">Pengikut</option>
                      <option value="KEPALA_JALAN">Kepala Jalan</option>
                    </select>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => removeRoster(idx)}
                    aria-label="Hapus personil"
                    className="text-destructive hover:text-destructive hover:bg-destructive/10 shrink-0"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>
            ))}
            {roster.length === 0 && (
              <EmptyState
                icon={<Users />}
                title="Belum ada personil"
                description="Tambahkan pegawai yang terlibat jika diperlukan."
                className="py-6 border border-dashed border-border/70 rounded-lg bg-muted/20"
              />
            )}
          </div>

          {errorMsg && (
            <div className="p-3 bg-destructive/10 text-destructive rounded-lg text-xs border border-destructive/20">
              {errorMsg}
            </div>
          )}

          <div className="flex justify-between pt-3 border-t border-border/60">
            <Button
              variant="outline"
              onClick={() =>
                setActiveTab(
                  jenisSpj === "PERJADIN" || jenisSpj === "HONORARIUM"
                    ? "step-2"
                    : "step-3"
                )
              }
              disabled={loading}
            >
              <ArrowLeft className="size-3.5" />
              Kembali
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={loading || !isValidSaldo || !kodeRekeningId || !tanggalSpj}
            >
              {loading ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="size-3.5" />
              )}
              Simpan SPJ
            </Button>
          </div>
        </div>
      )}
    </SectionCard>
  );
}
