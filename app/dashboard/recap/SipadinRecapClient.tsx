"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { SipadinRecapData } from "@/app/actions/recap";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  FileText,
  Trophy,
  FileCheck2,
  Clock3,
  ClipboardCheck,
  ArrowLeft,
  Share2,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { toast } from "sonner";

function formatRupiah(nominal: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(nominal);
}

const SLIDE_DURATION_MS = 6500;
const TOTAL_SLIDES = 7;

export default function SipadinRecapClient({ data }: { data: SipadinRecapData }) {
  const router = useRouter();
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [progress, setProgress] = useState(0);

  const goNext = useCallback(() => {
    setCurrentSlide((prev) => {
      if (prev < TOTAL_SLIDES - 1) return prev + 1;
      setIsPlaying(false);
      return prev;
    });
    setProgress(0);
  }, []);

  const goPrev = useCallback(() => {
    setCurrentSlide((prev) => (prev > 0 ? prev - 1 : 0));
    setProgress(0);
  }, []);

  const handleRestart = () => {
    setCurrentSlide(0);
    setProgress(0);
    setIsPlaying(true);
  };

  const handleYearChange = (val: string | null) => {
    if (!val) return;
    setCurrentSlide(0);
    setProgress(0);
    router.push(`/dashboard/recap?tahun=${val}`);
  };

  const handleCopySummary = async () => {
    const text = [
      `✨ SIPADIN RECAP ${data.tahun} — ${data.teamName}`,
      `• Total SPJ Dibuat: ${data.spj.total} SPJ (${formatRupiah(data.spj.totalNominal)})`,
      `• Kategori Terbanyak: ${data.spj.topKategori?.label || "-"} (${data.spj.topKategori?.count || 0} SPJ)`,
      `• Kelengkapan Dokumen: ${data.spj.denganDokumen}/${data.spj.total} SPJ (${data.spj.kelengkapanPersen}%)`,
      `• SPJ Belum Lunas: ${data.spj.belumLunas} SPJ (${formatRupiah(data.spj.nominalBelumLunas)})`,
      `• Agenda Presensi: ${data.presensi.totalAgenda} kegiatan (${data.presensi.totalKehadiran} kehadiran)`,
    ].join("\n");

    try {
      await navigator.clipboard.writeText(text);
      toast.success("Ringkasan SIPADIN Recap disalin ke clipboard!");
    } catch {
      toast.error("Gagal menyalin ringkasan");
    }
  };

  // Auto-advance timer
  useEffect(() => {
    if (!isPlaying) return;
    const intervalMs = 50;
    const step = (intervalMs / SLIDE_DURATION_MS) * 100;

    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev + step >= 100) {
          goNext();
          return 0;
        }
        return prev + step;
      });
    }, intervalMs);

    return () => clearInterval(timer);
  }, [isPlaying, goNext]);

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") goNext();
      if (e.key === "ArrowLeft") goPrev();
      if (e.key === " ") {
        e.preventDefault();
        setIsPlaying((p) => !p);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [goNext, goPrev]);

  const slideThemes = [
    "from-slate-950 via-indigo-950 to-violet-950", // 0: Intro
    "from-indigo-950 via-blue-950 to-cyan-950",    // 1: Total SPJ
    "from-violet-950 via-fuchsia-950 to-pink-950", // 2: Top Kategori
    "from-emerald-950 via-teal-950 to-cyan-950",   // 3: Kelengkapan Dokumen
    "from-amber-950 via-orange-950 to-rose-950",   // 4: Belum Lunas
    "from-sky-950 via-indigo-950 to-slate-950",    // 5: Presensi
    "from-zinc-950 via-slate-900 to-indigo-950",   // 6: Summary Card
  ];

  const qualityLabel =
    data.spj.kelengkapanPersen >= 90
      ? "Sangat Baik"
      : data.spj.kelengkapanPersen >= 70
      ? "Baik"
      : data.spj.kelengkapanPersen >= 40
      ? "Perlu Ditingkatkan"
      : "Perlu Perhatian Khusus";

  return (
    <div className="min-h-[calc(100vh-4rem)] flex flex-col items-center justify-center p-3 sm:p-6">
      {/* Top Bar */}
      <div className="w-full max-w-2xl flex items-center justify-between gap-2 mb-3">
        <Link href="/dashboard">
          <Button variant="ghost" size="sm" className="gap-1.5 text-xs">
            <ArrowLeft className="w-3.5 h-3.5" />
            Dashboard
          </Button>
        </Link>

        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground font-medium">Tahun Recap:</span>
          <Select value={String(data.tahun)} onValueChange={handleYearChange}>
            <SelectTrigger className="h-8 w-24 text-xs font-semibold">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {data.availableYears.map((yr) => (
                <SelectItem key={yr} value={String(yr)}>
                  {yr}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Main Story Card */}
      <div
        className={`relative w-full max-w-2xl min-h-[540px] sm:min-h-[580px] rounded-3xl overflow-hidden shadow-2xl border border-white/10 bg-gradient-to-br ${slideThemes[currentSlide]} text-white flex flex-col justify-between p-5 sm:p-8 transition-all duration-500`}
      >
        {/* Subtle decorative glow */}
        <div className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-white/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-indigo-400/10 blur-3xl" />

        {/* Progress Bars */}
        <div className="relative z-10 space-y-3">
          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: TOTAL_SLIDES }).map((_, idx) => (
              <button
                key={idx}
                type="button"
                aria-label={`Slide ${idx + 1}`}
                onClick={() => {
                  setCurrentSlide(idx);
                  setProgress(0);
                }}
                className="h-1.5 rounded-full bg-white/20 overflow-hidden cursor-pointer"
              >
                <div
                  className="h-full bg-white rounded-full transition-all duration-75"
                  style={{
                    width:
                      idx < currentSlide
                        ? "100%"
                        : idx === currentSlide
                        ? `${progress}%`
                        : "0%",
                  }}
                />
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between text-xs text-white/75">
            <div className="flex items-center gap-1.5 font-semibold tracking-wide">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>SIPADIN RECAP {data.tahun}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 transition-colors cursor-pointer"
                title={isPlaying ? "Jeda" : "Lanjutkan"}
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={handleRestart}
                className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 transition-colors cursor-pointer"
                title="Ulangi dari awal"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Slide Content */}
        <div className="relative z-10 flex-1 flex flex-col justify-center py-6">
          {/* SLIDE 0: INTRO */}
          {currentSlide === 0 && (
            <div className="space-y-5 text-center sm:text-left">
              <Badge className="bg-white/15 text-white border-white/20 hover:bg-white/20 text-xs px-3 py-1">
                {data.teamName}
              </Badge>
              <h1 className="text-4xl sm:text-6xl font-black tracking-tight leading-[1.05]">
                Kilas Balik
                <br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-pink-200 to-cyan-200">
                  SIPADIN {data.tahun}
                </span>
              </h1>
              <p className="text-sm sm:text-base text-white/75 max-w-md leading-relaxed">
                Mari lihat kembali seluruh capaian SPJ, kualitas kelengkapan dokumen,
                status pelunasan, hingga agenda presensi yang telah berjalan sepanjang tahun{" "}
                <strong className="text-white">{data.tahun}</strong>.
              </p>
              <div className="pt-2">
                <Button
                  type="button"
                  onClick={goNext}
                  className="bg-white text-slate-950 hover:bg-white/90 font-bold rounded-full px-6"
                >
                  Mulai Recap
                  <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              </div>
            </div>
          )}

          {/* SLIDE 1: TOTAL SPJ */}
          {currentSlide === 1 && (
            <div className="space-y-5">
              <div className="inline-flex items-center gap-2 text-cyan-300 text-xs font-bold uppercase tracking-widest">
                <FileText className="w-4 h-4" />
                Produktivitas SPJ
              </div>
              <div className="space-y-1">
                <p className="text-sm sm:text-base text-white/75">
                  Sepanjang tahun {data.tahun}, tim Anda telah membuat
                </p>
                <div className="text-6xl sm:text-7xl font-black tabular-nums tracking-tight">
                  {data.spj.total.toLocaleString("id-ID")}
                  <span className="text-2xl sm:text-3xl font-bold text-cyan-300 ml-2">SPJ</span>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-sm space-y-1">
                <p className="text-xs text-white/70">Total Nilai Pengeluaran Tercatat</p>
                <p className="text-xl sm:text-2xl font-extrabold tabular-nums text-white">
                  {formatRupiah(data.spj.totalNominal)}
                </p>
              </div>

              {data.spj.bulanTersibuk && (
                <p className="text-xs sm:text-sm text-white/80">
                  Bulan tersibuk Anda adalah{" "}
                  <strong className="text-cyan-200">{data.spj.bulanTersibuk.nama}</strong> dengan{" "}
                  <strong className="text-white">{data.spj.bulanTersibuk.count} SPJ</strong> dibuat.
                </p>
              )}
            </div>
          )}

          {/* SLIDE 2: KATEGORI SPJ TERBANYAK */}
          {currentSlide === 2 && (
            <div className="space-y-5">
              <div className="inline-flex items-center gap-2 text-pink-300 text-xs font-bold uppercase tracking-widest">
                <Trophy className="w-4 h-4" />
                Kategori SPJ Terbanyak
              </div>
              <div>
                <p className="text-sm text-white/75">Kategori yang paling mendominasi adalah</p>
                <h2 className="text-3xl sm:text-5xl font-black tracking-tight mt-1 text-pink-200">
                  {data.spj.topKategori && data.spj.topKategori.count > 0
                    ? data.spj.topKategori.label
                    : "Belum Ada SPJ"}
                </h2>
                {data.spj.topKategori && data.spj.topKategori.count > 0 && (
                  <p className="text-sm text-white/80 mt-1">
                    <strong>{data.spj.topKategori.count} SPJ</strong> ({data.spj.topKategori.percentage}% dari total)
                  </p>
                )}
              </div>

              <div className="space-y-2.5 pt-1">
                {data.spj.kategoriBreakdown.map((item) => (
                  <div key={item.jenis} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-white/90">{item.label}</span>
                      <span className="tabular-nums text-white/75">
                        {item.count} SPJ ({item.percentage}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-white/15 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-pink-400 to-fuchsia-300"
                        style={{ width: `${Math.max(item.count > 0 ? 6 : 0, item.percentage)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SLIDE 3: KUALITAS KELENGKAPAN DATA */}
          {currentSlide === 3 && (
            <div className="space-y-5">
              <div className="inline-flex items-center gap-2 text-emerald-300 text-xs font-bold uppercase tracking-widest">
                <FileCheck2 className="w-4 h-4" />
                Kualitas Kelengkapan Dokumen
              </div>

              <div className="flex items-end gap-3 flex-wrap">
                <div className="text-6xl sm:text-7xl font-black tabular-nums leading-none">
                  {data.spj.kelengkapanPersen}%
                </div>
                <Badge className="bg-emerald-400/20 text-emerald-200 border-emerald-300/30 mb-1.5 text-xs">
                  {qualityLabel}
                </Badge>
              </div>

              <p className="text-sm sm:text-base text-white/80 leading-relaxed">
                Sebanyak{" "}
                <strong className="text-white">{data.spj.denganDokumen} dari {data.spj.total} SPJ</strong>{" "}
                sudah dilengkapi tautan Google Drive atau file bukti dukung.
              </p>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="p-3.5 rounded-2xl bg-emerald-400/15 border border-emerald-300/25">
                  <div className="flex items-center gap-1.5 text-xs text-emerald-200">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Lengkap Dokumen
                  </div>
                  <div className="text-2xl font-black tabular-nums mt-1">
                    {data.spj.denganDokumen}
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl bg-white/10 border border-white/15">
                  <div className="flex items-center gap-1.5 text-xs text-white/75">
                    <AlertCircle className="w-3.5 h-3.5" />
                    Belum Ada Dokumen
                  </div>
                  <div className="text-2xl font-black tabular-nums mt-1">
                    {data.spj.tanpaDokumen}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SLIDE 4: STATUS PELUNASAN / BELUM LUNAS */}
          {currentSlide === 4 && (
            <div className="space-y-5">
              <div className="inline-flex items-center gap-2 text-amber-300 text-xs font-bold uppercase tracking-widest">
                <Clock3 className="w-4 h-4" />
                Status Pelunasan SPJ
              </div>

              <div>
                <p className="text-sm text-white/75">
                  SPJ yang belum ditandai lunas sampai saat ini
                </p>
                <div className="text-6xl sm:text-7xl font-black tabular-nums tracking-tight mt-1">
                  {data.spj.belumLunas.toLocaleString("id-ID")}
                  <span className="text-2xl sm:text-3xl font-bold text-amber-300 ml-2">SPJ</span>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-white/10 border border-white/15 space-y-1">
                <p className="text-xs text-white/70">Total Nominal Belum Ditandai Lunas</p>
                <p className="text-xl sm:text-2xl font-extrabold tabular-nums text-amber-200">
                  {formatRupiah(data.spj.nominalBelumLunas)}
                </p>
              </div>

              <p className="text-xs sm:text-sm text-white/80">
                Sementara itu, <strong className="text-white">{data.spj.lunas} SPJ</strong> (
                {data.spj.lunasPersen}%) sudah ditandai lunas.
              </p>
            </div>
          )}

          {/* SLIDE 5: AGENDA PRESENSI */}
          {currentSlide === 5 && (
            <div className="space-y-5">
              <div className="inline-flex items-center gap-2 text-sky-300 text-xs font-bold uppercase tracking-widest">
                <ClipboardCheck className="w-4 h-4" />
                Presensi Digital {data.tahun}
              </div>

              <div>
                <p className="text-sm text-white/75">Total agenda presensi yang dilaksanakan</p>
                <div className="text-6xl sm:text-7xl font-black tabular-nums tracking-tight mt-1">
                  {data.presensi.totalAgenda.toLocaleString("id-ID")}
                  <span className="text-2xl sm:text-3xl font-bold text-sky-300 ml-2">Agenda</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded-2xl bg-white/10 border border-white/15">
                  <p className="text-xs text-white/70">Kehadiran Tercatat</p>
                  <p className="text-2xl font-black tabular-nums mt-1 text-sky-200">
                    {data.presensi.totalKehadiran.toLocaleString("id-ID")}
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl bg-white/10 border border-white/15">
                  <p className="text-xs text-white/70">Naskah Dinas Dibuat</p>
                  <p className="text-2xl font-black tabular-nums mt-1 text-indigo-200">
                    {data.naskahDinas.total.toLocaleString("id-ID")}
                  </p>
                </div>
              </div>

              {data.presensi.agendaTeramai && data.presensi.agendaTeramai.jumlahHadir > 0 && (
                <p className="text-xs sm:text-sm text-white/80">
                  Agenda teramai:{" "}
                  <strong className="text-white">{data.presensi.agendaTeramai.namaKegiatan}</strong>{" "}
                  ({data.presensi.agendaTeramai.jumlahHadir} hadir).
                </p>
              )}
            </div>
          )}

          {/* SLIDE 6: FINALE SUMMARY CARD */}
          {currentSlide === 6 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] uppercase tracking-widest text-amber-300 font-bold">
                    Ringkasan Tahunan
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
                    SIPADIN Recap {data.tahun}
                  </h2>
                </div>
                <Badge className="bg-white/15 text-white border-white/20 text-[11px]">
                  {data.teamName}
                </Badge>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3 rounded-2xl bg-white/10 border border-white/15">
                  <p className="text-[11px] text-white/70">Total SPJ</p>
                  <p className="text-xl font-black tabular-nums">{data.spj.total} SPJ</p>
                  <p className="text-[10px] text-white/60 truncate">
                    {formatRupiah(data.spj.totalNominal)}
                  </p>
                </div>

                <div className="p-3 rounded-2xl bg-white/10 border border-white/15">
                  <p className="text-[11px] text-white/70">Kategori Terbanyak</p>
                  <p className="text-base font-black truncate mt-0.5">
                    {data.spj.topKategori && data.spj.topKategori.count > 0
                      ? data.spj.topKategori.label
                      : "-"}
                  </p>
                  <p className="text-[10px] text-white/60">
                    {data.spj.topKategori?.count || 0} SPJ
                  </p>
                </div>

                <div className="p-3 rounded-2xl bg-emerald-400/15 border border-emerald-300/25">
                  <p className="text-[11px] text-emerald-200">Kelengkapan Dokumen</p>
                  <p className="text-xl font-black tabular-nums">{data.spj.kelengkapanPersen}%</p>
                  <p className="text-[10px] text-emerald-100/75">
                    {data.spj.denganDokumen}/{data.spj.total} SPJ lengkap
                  </p>
                </div>

                <div className="p-3 rounded-2xl bg-amber-400/15 border border-amber-300/25">
                  <p className="text-[11px] text-amber-200">Belum Ditandai Lunas</p>
                  <p className="text-xl font-black tabular-nums">{data.spj.belumLunas} SPJ</p>
                  <p className="text-[10px] text-amber-100/75 truncate">
                    {formatRupiah(data.spj.nominalBelumLunas)}
                  </p>
                </div>

                <div className="col-span-2 p-3 rounded-2xl bg-sky-400/15 border border-sky-300/25 flex items-center justify-between">
                  <div>
                    <p className="text-[11px] text-sky-200">Agenda Presensi Dilaksanakan</p>
                    <p className="text-xl font-black tabular-nums">
                      {data.presensi.totalAgenda} Agenda
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] text-sky-200">Kehadiran Tercatat</p>
                    <p className="text-xl font-black tabular-nums">
                      {data.presensi.totalKehadiran.toLocaleString("id-ID")}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button
                  type="button"
                  onClick={handleCopySummary}
                  className="bg-white text-slate-950 hover:bg-white/90 font-bold text-xs gap-1.5"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  Salin Ringkasan
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleRestart}
                  className="border-white/25 bg-white/10 text-white hover:bg-white/20 text-xs gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Putar Ulang
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Navigation */}
        <div className="relative z-10 flex items-center justify-between pt-3 border-t border-white/10">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={goPrev}
            disabled={currentSlide === 0}
            className="text-white hover:bg-white/15 hover:text-white disabled:opacity-30 text-xs gap-1"
          >
            <ChevronLeft className="w-4 h-4" />
            Sebelumnya
          </Button>

          <span className="text-[11px] text-white/60 tabular-nums font-medium">
            {currentSlide + 1} / {TOTAL_SLIDES}
          </span>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={goNext}
            disabled={currentSlide === TOTAL_SLIDES - 1}
            className="text-white hover:bg-white/15 hover:text-white disabled:opacity-30 text-xs gap-1"
          >
            Lanjut
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
