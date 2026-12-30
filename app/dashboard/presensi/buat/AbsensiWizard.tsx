"use client";

import React, { useState, useMemo, useEffect } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { createAgendaAbsensi } from "@/app/actions/absensi";
import { calculatePresensiWindow, formatWita } from "@/lib/date-utils";
import {
  CalendarPlus,
  Clock,
  MapPin,
  Camera,
  Users,
  Search,
  Check,
  CheckCheck,
  UserCheck,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  Loader2,
  Calendar,
  ShieldCheck,
  LogOut,
  Building2,
  CheckCircle2,
  ChevronRight,
} from "lucide-react";

type PegawaiMaster = {
  id: string;
  nip: string | null;
  nama: string;
  jabatan: string;
  instansi: string;
  eselon: string | null;
  wajibAbsenOpd: boolean;
};

export default function AbsensiWizard({
  allPegawai = [],
}: {
  allPegawai: PegawaiMaster[];
}) {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1);
  const [loading, setLoading] = useState(false);

  const todayStr = formatWita(new Date(), "yyyy-MM-dd");

  const [form, setForm] = useState({
    namaKegiatan: "",
    tanggal: todayStr,
    hari: "Senin",
    jamMulai: "09:00",
    jamSelesai: "",
    waktu: "09:00 WITA",
    tempat: "",
    deskripsi: "",
    jamBuka: "09:00",
    jamTutup: "12:00",
    enableCheckOut: false,
    requireLocation: true,
    requirePhoto: true,
    allowNonPeserta: true,
    isRecurring: false,
    recurringDays: ["SENIN"],
    recurringWeeks: [] as number[],
    recurringJamBuka: "07:00",
    recurringJamTutup: "08:15",
    kategori: "RAPAT",
  });

  // State Mode Undangan (Default: RULE / otomatis wajib presensi, 0 baris konjungsi di awal)
  const [modeUndangan, setModeUndangan] = useState<"RULE" | "CUSTOM">("RULE");
  const [ruleEselon, setRuleEselon] = useState<string>("ALL");

  // State Seleksi Pegawai (untuk mode CUSTOM)
  const [selectedPesertaIds, setSelectedPesertaIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterEselon, setFilterEselon] = useState<string>("ALL");
  const [displayLimit, setDisplayLimit] = useState(60);

  // Hitung estimasi pegawai yang cocok dengan aturan RULE
  const ruleMatchedCount = useMemo(() => {
    return allPegawai.filter((p) => {
      if (!p.wajibAbsenOpd) return false;
      if (ruleEselon === "ESELON_2") return p.eselon === "II.a" || p.eselon === "II.b";
      if (ruleEselon === "ESELON_3") return p.eselon === "III.a" || p.eselon === "III.b";
      if (ruleEselon === "ESELON_2_3") return ["II.a", "II.b", "III.a", "III.b"].includes(p.eselon || "");
      return true;
    }).length;
  }, [allPegawai, ruleEselon]);

  // Inisialisasi: Pegawai wajibAbsenOpd otomatis tercentang sebagai rekomendasi default
  useEffect(() => {
    const recommendedIds = allPegawai.filter((p) => p.wajibAbsenOpd).map((p) => p.id);
    setSelectedPesertaIds(recommendedIds);
  }, [allPegawai]);

  useEffect(() => {
    setDisplayLimit(60);
  }, [searchQuery, filterEselon]);

  // Filter pegawai
  const filteredPegawai = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return allPegawai.filter((p) => {
      const matchSearch =
        !q ||
        p.nama.toLowerCase().includes(q) ||
        p.jabatan.toLowerCase().includes(q) ||
        p.instansi.toLowerCase().includes(q) ||
        (p.nip && p.nip.includes(q));

      if (!matchSearch) return false;

      const eselonLower = (p.eselon || "").toLowerCase();
      if (filterEselon === "I") return eselonLower.startsWith("i.") || eselonLower === "i";
      if (filterEselon === "II") return eselonLower.startsWith("ii.") || eselonLower === "ii";
      if (filterEselon === "III") return eselonLower.startsWith("iii.") || eselonLower === "iii";
      if (filterEselon === "IV") return eselonLower.startsWith("iv.") || eselonLower === "iv";
      if (filterEselon === "OTHER") {
        return !p.eselon || eselonLower === "non_eselon" || eselonLower === "lainnya";
      }
      return true;
    });
  }, [allPegawai, searchQuery, filterEselon]);

  const visiblePegawai = useMemo(() => {
    return filteredPegawai.slice(0, displayLimit);
  }, [filteredPegawai, displayLimit]);

  const recommendedCount = useMemo(() => {
    return allPegawai.filter((p) => p.wajibAbsenOpd).length;
  }, [allPegawai]);

  const handleScrollPegawai = (e: React.UIEvent<HTMLDivElement>) => {
    const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
    if (scrollHeight - scrollTop - clientHeight < 200) {
      setDisplayLimit((prev) => Math.min(prev + 50, filteredPegawai.length));
    }
  };

  const toggleSelectPegawai = (id: string) => {
    setSelectedPesertaIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAllFiltered = () => {
    const filteredIds = filteredPegawai.map((p) => p.id);
    const allSelected = filteredIds.every((id) => selectedPesertaIds.includes(id));
    if (allSelected) {
      setSelectedPesertaIds((prev) => prev.filter((id) => !filteredIds.includes(id)));
    } else {
      setSelectedPesertaIds((prev) => Array.from(new Set([...prev, ...filteredIds])));
    }
  };

  const handleSelectAllRecommended = () => {
    const recommendedIds = allPegawai.filter((p) => p.wajibAbsenOpd).map((p) => p.id);
    setSelectedPesertaIds((prev) => Array.from(new Set([...prev, ...recommendedIds])));
  };

  const handleClearSelection = () => {
    setSelectedPesertaIds([]);
  };

  const handleDateChange = (val: string) => {
    try {
      const d = new Date(val);
      const days = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
      const computedDay = days[d.getDay()] || "Senin";
      setForm((prev) => ({ ...prev, tanggal: val, hari: computedDay }));
    } catch {
      setForm((prev) => ({ ...prev, tanggal: val }));
    }
  };

  const handleJamMulaiChange = (newMulai: string) => {
    const windowTimes = calculatePresensiWindow(newMulai, form.jamSelesai);
    const formattedWaktu = `${newMulai}${form.jamSelesai ? ` - ${form.jamSelesai}` : ""} WITA`;
    setForm((prev) => ({
      ...prev,
      jamMulai: newMulai,
      waktu: formattedWaktu,
      jamBuka: windowTimes.jamBuka,
      jamTutup: prev.enableCheckOut ? (prev.jamSelesai ? prev.jamSelesai : "18:00") : windowTimes.jamTutup,
    }));
  };

  const handleJamSelesaiChange = (newSelesai: string) => {
    const windowTimes = calculatePresensiWindow(form.jamMulai, newSelesai);
    const formattedWaktu = `${form.jamMulai}${newSelesai ? ` - ${newSelesai}` : ""} WITA`;
    setForm((prev) => ({
      ...prev,
      jamSelesai: newSelesai,
      waktu: formattedWaktu,
      jamTutup: prev.enableCheckOut ? (newSelesai ? newSelesai : "18:00") : windowTimes.jamTutup,
    }));
  };

  const handleNextToStep2 = () => {
    if (!form.namaKegiatan.trim()) {
      toast.error("Nama kegiatan wajib diisi");
      return;
    }
    if (!form.tempat.trim()) {
      toast.error("Tempat pelaksanaan wajib diisi");
      return;
    }
    if (!form.tanggal) {
      toast.error("Tanggal pelaksanaan wajib diisi");
      return;
    }
    setCurrentStep(2);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleNextToStep3 = () => {
    setCurrentStep(3);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmitFinal = async () => {
    setLoading(true);
    try {
      const targetFilter =
        modeUndangan === "RULE"
          ? {
              wajibAbsenOpd: true,
              ...(ruleEselon === "ESELON_2"
                ? { eselon: ["II.a", "II.b"] }
                : ruleEselon === "ESELON_3"
                ? { eselon: ["III.a", "III.b"] }
                : ruleEselon === "ESELON_2_3"
                ? { eselon: ["II.a", "II.b", "III.a", "III.b"] }
                : {}),
            }
          : null;

      const created = await createAgendaAbsensi({
        namaKegiatan: form.namaKegiatan,
        tanggal: form.tanggal,
        hari: form.isRecurring && form.recurringDays.length > 0 ? form.recurringDays.join(", ") : form.hari,
        waktu: form.isRecurring ? `${form.recurringJamBuka} - ${form.recurringJamTutup} WITA` : form.waktu,
        tempat: form.tempat,
        deskripsi: form.deskripsi,
        jamBuka: form.isRecurring ? form.recurringJamBuka : form.jamBuka,
        jamTutup: form.isRecurring ? form.recurringJamTutup : form.jamTutup,
        enableCheckOut: form.enableCheckOut,
        requireLocation: form.requireLocation,
        requirePhoto: form.requirePhoto,
        allowNonPeserta: form.allowNonPeserta,
        isRecurring: form.isRecurring,
        recurringDays: form.recurringDays,
        recurringWeeks: form.recurringWeeks,
        recurringJamBuka: form.recurringJamBuka,
        recurringJamTutup: form.recurringJamTutup,
        kategori: form.kategori,
        modeUndangan,
        targetFilter,
        pesertaIds: modeUndangan === "CUSTOM" ? selectedPesertaIds : undefined,
      });

      toast.success(
        modeUndangan === "RULE"
          ? `Agenda berhasil diterbitkan (Mode Otomatis Wajib Presensi — ${ruleMatchedCount} target)`
          : `Agenda berhasil diterbitkan dengan ${selectedPesertaIds.length} peserta undangan`
      );
      router.push(`/dashboard/presensi/${created.id}`);
    } catch (err: any) {
      toast.error(err.message || "Gagal membuat agenda");
      setLoading(false);
    }
  };

  const allFilteredSelected =
    filteredPegawai.length > 0 &&
    filteredPegawai.every((p) => selectedPesertaIds.includes(p.id));

  return (
    <div className="space-y-4">
      {/* ── COMPACT STEP INDICATOR BAR ── */}
      <div className="surface-card rounded-xl px-3.5 py-2.5 sm:px-4 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1.5 min-w-max">
          {(
            [
              { step: 1 as const, label: "Info Kegiatan" },
              { step: 2 as const, label: "Pilih Peserta" },
              { step: 3 as const, label: "Terbitkan" },
            ]
          ).map((item, idx) => {
            const isActive = currentStep === item.step;
            const isCompleted = currentStep > item.step;
            const canClick =
              item.step === 1 || Boolean(form.namaKegiatan.trim() && form.tempat.trim());
            return (
              <div key={item.step} className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={!canClick}
                  onClick={() => canClick && setCurrentStep(item.step)}
                  className={`inline-flex items-center gap-1.5 px-1.5 py-0.5 text-xs transition-colors cursor-pointer disabled:cursor-not-allowed ${
                    isActive
                      ? "text-primary font-bold"
                      : isCompleted
                        ? "text-foreground font-medium"
                        : "text-muted-foreground font-medium"
                  }`}
                >
                  <span className="tabular-nums">{item.step}.</span>
                  <span>{item.label}</span>
                </button>
                {idx < 2 && (
                  <ChevronRight className="size-3.5 text-muted-foreground/50 shrink-0" />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* ── STEP 1: INFORMASI KEGIATAN & PENGATURAN ── */}
      {currentStep === 1 && (
        <Card className="py-0 gap-0 overflow-hidden">
          <CardHeader className="px-4 py-3 border-b border-border/60">
            <CardTitle className="text-sm font-semibold text-foreground">
              Langkah 1: Informasi Kegiatan &amp; Pengaturan
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground mt-0.5">
              Isi nama agenda, waktu WITA, lokasi acara, dan konfigurasi foto/GPS.
            </CardDescription>
          </CardHeader>

          <CardContent className="p-4 sm:p-6 space-y-4 sm:space-y-5">
            {/* TIPE AGENDA: SEKALI SAJA VS AGENDA RUTIN */}
            <div className="p-3 sm:p-4 bg-slate-50 border border-slate-200/90 rounded-2xl space-y-3">
              <Label className="text-xs font-bold text-slate-800 flex items-center justify-between">
                <span>Tipe Agenda Presensi</span>
                <span className="text-[10px] font-semibold text-slate-400">Pilih jenis frekuensi</span>
              </Label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                <div
                  onClick={() => setForm({ ...form, isRecurring: false, kategori: "RAPAT" })}
                  className={`p-3 sm:p-3.5 rounded-xl border text-xs cursor-pointer transition flex items-start gap-3 ${
                    !form.isRecurring
                      ? "bg-white border-indigo-600 shadow-xs ring-2 ring-indigo-100"
                      : "bg-white/60 border-slate-200 hover:bg-white text-slate-600"
                  }`}
                >
                  <div className={`w-4 h-4 rounded-full border mt-0.5 flex items-center justify-center shrink-0 ${!form.isRecurring ? "border-indigo-600 bg-indigo-600" : "border-slate-300"}`}>
                    {!form.isRecurring && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                  </div>
                  <div>
                    <p className="font-bold text-slate-900">Agenda Sekali Saja</p>
                    <p className="text-[11px] text-slate-500 mt-0.5 leading-tight">Untuk rapat koordinasi, sosialisasi, atau acara ad-hoc satu tanggal.</p>
                  </div>
                </div>

                <div
                  onClick={() => setForm({ ...form, isRecurring: true, kategori: "APEL", namaKegiatan: form.namaKegiatan || "Apel Pagi Gabungan Perangkat Daerah" })}
                  className={`p-3 sm:p-3.5 rounded-xl border text-xs cursor-pointer transition flex items-start gap-3 ${
                    form.isRecurring
                      ? "bg-white border-indigo-600 shadow-xs ring-2 ring-indigo-100"
                      : "bg-white/60 border-slate-200 hover:bg-white text-slate-600"
                  }`}
                >
                  <div className={`w-4 h-4 rounded-full border mt-0.5 flex items-center justify-center shrink-0 ${form.isRecurring ? "border-indigo-600 bg-indigo-600" : "border-slate-300"}`}>
                    {form.isRecurring && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="font-bold text-slate-900">Agenda Rutin (Apel/Senam)</p>
                      <Badge className="bg-indigo-50 text-indigo-700 border-indigo-200 text-[9px] px-1.5 py-0">Reusable QR</Badge>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5 leading-tight">1 Link & QR tetap untuk kegiatan mingguan berulang (tiap Senin, dll).</p>
                  </div>
                </div>
              </div>
              {/* Form Tambahan Khusus Kegiatan Rutin (Apel/Upacara/Senam) */}
              {form.isRecurring && (
                <div className="p-3 sm:p-4 bg-indigo-50/70 border border-indigo-100 rounded-2xl space-y-4 mt-2 animate-in fade-in-50 duration-200">
                  {/* Baris 1: Kategori & Hari */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 items-start">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-indigo-950">
                        Kategori Kegiatan Rutin
                      </Label>
                      <Select
                        value={form.kategori}
                        onValueChange={(val) => setForm({ ...form, kategori: val || "RAPAT" })}
                      >
                        <SelectTrigger className="bg-white text-xs h-9 border-indigo-200 shadow-2xs">
                          <SelectValue placeholder="Pilih Kategori" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="APEL">Apel Pagi / Apel Sore</SelectItem>
                          <SelectItem value="UPACARA">Upacara Hari Besar / Bulanan</SelectItem>
                          <SelectItem value="SENAM">Senam Bersama Hari Jumat</SelectItem>
                          <SelectItem value="RAPAT">Rapat Rutin Mingguan</SelectItem>
                          <SelectItem value="LAINNYA">Kegiatan Rutin Lainnya</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-indigo-950">
                        Hari Pelaksanaan Rutin
                      </Label>
                      <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                        {["SENIN", "SELASA", "RABU", "KAMIS", "JUMAT"].map((day) => {
                          const isChecked = form.recurringDays.includes(day);
                          return (
                            <button
                              key={day}
                              type="button"
                              onClick={() => {
                                const nextDays = isChecked
                                  ? form.recurringDays.filter((d) => d !== day)
                                  : [...form.recurringDays, day];
                                if (nextDays.length > 0) {
                                  setForm({ ...form, recurringDays: nextDays });
                                }
                              }}
                              className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer shadow-2xs ${
                                isChecked
                                  ? "bg-indigo-600 text-white border-indigo-600 shadow-indigo-100"
                                  : "bg-white text-slate-700 border-slate-200 hover:bg-indigo-50 hover:border-indigo-200"
                              }`}
                            >
                              {day}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Baris 2: Frekuensi Pekan (Jeda / Rutin Khusus) */}
                  <div className="p-3 sm:p-3.5 bg-white/95 rounded-xl border border-indigo-100 space-y-2.5 shadow-2xs">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                        <span className="text-xs font-bold text-indigo-950">
                          Frekuensi Pekan (Jeda / Jadwal Khusus)
                        </span>
                      </div>
                      <span className="text-[10px] sm:text-[11px] px-2 py-0.5 rounded-full font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 self-start sm:self-auto">
                        {form.recurringWeeks.length === 0
                          ? "Berjalan Setiap Pekan"
                          : `Aktif di Pekan ke-${form.recurringWeeks.sort().join(" & ke-")}`}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, recurringWeeks: [] })}
                        className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer shadow-2xs ${
                          form.recurringWeeks.length === 0
                            ? "bg-indigo-600 text-white border-indigo-600"
                            : "bg-white text-slate-700 border-slate-200 hover:bg-indigo-50 hover:border-indigo-200"
                        }`}
                      >
                        Semua Pekan
                      </button>
                      {[1, 2, 3, 4, 5].map((wk) => {
                        const isWkChecked = form.recurringWeeks.includes(wk);
                        return (
                          <button
                            key={wk}
                            type="button"
                            onClick={() => {
                              const nextWeeks = isWkChecked
                                  ? form.recurringWeeks.filter((w) => w !== wk)
                                  : [...form.recurringWeeks, wk];
                              setForm({ ...form, recurringWeeks: nextWeeks });
                            }}
                            className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer shadow-2xs ${
                              isWkChecked
                                ? "bg-indigo-600 text-white border-indigo-600"
                                : "bg-white text-slate-700 border-slate-200 hover:bg-indigo-50 hover:border-indigo-200"
                            }`}
                          >
                            Pekan {wk}
                          </button>
                        );
                      })}
                    </div>

                    <p className="text-[10.5px] sm:text-[11px] text-slate-500 leading-relaxed">
                      {form.recurringWeeks.length === 0
                        ? "• Agenda ini berlangsung rutin setiap minggu tanpa jeda."
                        : `• Agenda hanya dibuka dan direkap pada minggu ke-${form.recurringWeeks.sort().join(" dan ke-")} dalam setiap bulan.`}
                    </p>
                  </div>

                  {/* Baris 3: Jam Pelaksanaan & Jam Presensi */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-3.5 pt-1">
                    <div className="p-3 bg-white/95 rounded-xl border border-indigo-100 space-y-2 shadow-2xs">
                      <Label className="text-xs font-bold text-indigo-950 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-indigo-600" />
                        <span>Jam Pelaksanaan Acara (WITA)</span>
                      </Label>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <Label className="text-[10.5px] text-slate-500 font-medium">Mulai:</Label>
                          <Input
                            type="time"
                            value={form.jamMulai}
                            onChange={(e) => handleJamMulaiChange(e.target.value)}
                            className="text-xs bg-white h-8 font-semibold border-slate-300 mt-0.5"
                          />
                        </div>
                        <div>
                          <Label className="text-[10.5px] text-slate-500 font-medium">Selesai:</Label>
                          <Input
                            type="time"
                            value={form.jamSelesai}
                            onChange={(e) => handleJamSelesaiChange(e.target.value)}
                            className="text-xs bg-white h-8 font-semibold border-slate-300 mt-0.5"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="p-3 bg-white/95 rounded-xl border border-indigo-100 space-y-2 shadow-2xs">
                      <Label className="text-xs font-bold text-indigo-950 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-indigo-600" />
                        <span>Rentang Buka Presensi (WITA)</span>
                      </Label>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <Label className="text-[10.5px] text-slate-500 font-medium">Buka:</Label>
                          <Input
                            type="time"
                            value={form.recurringJamBuka}
                            onChange={(e) => setForm({ ...form, recurringJamBuka: e.target.value, jamBuka: e.target.value })}
                            className="text-xs bg-white h-8 font-semibold border-slate-300 mt-0.5"
                          />
                        </div>
                        <div>
                          <Label className="text-[10.5px] text-slate-500 font-medium">Tutup:</Label>
                          <Input
                            type="time"
                            value={form.recurringJamTutup}
                            onChange={(e) => setForm({ ...form, recurringJamTutup: e.target.value, jamTutup: e.target.value })}
                            className="text-xs bg-white h-8 font-semibold border-slate-300 mt-0.5"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <p className="text-[11px] text-indigo-800/90 leading-relaxed bg-indigo-100/60 p-2.5 rounded-lg border border-indigo-200/60">
                    💡 QR Code dan URL form presensi dapat dicetak permanen. Sesi akan otomatis aktif di hari dan jam di atas.
                  </p>
                </div>
              )}
            </div>

            {/* Baris 1: Nama Kegiatan (Full Width) */}
            <div>
              <Label className="text-xs font-semibold text-slate-700">
                Nama / Perihal Kegiatan <span className="text-red-500">*</span>
              </Label>
              <Input
                required
                placeholder={form.isRecurring ? "Contoh: Apel Pagi Gabungan Perangkat Daerah" : "Contoh: Rapat Koordinasi Evaluasi Kinerja Triwulan II"}
                value={form.namaKegiatan}
                onChange={(e) => setForm({ ...form, namaKegiatan: e.target.value })}
                className="mt-1.5 text-xs h-10 bg-white font-medium focus:border-indigo-500"
              />
            </div>

            {/* Baris 2: Tanggal & Tempat (Maksimal 2 Kolom) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
              <div>
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold text-slate-700">
                    {form.isRecurring ? "Mulai Berlaku Sejak Tanggal" : "Tanggal Pelaksanaan"}{" "}
                    <span className="text-red-500">*</span>
                  </Label>
                  <span className="text-[10px] sm:text-[10.5px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded">
                    {form.isRecurring ? `Rutin: ${form.recurringDays.join(", ")}` : `Hari ${form.hari}`}
                  </span>
                </div>
                <Input
                  type="date"
                  required
                  value={form.tanggal}
                  onChange={(e) => handleDateChange(e.target.value)}
                  className="mt-1.5 text-xs h-10 bg-white font-medium"
                />
                {form.isRecurring && (
                  <p className="text-[10px] text-slate-400 mt-1">
                    * Tanggal awal berlakunya agenda rutin ini (default hari ini). Setiap sesi apel mingguan berikutnya akan otomatis dicatat tanggalnya oleh sistem.
                  </p>
                )}
              </div>

              <div>
                <Label className="text-xs font-semibold text-slate-700">
                  Tempat Pelaksanaan <span className="text-red-500">*</span>
                </Label>
                <Input
                  required
                  placeholder="Contoh: Gedung ATJ / Ruang Rapat"
                  value={form.tempat}
                  onChange={(e) => setForm({ ...form, tempat: e.target.value })}
                  className="mt-1.5 text-xs h-10 bg-white font-medium"
                />
              </div>
            </div>

            {/* Baris 3: Waktu Acara & Rentang Presensi (Hanya Tampil pada Agenda Sekali Saja) */}
            {!form.isRecurring && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4 animate-in fade-in duration-200">
                <div className="p-3.5 sm:p-4 bg-slate-50/80 border border-slate-200/80 rounded-2xl space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                      <Clock className="w-4 h-4 text-indigo-600 shrink-0" />
                      <span>Waktu Acara (WITA)</span>
                    </div>
                    <span className="text-[10px] font-bold text-indigo-700 bg-white border border-indigo-200 px-2 py-0.5 rounded truncate max-w-[120px]">
                      {form.waktu}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <div>
                      <Label className="text-[10.5px] font-semibold text-slate-600">
                        Jam Mulai:
                      </Label>
                      <Input
                        type="time"
                        required
                        value={form.jamMulai}
                        onChange={(e) => handleJamMulaiChange(e.target.value)}
                        className="mt-1 text-xs bg-white h-9 font-semibold"
                        title="Jam Mulai Acara"
                      />
                    </div>
                    <div>
                      <Label className="text-[10.5px] font-semibold text-slate-600">
                        Jam Selesai:
                      </Label>
                      <Input
                        type="time"
                        value={form.jamSelesai}
                        onChange={(e) => handleJamSelesaiChange(e.target.value)}
                        className="mt-1 text-xs bg-white h-9 font-semibold"
                        title="Jam Selesai (Opsional)"
                      />
                    </div>
                  </div>
                </div>

                {/* RENTANG WAKTU PENGISIAN ABSEN (TIME WINDOW) */}
                <div className="p-3.5 sm:p-4 bg-indigo-50/50 border border-indigo-100 rounded-2xl space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-950">
                      <Clock className="w-4 h-4 text-indigo-600 shrink-0" />
                      <span>Rentang Presensi</span>
                    </div>
                    <span className="text-[9px] sm:text-[9.5px] text-indigo-700 font-semibold bg-white border border-indigo-200 px-1.5 py-0.5 rounded shrink-0">
                      H-1 Jam s/d Selesai
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <div>
                      <Label className="text-[10.5px] font-semibold text-slate-700">
                        Buka Presensi:
                      </Label>
                      <Input
                        type="time"
                        required
                        value={form.jamBuka}
                        onChange={(e) => setForm({ ...form, jamBuka: e.target.value })}
                        className="mt-1 text-xs bg-white h-9 font-semibold"
                      />
                    </div>

                    <div>
                      <Label className="text-[10.5px] font-semibold text-slate-700">
                        Tutup Presensi:
                      </Label>
                      <Input
                        type="time"
                        required
                        value={form.jamTutup}
                        onChange={(e) => setForm({ ...form, jamTutup: e.target.value })}
                        className="mt-1 text-xs bg-white h-9 font-semibold"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Baris 4: Validasi Presensi & Presensi Pulang (2 Kolom) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
              {/* Kolom Kiri: Opsi Validasi Foto & GPS */}
              <div className="p-3.5 sm:p-4 bg-slate-50/80 rounded-2xl border border-slate-200/80 space-y-3">
                <h4 className="text-xs font-bold text-slate-900">Validasi Kehadiran Peserta</h4>
                <div className="space-y-3 text-xs">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.requirePhoto}
                      onChange={(e) => setForm({ ...form, requirePhoto: e.target.checked })}
                      className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 mt-0.5 shrink-0"
                    />
                    <div>
                      <span className="font-semibold text-slate-800 flex items-center gap-1.5">
                        <Camera className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                        Wajib Foto Selfie Kehadiran
                      </span>
                      <p className="text-[10.5px] text-slate-500 leading-tight mt-0.5">Verifikasi wajah peserta secara visual</p>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.requireLocation}
                      onChange={(e) => setForm({ ...form, requireLocation: e.target.checked })}
                      className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 mt-0.5 shrink-0"
                    />
                    <div>
                      <span className="font-semibold text-slate-800 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                        Wajib Kunci Lokasi GPS
                      </span>
                      <p className="text-[10.5px] text-slate-500 leading-tight mt-0.5">Memastikan peserta berada di tempat acara</p>
                    </div>
                  </label>
                </div>
              </div>

              {/* Kolom Kanan: Presensi Pulang & Peserta Luar */}
              <div className="p-3.5 sm:p-4 bg-slate-50/80 rounded-2xl border border-slate-200/80 space-y-3">
                <h4 className="text-xs font-bold text-slate-900">Pengaturan Tambahan</h4>
                <div className="space-y-3 text-xs">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.enableCheckOut}
                      onChange={(e) => {
                        const isChecked = e.target.checked;
                        setForm((prev) => {
                          let newJamTutup = prev.jamTutup;
                          if (isChecked && prev.jamTutup < "17:00") {
                            newJamTutup = prev.jamSelesai ? prev.jamSelesai : "18:00";
                          }
                          return {
                            ...prev,
                            enableCheckOut: isChecked,
                            jamTutup: newJamTutup,
                          };
                        });
                      }}
                      className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 mt-0.5 shrink-0"
                    />
                    <div>
                      <span className="font-semibold text-slate-900 flex items-center gap-1.5">
                        <LogOut className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                        Aktifkan Presensi Pulang
                      </span>
                      <p className="text-[10.5px] text-slate-500 leading-tight mt-0.5">Peserta dapat absen pulang saat acara berakhir</p>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.allowNonPeserta}
                      onChange={(e) => setForm({ ...form, allowNonPeserta: e.target.checked })}
                      className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 mt-0.5 shrink-0"
                    />
                    <div>
                      <span className="font-semibold text-slate-800 flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                        Izinkan Peserta Luar (Di Luar Undangan)
                      </span>
                      <p className="text-[10.5px] text-slate-500 leading-tight mt-0.5">Tamu yang tidak terdaftar tetap dapat mengisi presensi</p>
                    </div>
                  </label>
                </div>
              </div>
            </div>

            {/* Baris 5: Catatan Agenda (Full Width) */}
            <div>
              <Label className="text-xs font-semibold text-slate-700">Catatan / Keterangan Agenda (Opsional)</Label>
              <Textarea
                placeholder="Tambahkan catatan khusus untuk agenda ini jika diperlukan..."
                value={form.deskripsi}
                onChange={(e) => setForm({ ...form, deskripsi: e.target.value })}
                rows={2}
                className="mt-1.5 text-xs bg-white"
              />
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3 pt-4 border-t border-slate-100">
              <Button
                type="button"
                onClick={handleNextToStep2}
                className="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold px-6 h-11 sm:h-10 shadow-xs justify-center"
              >
                <span>Lanjut: Pilih Peserta Diundang</span>
                <ArrowRight className="w-4 h-4 ml-1.5 shrink-0" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── STEP 2: PILIH PEGAWAI / PESERTA YANG DIUNDANG (FULL-WIDTH SELEKTOR) ── */}
      {currentStep === 2 && (
        <Card className="py-0 gap-0 overflow-hidden">
          <CardHeader className="px-4 py-3 border-b border-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <CardTitle className="text-sm font-semibold text-foreground">
                Langkah 2: Skema &amp; Target Peserta Presensi
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground mt-0.5">
                Pilih skema otomatis (wajib presensi, hemat database) atau undangan manual.
              </CardDescription>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto">
              <Badge className="bg-primary/10 text-primary border-primary/20 text-[11px] font-semibold px-2.5 py-0.5 tabular-nums">
                {modeUndangan === "RULE"
                  ? `Otomatis: ${ruleMatchedCount} Target`
                  : `${selectedPesertaIds.length} / ${allPegawai.length} Terpilih`}
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="p-4 sm:p-6 space-y-3.5 sm:space-y-4">
            {/* Switcher Skema Presensi */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setModeUndangan("RULE")}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  modeUndangan === "RULE"
                    ? "border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-600/20"
                    : "border-slate-200 bg-white hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900">
                    Otomatis — Wajib Presensi (Default)
                  </span>
                  <Badge variant="secondary" className="text-[10px] bg-indigo-100 text-indigo-700">
                    Hemat DB
                  </Badge>
                </div>
                <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                  Tidak membuat baris konjungsi di awal. Hanya pegawai yang diset{" "}
                  <strong>Wajib Presensi</strong> yang dapat mengisi; data baru tercatat saat absen.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setModeUndangan("CUSTOM")}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  modeUndangan === "CUSTOM"
                    ? "border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-600/20"
                    : "border-slate-200 bg-white hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900">
                    Undangan Manual (Pilih Pegawai)
                  </span>
                  <Badge variant="outline" className="text-[10px]">
                    Opsional
                  </Badge>
                </div>
                <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                  Pilih secara eksplisit daftar pegawai tertentu yang diundang pada agenda ini.
                </p>
              </button>
            </div>

            {modeUndangan === "RULE" ? (
              <div className="p-4 rounded-xl border border-indigo-200/80 bg-indigo-50/40 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <Label className="text-xs font-semibold text-indigo-950">
                      Filter Eselon Wajib Presensi
                    </Label>
                    <p className="text-[11px] text-indigo-700/80 mt-0.5">
                      Menentukan kelompok pegawai wajib presensi yang masuk target agenda ini.
                    </p>
                  </div>
                  <Select
                    value={ruleEselon}
                    onValueChange={(val) => setRuleEselon(val || "ALL")}
                  >
                    <SelectTrigger className="text-xs h-9.5 w-full sm:w-64 bg-white font-medium">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">Semua Pegawai Wajib Presensi</SelectItem>
                      <SelectItem value="ESELON_2_3">Khusus Eselon II &amp; III</SelectItem>
                      <SelectItem value="ESELON_2">Khusus Eselon II</SelectItem>
                      <SelectItem value="ESELON_3">Khusus Eselon III</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="text-xs text-indigo-900 bg-white/80 border border-indigo-100 rounded-lg px-3 py-2">
                  Estimasi target saat ini: <strong>{ruleMatchedCount} pegawai</strong> (0 baris
                  kehadiran dibuat di awal; baris baru tercatat otomatis saat peserta mengisi presensi).
                </div>
              </div>
            ) : (
            <>
            {/* Filter & Action Controls Bar */}
            <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3 items-stretch sm:items-center justify-between">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  placeholder="Cari nama, NIP, jabatan, OPD..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 text-xs h-9.5 bg-white"
                />
              </div>

              <div className="flex items-center gap-2">
                <Select
                  value={filterEselon}
                  onValueChange={(val) => setFilterEselon(val || "ALL")}
                >
                  <SelectTrigger className="text-xs h-9.5 w-full sm:w-44 bg-white font-medium">
                    <SelectValue placeholder="Filter Eselon" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Semua Eselon / Staf</SelectItem>
                    <SelectItem value="I">Eselon I</SelectItem>
                    <SelectItem value="II">Eselon II (Kadis/Kaban)</SelectItem>
                    <SelectItem value="III">Eselon III (Kabid/Sek)</SelectItem>
                    <SelectItem value="IV">Eselon IV (Kasi/Kasubag)</SelectItem>
                    <SelectItem value="OTHER">Non-Eselon / Staf</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Quick Action Selection Bar */}
            <div className="p-3 bg-slate-50 border border-slate-200/70 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="wizard-select-all"
                  checked={allFilteredSelected}
                  onCheckedChange={handleSelectAllFiltered}
                  className="shrink-0"
                />
                <Label
                  htmlFor="wizard-select-all"
                  className="text-xs font-semibold text-slate-700 cursor-pointer select-none"
                >
                  Pilih Semua Hasil Filter ({filteredPegawai.length})
                </Label>
              </div>

              <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                <button
                  type="button"
                  onClick={handleSelectAllRecommended}
                  className="text-indigo-600 hover:text-indigo-800 font-semibold cursor-pointer flex items-center gap-1.5 bg-indigo-50 hover:bg-indigo-100/80 px-2.5 py-1.5 rounded-lg border border-indigo-200/60 transition text-[11px] sm:text-xs"
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>Semua Rekomendasi ({recommendedCount})</span>
                </button>
                <button
                  type="button"
                  onClick={handleClearSelection}
                  className="text-slate-500 hover:text-red-600 font-medium cursor-pointer px-2.5 py-1.5 rounded-lg hover:bg-slate-200/50 transition text-[11px] sm:text-xs"
                >
                  Kosongkan
                </button>
              </div>
            </div>

            {/* Spacious Pegawai Table List with Lazy Loading */}
            <div
              onScroll={handleScrollPegawai}
              className="border border-slate-200/80 rounded-xl overflow-y-auto max-h-[420px] sm:max-h-[480px] divide-y divide-slate-100 bg-white"
            >
              {filteredPegawai.length === 0 ? (
                <div className="p-8 sm:p-12 text-center text-xs text-slate-400">
                  Tidak ada data pegawai yang sesuai dengan filter pencarian
                </div>
              ) : (
                <>
                  {visiblePegawai.map((p, idx) => {
                    const isSelected = selectedPesertaIds.includes(p.id);
                    return (
                      <div
                        key={p.id}
                        onClick={() => toggleSelectPegawai(p.id)}
                        className={`p-3 text-xs flex items-start sm:items-center justify-between gap-3 transition-colors cursor-pointer ${
                          isSelected ? "bg-indigo-50/40 hover:bg-indigo-50/60" : "hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                          <Checkbox
                            checked={isSelected}
                            onCheckedChange={() => toggleSelectPegawai(p.id)}
                            className="mt-0.5 sm:mt-0 shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                              <span className="font-bold text-slate-900 text-xs">
                                {p.nama}
                              </span>
                              {p.nip && (
                                <span className="text-[10px] sm:text-[11px] text-slate-400 font-mono">
                                  NIP. {p.nip}
                                </span>
                              )}
                              {p.eselon && (
                                <Badge
                                  variant="outline"
                                  className="text-[9px] sm:text-[9.5px] px-1.5 py-0 border-slate-300 text-slate-600 font-medium"
                                >
                                  Eselon {p.eselon}
                                </Badge>
                              )}
                              {p.wajibAbsenOpd && (
                                <Badge
                                  variant="outline"
                                  className="text-[9px] sm:text-[9.5px] px-1.5 py-0 bg-emerald-50 border-emerald-200 text-emerald-700 font-semibold"
                                >
                                  Rekomendasi OPD
                                </Badge>
                              )}
                            </div>
                            <p className="text-slate-600 text-[11px] sm:text-xs truncate mt-0.5">
                              {p.jabatan}
                            </p>
                            <p className="text-slate-400 text-[10.5px] sm:text-[11px] truncate">
                              {p.instansi}
                            </p>
                          </div>
                        </div>

                        <div className="shrink-0 text-right mt-0.5 sm:mt-0">
                          <span
                            className={`text-[10px] sm:text-[11px] font-semibold px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full ${
                              isSelected
                                ? "bg-indigo-600 text-white"
                                : "bg-slate-100 text-slate-400"
                            }`}
                          >
                            {isSelected ? "Diundang" : "Tidak"}
                          </span>
                        </div>
                      </div>
                    );
                  })}

                  {/* Lazy load indicator */}
                  {displayLimit < filteredPegawai.length && (
                    <div className="p-3 text-center text-xs text-slate-500 flex items-center justify-center gap-2 bg-slate-50/60 font-medium">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600 shrink-0" />
                      <span className="text-[11px] sm:text-xs">Memuat lebih banyak ({visiblePegawai.length}/{filteredPegawai.length})...</span>
                    </div>
                  )}
                </>
              )}
            </div>
            </>
            )}

            {/* Step 2 Bottom Actions */}
            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2.5 sm:gap-4 pt-4 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setCurrentStep(1);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="w-full sm:w-auto text-xs h-11 sm:h-10 px-4 justify-center"
              >
                <ArrowLeft className="w-4 h-4 mr-1.5 shrink-0" />
                <span>Kembali: Edit Info</span>
              </Button>

              <Button
                type="button"
                onClick={handleNextToStep3}
                className="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold px-5 h-11 sm:h-10 shadow-xs justify-center"
              >
                <span>Lanjut: Ringkasan & Terbitkan</span>
                <ArrowRight className="w-4 h-4 ml-1.5 shrink-0" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── STEP 3: RINGKASAN & TERBITKAN AGENDA ── */}
      {currentStep === 3 && (
        <Card className="py-0 gap-0 overflow-hidden">
          <CardHeader className="px-4 py-3 border-b border-border/60">
            <CardTitle className="text-sm font-semibold text-foreground">
              Langkah 3: Konfirmasi Ringkasan &amp; Terbitkan
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground mt-0.5">
              Periksa kembali seluruh informasi sebelum agenda diterbitkan.
            </CardDescription>
          </CardHeader>

          <CardContent className="p-4 sm:p-6 space-y-4 sm:space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
              {/* Box Info Agenda */}
              <div className="p-3.5 sm:p-4 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-3">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  Detail Kegiatan
                </h3>
                <div className="space-y-2 text-xs">
                  <div>
                    <span className="text-slate-400 block text-[10.5px] sm:text-[11px]">Nama Kegiatan:</span>
                    <span className="font-bold text-slate-900 text-sm leading-snug">{form.namaKegiatan}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div>
                      <span className="text-slate-400 block text-[10.5px] sm:text-[11px]">Tanggal & Hari:</span>
                      <span className="font-semibold text-slate-800 text-[11px] sm:text-xs">{form.hari}, {form.tanggal}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10.5px] sm:text-[11px]">Waktu Acara:</span>
                      <span className="font-semibold text-indigo-700 text-[11px] sm:text-xs">{form.waktu}</span>
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10.5px] sm:text-[11px]">Tempat Pelaksanaan:</span>
                    <span className="font-semibold text-slate-800 text-[11px] sm:text-xs">{form.tempat}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10.5px] sm:text-[11px]">Rentang Waktu Presensi:</span>
                    <span className="font-semibold text-slate-800 text-[11px] sm:text-xs">{form.jamBuka} s/d {form.jamTutup} WITA</span>
                  </div>
                </div>
              </div>

              {/* Box Info Peserta & Validasi */}
              <div className="p-3.5 sm:p-4 bg-indigo-50/50 rounded-2xl border border-indigo-100 space-y-3">
                <h3 className="text-xs font-bold text-indigo-950 uppercase tracking-wider">
                  Peserta & Pengaturan
                </h3>
                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between p-2.5 sm:p-3 bg-white rounded-xl border border-indigo-100">
                    <span className="text-slate-600 font-medium text-xs">
                      {modeUndangan === "RULE" ? "Skema Otomatis (Wajib Presensi):" : "Total Pegawai Diundang (Manual):"}
                    </span>
                    <span className="text-sm sm:text-base font-black text-indigo-600">
                      {modeUndangan === "RULE" ? `${ruleMatchedCount} Target` : `${selectedPesertaIds.length} Orang`}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="p-2 sm:p-2.5 bg-white rounded-lg border border-slate-200/60 flex items-center gap-1.5 sm:gap-2">
                      <Camera className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-indigo-600 shrink-0" />
                      <span className="text-[10.5px] sm:text-[11px] font-semibold text-slate-700 leading-tight">
                        {form.requirePhoto ? "Wajib Foto" : "Tanpa Foto"}
                      </span>
                    </div>
                    <div className="p-2 sm:p-2.5 bg-white rounded-lg border border-slate-200/60 flex items-center gap-1.5 sm:gap-2">
                      <MapPin className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-indigo-600 shrink-0" />
                      <span className="text-[10.5px] sm:text-[11px] font-semibold text-slate-700 leading-tight">
                        {form.requireLocation ? "Kunci GPS" : "Tanpa GPS"}
                      </span>
                    </div>
                    <div className="p-2 sm:p-2.5 bg-white rounded-lg border border-slate-200/60 flex items-center gap-1.5 sm:gap-2">
                      <LogOut className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-indigo-600 shrink-0" />
                      <span className="text-[10.5px] sm:text-[11px] font-semibold text-slate-700 leading-tight">
                        {form.enableCheckOut ? "Absen Pulang" : "Hanya Datang"}
                      </span>
                    </div>
                    <div className="p-2 sm:p-2.5 bg-white rounded-lg border border-slate-200/60 flex items-center gap-1.5 sm:gap-2">
                      <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-indigo-600 shrink-0" />
                      <span className="text-[10.5px] sm:text-[11px] font-semibold text-slate-700 leading-tight">
                        {form.allowNonPeserta ? "Peserta Luar OK" : "Khusus Undangan"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Final Submit Actions */}
            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2.5 sm:gap-4 pt-4 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setCurrentStep(2);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                disabled={loading}
                className="w-full sm:w-auto text-xs h-11 sm:h-10 px-4 justify-center"
              >
                <ArrowLeft className="w-4 h-4 mr-1.5 shrink-0" />
                <span>Ubah Peserta</span>
              </Button>

              <Button
                type="button"
                onClick={handleSubmitFinal}
                disabled={loading}
                className="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold px-6 h-11 shadow-md shadow-indigo-100 justify-center"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin shrink-0" />
                    <span>Menerbitkan Agenda...</span>
                  </>
                ) : (
                  <>
                    <CalendarPlus className="w-4 h-4 mr-2 shrink-0" />
                    <span>Terbitkan Agenda & Buka Link</span>
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
