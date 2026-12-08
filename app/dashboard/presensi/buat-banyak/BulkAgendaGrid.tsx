"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Plus,
  Trash2,
  Copy,
  Save,
  Loader2,
  Sparkles,
  ImageUp,
  X,
  ClipboardPaste,
} from "lucide-react";
import { SectionCard, CompactSelect, DropdownButton, BaseModal } from "@/components/shared";
import { bulkCreateAgendaAbsensi } from "@/app/actions/absensi";
import { extractAgendasFromImage } from "@/app/actions/ai-agenda-extract";

type BulkAgendaRow = {
  id: string;
  selected: boolean;
  namaKegiatan: string;
  tanggal: string;
  waktu: string;
  tempat: string;
  kategori: string;
  pejabatHadir: string;
  allowNonPeserta: boolean;
  requirePhoto: boolean;
  requireLocation: boolean;
};

const KATEGORI_OPTIONS = [
  { value: "Rapat", label: "Rapat" },
  { value: "Apel", label: "Apel" },
  { value: "Upacara", label: "Upacara" },
  { value: "Bimtek", label: "Bimtek" },
  { value: "Sosialisasi", label: "Sosialisasi" },
  { value: "Lainnya", label: "Lainnya" },
];

function createEmptyRow(defaultDate: string): BulkAgendaRow {
  return {
    id: `row-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    selected: true,
    namaKegiatan: "",
    tanggal: defaultDate,
    waktu: "09:00",
    tempat: "",
    kategori: "Rapat",
    pejabatHadir: "",
    allowNonPeserta: false,
    requirePhoto: false,
    requireLocation: false,
  };
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const base64 = result.includes(",") ? result.split(",")[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
    reader.readAsDataURL(file);
  });
}

function isPimpinanBadge(pejabat: string): boolean {
  const norm = pejabat.toUpperCase();
  return (
    /\bBUPATI\b/.test(norm) ||
    /\bWAKIL\s+BUPATI\b/.test(norm) ||
    /\bWABUP\b/.test(norm) ||
    /\bSEKDA\b/.test(norm) ||
    /\bSEKRETARIS\s+DAERAH\b/.test(norm)
  );
}

export default function BulkAgendaGrid() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const today = new Date().toISOString().split("T")[0];

  const [rows, setRows] = useState<BulkAgendaRow[]>(() => [
    createEmptyRow(today),
    createEmptyRow(today),
    createEmptyRow(today),
  ]);
  const [saving, setSaving] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [extractProgress, setExtractProgress] = useState<string>("");
  const abortExtractRef = useRef(false);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [queuedImages, setQueuedImages] = useState<{ id: string; file: File; previewUrl: string }[]>([]);

  const addImageFiles = (files: File[]) => {
    const validImages = files.filter((f) => f.type.startsWith("image/"));
    if (validImages.length === 0) return;
    const mapped = validImages.map((file) => ({
      id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      file,
      previewUrl: URL.createObjectURL(file),
    }));
    setQueuedImages((prev) => [...prev, ...mapped]);
  };

  const removeQueuedImage = (id: string) => {
    setQueuedImages((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((i) => i.id !== id);
    });
  };

  const clearQueuedImages = () => {
    queuedImages.forEach((i) => URL.revokeObjectURL(i.previewUrl));
    setQueuedImages([]);
  };

  // Dengarkan Ctrl+V / paste gambar dari clipboard saat modal terbuka
  useEffect(() => {
    if (!aiModalOpen) return;
    const onWindowPaste = (e: ClipboardEvent) => {
      const items = Array.from(e.clipboardData?.items || []);
      const imageFiles = items
        .filter((item) => item.type.startsWith("image/"))
        .map((item) => item.getAsFile())
        .filter((f): f is File => Boolean(f));

      if (imageFiles.length > 0) {
        e.preventDefault();
        addImageFiles(imageFiles);
        toast.success(`${imageFiles.length} gambar ditempel dari clipboard.`);
      }
    };
    window.addEventListener("paste", onWindowPaste);
    return () => window.removeEventListener("paste", onWindowPaste);
  }, [aiModalOpen]);

  const updateRow = <K extends keyof BulkAgendaRow>(
    id: string,
    field: K,
    value: BulkAgendaRow[K]
  ) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, [field]: value } : r)));
  };

  const addRows = (count: number) => {
    const lastDate = rows[rows.length - 1]?.tanggal || today;
    setRows((prev) => [
      ...prev,
      ...Array.from({ length: count }, () => createEmptyRow(lastDate)),
    ]);
  };

  const duplicateRow = (row: BulkAgendaRow) => {
    const idx = rows.findIndex((r) => r.id === row.id);
    const copy: BulkAgendaRow = {
      ...row,
      id: `row-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    };
    const next = [...rows];
    next.splice(idx + 1, 0, copy);
    setRows(next);
  };

  const removeRow = (id: string) => {
    if (rows.length <= 1) {
      setRows([createEmptyRow(today)]);
      return;
    }
    setRows((prev) => prev.filter((r) => r.id !== id));
  };

  const allSelected = rows.length > 0 && rows.every((r) => r.selected);

  const handleToggleAll = (checked: boolean) => {
    setRows((prev) => prev.map((r) => ({ ...r, selected: checked })));
  };

  const handlePasteFromClipboardButton = async () => {
    try {
      if (!navigator.clipboard || !navigator.clipboard.read) {
        toast.error("Browser tidak mendukung baca gambar clipboard. Gunakan Pilih Gambar.");
        return;
      }
      const clipboardItems = await navigator.clipboard.read();
      const files: File[] = [];
      for (const item of clipboardItems) {
        const imageType = item.types.find((t) => t.startsWith("image/"));
        if (imageType) {
          const blob = await item.getType(imageType);
          const ext = imageType.split("/")[1] || "png";
          files.push(new File([blob], `clipboard-${Date.now()}.${ext}`, { type: imageType }));
        }
      }
      if (files.length === 0) {
        toast.error("Tidak ada gambar di clipboard.");
        return;
      }
      addImageFiles(files);
      toast.success(`${files.length} gambar ditempel dari clipboard.`);
    } catch {
      toast.error("Izin clipboard ditolak atau tidak ada gambar. Silakan pilih file gambar.");
    }
  };

  const handleImageInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) addImageFiles(files);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleAbortExtract = () => {
    abortExtractRef.current = true;
    setExtracting(false);
    setExtractProgress("");
    toast.info("Ekstraksi dibatalkan.");
  };

  // Proses ekstraksi AI untuk semua gambar di antrean modal
  const handleRunAiExtract = async () => {
    if (queuedImages.length === 0) return;

    abortExtractRef.current = false;
    setExtracting(true);
    try {
      const allExtracted: BulkAgendaRow[] = [];
      const failedIds: string[] = [];
      const failedMessages: string[] = [];

      for (let i = 0; i < queuedImages.length; i++) {
        if (abortExtractRef.current) return;
        const { id: imageId, file } = queuedImages[i];
        if (i > 0) await new Promise((resolve) => setTimeout(resolve, 1500));
        if (abortExtractRef.current) return;
        setExtractProgress(
          queuedImages.length > 1
            ? `Mengekstrak ${i + 1}/${queuedImages.length}...`
            : "Mengekstrak..."
        );
        const base64 = await fileToBase64(file);
        if (abortExtractRef.current) return;
        let extracted: Awaited<ReturnType<typeof extractAgendasFromImage>> = [];
        try {
          extracted = await extractAgendasFromImage(
            base64,
            file.type || "image/jpeg",
            new Date().getFullYear()
          );
        } catch (err: unknown) {
          if (abortExtractRef.current) return;
          failedIds.push(imageId);
          failedMessages.push(err instanceof Error ? err.message : "Gagal mengekstrak gambar.");
          continue;
        }
        if (abortExtractRef.current) return;

        extracted.forEach((item) => {
          allExtracted.push({
            id: `ai-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            selected: item.selected,
            namaKegiatan: item.namaKegiatan,
            tanggal: item.tanggal,
            waktu: item.waktu,
            tempat: item.tempat,
            kategori: item.kategori,
            pejabatHadir: item.pejabatHadir,
            allowNonPeserta: false,
            requirePhoto: false,
            requireLocation: false,
          });
        });
      }

      if (allExtracted.length === 0) {
        toast.error(failedMessages[0] || "Tidak ada kegiatan yang berhasil diekstrak dari gambar.");
        return;
      }

      setRows((prev) => {
        const existingFilled = prev.filter((r) => r.namaKegiatan.trim() || r.tempat.trim());
        return existingFilled.length > 0 ? [...existingFilled, ...allExtracted] : allExtracted;
      });

      const autoCheckedCount = allExtracted.filter((r) => r.selected).length;
      toast.success(
        `${allExtracted.length} kegiatan diekstrak (${autoCheckedCount} dihadiri Bupati/Wabup/Sekda otomatis dicentang).`,
        { duration: 5000 }
      );
      if (failedIds.length > 0) {
        // Pertahankan hanya gambar yang gagal agar bisa diulang tanpa upload ulang
        setQueuedImages((prev) => {
          prev.filter((i) => !failedIds.includes(i.id)).forEach((i) => URL.revokeObjectURL(i.previewUrl));
          return prev.filter((i) => failedIds.includes(i.id));
        });
        toast.warning(
          `${failedIds.length} gambar gagal diproses (${failedMessages[0]}). Klik Ekstrak lagi untuk mengulang.`,
          { duration: 7000 }
        );
      } else {
        clearQueuedImages();
        setAiModalOpen(false);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Gagal mengekstrak gambar.";
      toast.error(msg);
    } finally {
      setExtracting(false);
      setExtractProgress("");
    }
  };

  // Support paste langsung dari Excel / Google Sheets
  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>, rowIndex: number) => {
    const text = e.clipboardData.getData("text");
    if (!text.includes("\n") && !text.includes("\t")) return;

    e.preventDefault();
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;

    const parsed: BulkAgendaRow[] = lines.map((line) => {
      const cols = line.split("\t").map((c) => c.trim());
      const rawDate = cols[1] && /^\d{4}-\d{2}-\d{2}$/.test(cols[1]) ? cols[1] : today;
      return {
        id: `row-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        selected: true,
        namaKegiatan: cols[0] || "",
        tanggal: rawDate,
        waktu: cols[2] || "09:00",
        tempat: cols[3] || "",
        kategori: KATEGORI_OPTIONS.some((o) => o.value === cols[4]) ? cols[4] : "Rapat",
        pejabatHadir: cols[5] || "",
        allowNonPeserta: false,
        requirePhoto: false,
        requireLocation: false,
      };
    });

    setRows((prev) => {
      const before = prev.slice(0, rowIndex);
      const after = prev.slice(rowIndex + 1);
      return [...before, ...parsed, ...after];
    });
    toast.success(`${parsed.length} baris ditempel dari clipboard.`);
  };

  const selectedFilledRows = rows.filter(
    (r) => r.selected && (r.namaKegiatan.trim() || r.tempat.trim())
  );
  const selectedValidRows = selectedFilledRows.filter(
    (r) => r.namaKegiatan.trim() && r.tanggal.trim() && r.tempat.trim()
  );

  const handleSaveAll = async () => {
    if (selectedValidRows.length === 0) {
      toast.error("Centang minimal 1 baris lengkap (Nama Kegiatan, Tanggal, dan Tempat).");
      return;
    }

    if (selectedValidRows.length < selectedFilledRows.length) {
      toast.error("Beberapa baris yang dicentang belum lengkap (Nama Kegiatan & Tempat wajib diisi).");
      return;
    }

    setSaving(true);
    try {
      const res = await bulkCreateAgendaAbsensi(selectedValidRows);
      toast.success(`${res.count} agenda presensi berhasil dibuat.`);
      router.push("/dashboard/presensi");
      router.refresh();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Gagal menyimpan agenda.";
      toast.error(msg);
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 pb-24 lg:pb-0">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handleImageInputChange}
        className="hidden"
      />

      <div className="flex items-center justify-end gap-2 flex-wrap">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setAiModalOpen(true)}
          disabled={extracting || saving}
          className="shadow-none bg-white"
        >
          <Sparkles className="w-3.5 h-3.5" />
          Ekstrak AI
        </Button>

        <DropdownButton
          label="Tambah"
          icon={<Plus className="w-3.5 h-3.5" />}
          variant="outline"
          size="sm"
          disabled={saving || extracting}
          className="bg-white"
          items={[
            {
              label: "1 Baris",
              icon: <Plus className="w-3.5 h-3.5" />,
              onClick: () => addRows(1),
            },
            {
              label: "5 Baris",
              icon: <Plus className="w-3.5 h-3.5" />,
              onClick: () => addRows(5),
            },
          ]}
        />

        <Button
          type="button"
          size="sm"
          onClick={handleSaveAll}
          disabled={saving || extracting || selectedValidRows.length === 0}
          className="shadow-none"
        >
          {saving ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Save className="w-3.5 h-3.5" />
          )}
          Generate ({selectedValidRows.length})
        </Button>
      </div>

      <SectionCard noPadding>
        <div className="overflow-x-auto relative">
          {extracting && (
            <div className="absolute inset-0 z-20 bg-white/70 backdrop-blur-[1px] flex flex-col items-center justify-center gap-2 p-6">
              <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center">
                <ImageUp className="w-5 h-5 text-primary animate-pulse" />
              </div>
              <p className="text-xs font-semibold text-slate-800">
                {extractProgress || "Membaca tabel jadwal dengan AI..."}
              </p>
            </div>
          )}

          <Table className="w-full">
            <TableHeader className="bg-slate-50/80 text-xs">
              <TableRow>
                <TableHead className="w-10 text-center">
                  <div className="flex justify-center">
                    <Checkbox
                      checked={allSelected}
                      onCheckedChange={(v) => handleToggleAll(Boolean(v))}
                      aria-label="Pilih semua baris"
                    />
                  </div>
                </TableHead>
                <TableHead className="w-10 text-center">No</TableHead>
                <TableHead className="min-w-[240px]">Nama Kegiatan *</TableHead>
                <TableHead className="w-36">Tanggal *</TableHead>
                <TableHead className="w-24">Waktu</TableHead>
                <TableHead className="min-w-[170px]">Tempat / Lokasi *</TableHead>
                <TableHead className="min-w-[130px]">Pejabat Hadir</TableHead>
                <TableHead className="w-32">Kategori</TableHead>
                <TableHead className="w-16 text-center" title="Izinkan peserta non-undangan">
                  Terbuka
                </TableHead>
                <TableHead className="w-14 text-center" title="Wajib foto selfie">
                  Selfie
                </TableHead>
                <TableHead className="w-14 text-center" title="Wajib GPS">
                  GPS
                </TableHead>
                <TableHead className="w-16 text-center">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row, idx) => {
                const pimpinan = isPimpinanBadge(row.pejabatHadir);
                return (
                  <TableRow
                    key={row.id}
                    className={
                      row.selected
                        ? "hover:bg-slate-50/60"
                        : "opacity-55 bg-slate-50/40 hover:opacity-90 transition-opacity"
                    }
                  >
                    <TableCell className="p-1.5 text-center">
                      <div className="flex justify-center">
                        <Checkbox
                          checked={row.selected}
                          onCheckedChange={(v) => updateRow(row.id, "selected", Boolean(v))}
                          aria-label={`Generate baris ${idx + 1}`}
                        />
                      </div>
                    </TableCell>
                    <TableCell className="text-center text-xs text-slate-500 tabular-nums p-1.5">
                      {idx + 1}
                    </TableCell>
                    <TableCell className="p-1.5">
                      <Input
                        value={row.namaKegiatan}
                        onChange={(e) => updateRow(row.id, "namaKegiatan", e.target.value)}
                        onPaste={(e) => handlePaste(e, idx)}
                        placeholder="Nama rapat / kegiatan..."
                        className="h-8 text-xs border-transparent hover:border-slate-300 focus:border-primary bg-transparent"
                      />
                    </TableCell>
                    <TableCell className="p-1.5">
                      <Input
                        type="date"
                        value={row.tanggal}
                        onChange={(e) => updateRow(row.id, "tanggal", e.target.value)}
                        className="h-8 text-xs border-transparent hover:border-slate-300 focus:border-primary bg-transparent tabular-nums"
                      />
                    </TableCell>
                    <TableCell className="p-1.5">
                      <Input
                        value={row.waktu}
                        onChange={(e) => updateRow(row.id, "waktu", e.target.value)}
                        placeholder="09:00"
                        className="h-8 text-xs border-transparent hover:border-slate-300 focus:border-primary bg-transparent tabular-nums"
                      />
                    </TableCell>
                    <TableCell className="p-1.5">
                      <Input
                        value={row.tempat}
                        onChange={(e) => updateRow(row.id, "tempat", e.target.value)}
                        placeholder="Ruang rapat / lokasi..."
                        className="h-8 text-xs border-transparent hover:border-slate-300 focus:border-primary bg-transparent"
                      />
                    </TableCell>
                    <TableCell className="p-1.5">
                      {row.pejabatHadir ? (
                        <Badge
                          variant="outline"
                          className={
                            pimpinan
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200/80 text-[10px] font-semibold max-w-[140px] truncate"
                              : "bg-slate-100 text-slate-600 border-slate-200/80 text-[10px] font-medium max-w-[140px] truncate"
                          }
                          title={row.pejabatHadir}
                        >
                          {row.pejabatHadir}
                        </Badge>
                      ) : (
                        <Input
                          value={row.pejabatHadir}
                          onChange={(e) => updateRow(row.id, "pejabatHadir", e.target.value)}
                          placeholder="-"
                          className="h-8 text-xs border-transparent hover:border-slate-300 focus:border-primary bg-transparent"
                        />
                      )}
                    </TableCell>
                    <TableCell className="p-1.5">
                      <CompactSelect
                        value={row.kategori}
                        onChange={(e) => updateRow(row.id, "kategori", e.target.value)}
                        options={KATEGORI_OPTIONS}
                        className="h-8 text-xs w-full border-transparent hover:border-slate-300 bg-transparent"
                        aria-label="Kategori"
                      />
                    </TableCell>
                    <TableCell className="p-1.5 text-center">
                      <div className="flex justify-center">
                        <Checkbox
                          checked={row.allowNonPeserta}
                          onCheckedChange={(v) => updateRow(row.id, "allowNonPeserta", Boolean(v))}
                          aria-label="Izinkan non-undangan"
                        />
                      </div>
                    </TableCell>
                    <TableCell className="p-1.5 text-center">
                      <div className="flex justify-center">
                        <Checkbox
                          checked={row.requirePhoto}
                          onCheckedChange={(v) => updateRow(row.id, "requirePhoto", Boolean(v))}
                          aria-label="Wajib selfie"
                        />
                      </div>
                    </TableCell>
                    <TableCell className="p-1.5 text-center">
                      <div className="flex justify-center">
                        <Checkbox
                          checked={row.requireLocation}
                          onCheckedChange={(v) => updateRow(row.id, "requireLocation", Boolean(v))}
                          aria-label="Wajib GPS"
                        />
                      </div>
                    </TableCell>
                    <TableCell className="p-1.5 text-center">
                      <div className="flex items-center justify-center gap-0.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          onClick={() => duplicateRow(row)}
                          title="Duplikat baris"
                          className="text-slate-500 hover:text-slate-900"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          onClick={() => removeRow(row.id)}
                          title="Hapus baris"
                          className="text-slate-400 hover:text-destructive"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </SectionCard>

      {/* Modal Upload / Paste Screenshot AI */}
      <BaseModal
        open={aiModalOpen}
        onOpenChange={(open) => {
          if (!open && extracting) {
            handleAbortExtract();
          }
          setAiModalOpen(open);
        }}
        title="Ekstrak Jadwal dari Gambar"
        description="Tempel (Ctrl+V) screenshot dari clipboard atau pilih file gambar tabel jadwal."
        size="md"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                if (extracting) {
                  handleAbortExtract();
                } else {
                  setAiModalOpen(false);
                }
              }}
              className="shadow-none"
            >
              {extracting ? "Batalkan" : "Batal"}
            </Button>
            <Button
              type="button"
              onClick={handleRunAiExtract}
              disabled={extracting || queuedImages.length === 0}
              className="shadow-none"
            >
              {extracting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              {extracting ? "Ekstrak..." : `Ekstrak (${queuedImages.length})`}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div
            onClick={() => !extracting && fileInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (extracting) return;
              const dropped = Array.from(e.dataTransfer.files || []);
              if (dropped.length > 0) addImageFiles(dropped);
            }}
            className="border-2 border-dashed border-slate-200 hover:border-primary/50 rounded-xl p-6 text-center cursor-pointer transition-colors bg-slate-50/60"
          >
            <div className="w-10 h-10 rounded-full bg-white shadow-2xs flex items-center justify-center mx-auto mb-2 text-slate-500">
              <ImageUp className="w-5 h-5" />
            </div>
            <p className="text-xs font-semibold text-slate-800">
              Tekan <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-mono text-[11px]">Ctrl + V</kbd> untuk tempel gambar
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              atau klik / seret 1 atau beberapa file screenshot ke sini
            </p>
            <div className="flex items-center justify-center gap-2 mt-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  handlePasteFromClipboardButton();
                }}
                disabled={extracting}
                className="shadow-none bg-white text-xs"
              >
                <ClipboardPaste className="w-3.5 h-3.5" />
                Tempel Clipboard
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  fileInputRef.current?.click();
                }}
                disabled={extracting}
                className="shadow-none bg-white text-xs"
              >
                <ImageUp className="w-3.5 h-3.5" />
                Pilih Gambar
              </Button>
            </div>
          </div>

          {queuedImages.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {queuedImages.map((img, i) => (
                <div
                  key={img.id}
                  className="relative group rounded-lg overflow-hidden border border-slate-200 bg-slate-100 aspect-video"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.previewUrl}
                    alt={`Screenshot ${i + 1}`}
                    className="w-full h-full object-cover"
                  />
                  {!extracting && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeQueuedImage(img.id);
                      }}
                      className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-slate-900/75 text-white flex items-center justify-center hover:bg-rose-600 transition-colors"
                      aria-label="Hapus gambar"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </BaseModal>
    </div>
  );
}
