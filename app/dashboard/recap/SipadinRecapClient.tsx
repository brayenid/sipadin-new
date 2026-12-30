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
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  ArrowLeft,
  Share2,
  Download,
  Globe2,
  Users,
  CheckCircle2,
  AlertCircle,
  Link2,
} from "lucide-react";
import { toast } from "sonner";
import {
  Icon3DSparklePrism,
  Icon3DDocumentStack,
  Icon3DTrophyCube,
  Icon3DShieldCheck,
  Icon3DClockCoin,
  Icon3DCalendarCheck,
} from "./Recap3DIcons";

function formatRupiah(nominal: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(nominal);
}

const SLIDE_DURATION_MS = 7000;
const TOTAL_SLIDES = 7;

export default function SipadinRecapClient({
  data,
  isPublic = false,
}: {
  data: SipadinRecapData;
  isPublic?: boolean;
}) {
  const router = useRouter();
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [progress, setProgress] = useState(0);
  const [downloading, setDownloading] = useState(false);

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

  const navigateWithParams = (nextTahun: number, nextScope: string) => {
    setCurrentSlide(0);
    setProgress(0);
    const params = new URLSearchParams();
    params.set("tahun", String(nextTahun));
    if (data.isSuperAdmin && nextScope) {
      params.set("scope", nextScope);
    }
    router.push(`/dashboard/recap?${params.toString()}`);
  };

  const handleYearChange = (val: string | null) => {
    if (!val) return;
    navigateWithParams(parseInt(val, 10), data.selectedScope);
  };

  const handleScopeChange = (val: string | null) => {
    if (!val) return;
    navigateWithParams(data.tahun, val);
  };

  const handleCopyPublicLink = async () => {
    if (typeof window === "undefined") return;
    const scopeSlug =
      data.selectedScope === "GLOBAL" ? "global" : encodeURIComponent(data.selectedScope);
    const url = `${window.location.origin}/p/recap/${data.tahun}/${scopeSlug}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link publik SIPADIN Recap disalin!");
    } catch {
      toast.error("Gagal menyalin link publik");
    }
  };

  const handleCopySummary = async () => {
    const text = [
      `SIPADIN RECAP ${data.tahun} — ${data.teamName}`,
      `• Total SPJ Dibuat: ${data.spj.total} SPJ (${formatRupiah(data.spj.totalNominal)})`,
      `• Kategori Terbanyak: ${data.spj.topKategori?.label || "-"} (${data.spj.topKategori?.count || 0} SPJ)`,
      `• Kelengkapan Dokumen: ${data.spj.denganDokumen}/${data.spj.total} SPJ (${data.spj.kelengkapanPersen}%)`,
      `• SPJ Belum Lunas: ${data.spj.belumLunas} SPJ (${formatRupiah(data.spj.nominalBelumLunas)})`,
      `• Agenda Presensi: ${data.presensi.totalAgenda} kegiatan (${data.presensi.totalKehadiran} kehadiran)`,
    ].join("\n");

    try {
      await navigator.clipboard.writeText(text);
      toast.success("Ringkasan teks disalin ke clipboard!");
    } catch {
      toast.error("Gagal menyalin ringkasan");
    }
  };

  const handleDownloadShareCard = async () => {
    setDownloading(true);
    try {
      if (document.fonts) {
        await document.fonts.ready;
      }

      const W = 1080;
      const H = 1350;
      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas tidak tersedia");

      const drawRoundedRect = (
        x: number,
        y: number,
        w: number,
        h: number,
        r: number,
        fill: string,
        stroke?: string
      ) => {
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, r);
        ctx.fillStyle = fill;
        ctx.fill();
        if (stroke) {
          ctx.strokeStyle = stroke;
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      };

      // Background white with soft top tint
      const bgGrad = ctx.createLinearGradient(0, 0, W, H);
      bgGrad.addColorStop(0, "#FFFFFF");
      bgGrad.addColorStop(0.55, "#F8FAFC");
      bgGrad.addColorStop(1, "#EEF2FF");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      // Decorative soft blobs
      ctx.beginPath();
      ctx.arc(960, 120, 220, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(99, 102, 241, 0.08)";
      ctx.fill();

      ctx.beginPath();
      ctx.arc(110, 1220, 240, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(14, 165, 233, 0.07)";
      ctx.fill();

      // Outer card frame
      drawRoundedRect(56, 56, W - 112, H - 112, 44, "#FFFFFF", "#E2E8F0");

      // Header badge
      drawRoundedRect(108, 112, 240, 44, 22, "#EEF2FF", "#C7D2FE");
      ctx.fillStyle = "#4338CA";
      ctx.font = "500 20px Outfit, system-ui, sans-serif";
      ctx.fillText(`SIPADIN RECAP ${data.tahun}`, 132, 141);

      // Title & Team
      ctx.fillStyle = "#0F172A";
      ctx.font = "600 58px Outfit, system-ui, sans-serif";
      ctx.fillText("Kilas Balik Tahunan", 108, 228);

      ctx.fillStyle = "#64748B";
      ctx.font = "400 28px Outfit, system-ui, sans-serif";
      ctx.fillText(data.teamName, 108, 274);

      // Divider
      ctx.strokeStyle = "#F1F5F9";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(108, 314);
      ctx.lineTo(W - 108, 314);
      ctx.stroke();

      // Stat Cards Grid (2x2 + 1 full-width)
      const colW = 416;
      const cardH = 225;
      const gap = 32;
      const startX = 108;
      const row1Y = 352;
      const row2Y = row1Y + cardH + gap;
      const row3Y = row2Y + cardH + gap;

      // 1. Total SPJ
      drawRoundedRect(startX, row1Y, colW, cardH, 28, "#F8FAFC", "#E2E8F0");
      ctx.fillStyle = "#64748B";
      ctx.font = "400 22px Outfit, system-ui, sans-serif";
      ctx.fillText("Total SPJ Dibuat", startX + 32, row1Y + 52);
      ctx.fillStyle = "#0F172A";
      ctx.font = "600 56px Outfit, system-ui, sans-serif";
      ctx.fillText(`${data.spj.total} SPJ`, startX + 32, row1Y + 126);
      ctx.fillStyle = "#0284C7";
      ctx.font = "500 22px Outfit, system-ui, sans-serif";
      ctx.fillText(formatRupiah(data.spj.totalNominal), startX + 32, row1Y + 178);

      // 2. Kategori Terbanyak
      drawRoundedRect(startX + colW + gap, row1Y, colW, cardH, 28, "#FAF5FF", "#E9D5FF");
      ctx.fillStyle = "#7E22CE";
      ctx.font = "400 22px Outfit, system-ui, sans-serif";
      ctx.fillText("Kategori Terbanyak", startX + colW + gap + 32, row1Y + 52);
      ctx.fillStyle = "#0F172A";
      ctx.font = "600 36px Outfit, system-ui, sans-serif";
      const topKatLabel =
        data.spj.topKategori && data.spj.topKategori.count > 0
          ? data.spj.topKategori.label
          : "-";
      ctx.fillText(topKatLabel, startX + colW + gap + 32, row1Y + 118);
      ctx.fillStyle = "#6B21A8";
      ctx.font = "400 22px Outfit, system-ui, sans-serif";
      ctx.fillText(
        `${data.spj.topKategori?.count || 0} SPJ (${data.spj.topKategori?.percentage || 0}%)`,
        startX + colW + gap + 32,
        row1Y + 172
      );

      // 3. Kelengkapan Dokumen
      drawRoundedRect(startX, row2Y, colW, cardH, 28, "#ECFDF5", "#A7F3D0");
      ctx.fillStyle = "#047857";
      ctx.font = "400 22px Outfit, system-ui, sans-serif";
      ctx.fillText("Kelengkapan Dokumen", startX + 32, row2Y + 52);
      ctx.fillStyle = "#0F172A";
      ctx.font = "600 56px Outfit, system-ui, sans-serif";
      ctx.fillText(`${data.spj.kelengkapanPersen}%`, startX + 32, row2Y + 126);
      ctx.fillStyle = "#065F46";
      ctx.font = "400 22px Outfit, system-ui, sans-serif";
      ctx.fillText(
        `${data.spj.denganDokumen} dari ${data.spj.total} SPJ lengkap`,
        startX + 32,
        row2Y + 178
      );

      // 4. Belum Ditandai Lunas
      drawRoundedRect(startX + colW + gap, row2Y, colW, cardH, 28, "#FFFBEB", "#FDE68A");
      ctx.fillStyle = "#B45309";
      ctx.font = "400 22px Outfit, system-ui, sans-serif";
      ctx.fillText("Belum Ditandai Lunas", startX + colW + gap + 32, row2Y + 52);
      ctx.fillStyle = "#0F172A";
      ctx.font = "600 56px Outfit, system-ui, sans-serif";
      ctx.fillText(`${data.spj.belumLunas} SPJ`, startX + colW + gap + 32, row2Y + 126);
      ctx.fillStyle = "#92400E";
      ctx.font = "400 22px Outfit, system-ui, sans-serif";
      ctx.fillText(
        formatRupiah(data.spj.nominalBelumLunas),
        startX + colW + gap + 32,
        row2Y + 178
      );

      // 5. Agenda Presensi (Full Width)
      drawRoundedRect(startX, row3Y, colW * 2 + gap, 210, 28, "#F0F9FF", "#BAE6FD");
      ctx.fillStyle = "#0369A1";
      ctx.font = "400 22px Outfit, system-ui, sans-serif";
      ctx.fillText(`Agenda Presensi Tahun ${data.tahun}`, startX + 36, row3Y + 56);

      ctx.fillStyle = "#0F172A";
      ctx.font = "600 52px Outfit, system-ui, sans-serif";
      ctx.fillText(`${data.presensi.totalAgenda} Agenda`, startX + 36, row3Y + 132);

      ctx.fillStyle = "#0369A1";
      ctx.font = "400 22px Outfit, system-ui, sans-serif";
      ctx.fillText("Kehadiran Tercatat", startX + 490, row3Y + 56);
      ctx.fillStyle = "#0F172A";
      ctx.font = "600 52px Outfit, system-ui, sans-serif";
      ctx.fillText(
        `${data.presensi.totalKehadiran.toLocaleString("id-ID")}`,
        startX + 490,
        row3Y + 132
      );

      ctx.fillStyle = "#64748B";
      ctx.font = "400 20px Outfit, system-ui, sans-serif";
      ctx.fillText(
        `Naskah Dinas: ${data.naskahDinas.total} dokumen`,
        startX + 36,
        row3Y + 178
      );

      // Footer
      ctx.fillStyle = "#94A3B8";
      ctx.font = "400 20px Outfit, system-ui, sans-serif";
      ctx.fillText("Generated by SIPADIN — Sistem Informasi Perjalanan Dinas & Presensi", 108, H - 108);

      const url = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = url;
      const safeName = data.teamName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      a.download = `sipadin-recap-${data.tahun}-${safeName}.png`;
      a.click();
      toast.success("Kartu SIPADIN Recap (PNG) berhasil diunduh!");
    } catch {
      toast.error("Gagal membuat kartu PNG");
    } finally {
      setDownloading(false);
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

  const slideAccents = [
    "bg-indigo-600",
    "bg-sky-600",
    "bg-purple-600",
    "bg-emerald-600",
    "bg-amber-500",
    "bg-blue-600",
    "bg-slate-800",
  ];

  const qualityLabel =
    data.spj.kelengkapanPersen >= 90
      ? "Sangat Baik"
      : data.spj.kelengkapanPersen >= 70
      ? "Baik"
      : data.spj.kelengkapanPersen >= 40
      ? "Perlu Ditingkatkan"
      : "Perlu Perhatian";

  return (
    <div
      className={`${
        isPublic ? "min-h-[100dvh] p-2.5 sm:p-6" : "min-h-[calc(100vh-4rem)] p-2.5 sm:p-6"
      } flex flex-col items-center justify-center bg-slate-50/70`}
    >
      {/* Top Controls Bar */}
      {!isPublic && (
      <div className="w-full max-w-2xl flex flex-nowrap items-center justify-between gap-2 mb-3">
        <Link href="/dashboard" className="shrink-0">
          <Button variant="ghost" size="sm" className="gap-1.5 text-xs font-normal text-slate-600 px-2 sm:px-3">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Dashboard</span>
          </Button>
        </Link>

        <div className="flex flex-nowrap items-center gap-1.5 sm:gap-2 min-w-0">
          {data.isSuperAdmin && (
            <Select value={data.selectedScope} onValueChange={handleScopeChange}>
              <SelectTrigger className="h-8 w-[145px] sm:w-[210px] text-xs font-medium bg-white border-slate-200 min-w-0">
                <div className="flex items-center gap-1.5 truncate">
                  {data.selectedScope === "GLOBAL" ? (
                    <Globe2 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                  ) : (
                    <Users className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  )}
                  <SelectValue />
                </div>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="GLOBAL">Global (Seluruh Akun)</SelectItem>
                {data.teams.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          <Select value={String(data.tahun)} onValueChange={handleYearChange}>
            <SelectTrigger className="h-8 w-[74px] sm:w-24 shrink-0 text-xs font-medium bg-white border-slate-200">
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

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleCopyPublicLink}
            className="h-8 px-2.5 text-xs font-medium bg-white border-slate-200 text-slate-700 shrink-0 gap-1"
            title="Salin Link Publik"
          >
            <Link2 className="w-3.5 h-3.5 text-indigo-600" />
            <span className="hidden sm:inline">Share Link</span>
          </Button>
        </div>
      </div>
      )}

      {/* Main White-Dominant Story Card */}
      <div
        className={`relative w-full max-w-2xl ${
          isPublic ? "min-h-[calc(100dvh-1.25rem)] sm:min-h-[580px]" : "min-h-[520px] sm:min-h-[580px]"
        } rounded-2xl sm:rounded-3xl overflow-hidden shadow-lg shadow-slate-200/70 border border-slate-200/90 bg-white text-slate-900 flex flex-col justify-between p-4 sm:p-8 transition-all duration-300`}
      >
        {/* Subtle top-right pastel wash */}
        <div className="pointer-events-none absolute -top-24 -right-24 w-64 h-64 rounded-full bg-indigo-50 blur-3xl opacity-80" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 w-64 h-64 rounded-full bg-sky-50 blur-3xl opacity-80" />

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
                className="h-1.5 rounded-full bg-slate-100 overflow-hidden cursor-pointer"
              >
                <div
                  className={`h-full rounded-full transition-all duration-75 ${slideAccents[currentSlide]}`}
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

          <div className="flex items-center justify-between text-xs text-slate-500">
            <div className="flex items-center gap-2 font-medium tracking-wide">
              <span className="text-slate-900">SIPADIN Recap {data.tahun}</span>
              <span className="text-slate-300">•</span>
              <span className="truncate max-w-[180px] sm:max-w-[280px]">{data.teamName}</span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                className="p-1.5 rounded-full bg-slate-100 hover:bg-slate-200/80 text-slate-600 transition-colors cursor-pointer"
                title={isPlaying ? "Jeda" : "Lanjutkan"}
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={handleRestart}
                className="p-1.5 rounded-full bg-slate-100 hover:bg-slate-200/80 text-slate-600 transition-colors cursor-pointer"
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
            <div className="space-y-5">
              <Icon3DSparklePrism className="w-18 h-18" />
              <div className="space-y-2">
                <Badge
                  variant="secondary"
                  className="bg-indigo-50 text-indigo-700 border border-indigo-100 font-medium text-xs px-3 py-0.5"
                >
                  {data.teamName}
                </Badge>
                <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-slate-900 leading-[1.12]">
                  Kilas Balik
                  <br />
                  <span className="text-indigo-600">SIPADIN {data.tahun}</span>
                </h1>
              </div>
              <p className="text-sm sm:text-base font-normal text-slate-500 max-w-md leading-relaxed">
                Ringkasan capaian SPJ, kelengkapan dokumen, status pelunasan, serta pelaksanaan
                presensi digital sepanjang tahun <span className="text-slate-800 font-medium">{data.tahun}</span>.
              </p>
              <div className="pt-1 flex items-center gap-2.5">
                <Button
                  type="button"
                  onClick={goNext}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-full px-6"
                >
                  Mulai Recap
                  <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setCurrentSlide(TOTAL_SLIDES - 1);
                    setIsPlaying(false);
                    setProgress(100);
                  }}
                  className="rounded-full text-xs font-medium border-slate-200 text-slate-600"
                >
                  Langsung ke 1-Card
                </Button>
              </div>
            </div>
          )}

          {/* SLIDE 1: TOTAL SPJ */}
          {currentSlide === 1 && (
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs font-medium uppercase tracking-wider text-sky-600">
                    Produktivitas SPJ
                  </p>
                  <p className="text-sm text-slate-500">
                    Sepanjang tahun {data.tahun}, tercatat sebanyak
                  </p>
                  <div className="text-5xl sm:text-6xl font-semibold tabular-nums tracking-tight text-slate-900 pt-1">
                    {data.spj.total.toLocaleString("id-ID")}
                    <span className="text-2xl font-normal text-sky-600 ml-2">SPJ</span>
                  </div>
                </div>
                <Icon3DDocumentStack className="w-18 h-18 shrink-0" />
              </div>

              <div className="p-4 rounded-2xl bg-sky-50/70 border border-sky-100 space-y-1">
                <p className="text-xs text-sky-700/80 font-normal">Total Nilai Pengeluaran Tercatat</p>
                <p className="text-2xl font-semibold tabular-nums text-slate-900">
                  {formatRupiah(data.spj.totalNominal)}
                </p>
              </div>

              {data.spj.bulanTersibuk && (
                <p className="text-xs sm:text-sm text-slate-500">
                  Bulan tersibuk adalah{" "}
                  <span className="font-medium text-slate-800">{data.spj.bulanTersibuk.nama}</span>{" "}
                  dengan <span className="font-medium text-slate-800">{data.spj.bulanTersibuk.count} SPJ</span>.
                </p>
              )}
            </div>
          )}

          {/* SLIDE 2: KATEGORI SPJ TERBANYAK */}
          {currentSlide === 2 && (
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs font-medium uppercase tracking-wider text-purple-600">
                    Kategori SPJ Terbanyak
                  </p>
                  <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900">
                    {data.spj.topKategori && data.spj.topKategori.count > 0
                      ? data.spj.topKategori.label
                      : "Belum Ada SPJ"}
                  </h2>
                  {data.spj.topKategori && data.spj.topKategori.count > 0 && (
                    <p className="text-sm text-slate-500">
                      <span className="font-medium text-purple-700">{data.spj.topKategori.count} SPJ</span>{" "}
                      ({data.spj.topKategori.percentage}% dari seluruh SPJ)
                    </p>
                  )}
                </div>
                <Icon3DTrophyCube className="w-18 h-18 shrink-0" />
              </div>

              <div className="space-y-3 pt-1">
                {data.spj.kategoriBreakdown.map((item) => (
                  <div key={item.jenis} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">{item.label}</span>
                      <span className="tabular-nums text-slate-500">
                        {item.count} SPJ ({item.percentage}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-purple-500"
                        style={{ width: `${Math.max(item.count > 0 ? 5 : 0, item.percentage)}%` }}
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
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs font-medium uppercase tracking-wider text-emerald-600">
                    Kualitas Kelengkapan Dokumen
                  </p>
                  <div className="flex items-end gap-2.5 flex-wrap pt-1">
                    <span className="text-5xl sm:text-6xl font-semibold tabular-nums leading-none text-slate-900">
                      {data.spj.kelengkapanPersen}%
                    </span>
                    <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium mb-1 text-xs">
                      {qualityLabel}
                    </Badge>
                  </div>
                </div>
                <Icon3DShieldCheck className="w-18 h-18 shrink-0" />
              </div>

              <p className="text-sm text-slate-500 leading-relaxed">
                Sebanyak{" "}
                <span className="font-medium text-slate-800">
                  {data.spj.denganDokumen} dari {data.spj.total} SPJ
                </span>{" "}
                sudah dilengkapi tautan Google Drive atau file bukti dukung.
              </p>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-100">
                  <div className="flex items-center gap-1.5 text-xs text-emerald-700 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Lengkap Dokumen
                  </div>
                  <div className="text-2xl font-semibold tabular-nums text-slate-900 mt-1">
                    {data.spj.denganDokumen}
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                    <AlertCircle className="w-3.5 h-3.5" />
                    Belum Ada Dokumen
                  </div>
                  <div className="text-2xl font-semibold tabular-nums text-slate-900 mt-1">
                    {data.spj.tanpaDokumen}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SLIDE 4: STATUS PELUNASAN / BELUM LUNAS */}
          {currentSlide === 4 && (
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs font-medium uppercase tracking-wider text-amber-600">
                    Status Pelunasan SPJ
                  </p>
                  <p className="text-sm text-slate-500">
                    SPJ yang belum ditandai lunas sampai saat ini
                  </p>
                  <div className="text-5xl sm:text-6xl font-semibold tabular-nums tracking-tight text-slate-900 pt-1">
                    {data.spj.belumLunas.toLocaleString("id-ID")}
                    <span className="text-2xl font-normal text-amber-600 ml-2">SPJ</span>
                  </div>
                </div>
                <Icon3DClockCoin className="w-18 h-18 shrink-0" />
              </div>

              <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-100 space-y-1">
                <p className="text-xs text-amber-800/80 font-normal">Total Nominal Belum Lunas</p>
                <p className="text-2xl font-semibold tabular-nums text-slate-900">
                  {formatRupiah(data.spj.nominalBelumLunas)}
                </p>
              </div>

              <p className="text-xs sm:text-sm text-slate-500">
                Sementara itu,{" "}
                <span className="font-medium text-slate-800">{data.spj.lunas} SPJ</span> (
                {data.spj.lunasPersen}%) sudah ditandai lunas.
              </p>
            </div>
          )}

          {/* SLIDE 5: AGENDA PRESENSI */}
          {currentSlide === 5 && (
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs font-medium uppercase tracking-wider text-blue-600">
                    Presensi Digital {data.tahun}
                  </p>
                  <p className="text-sm text-slate-500">Total agenda presensi yang dilaksanakan</p>
                  <div className="text-5xl sm:text-6xl font-semibold tabular-nums tracking-tight text-slate-900 pt-1">
                    {data.presensi.totalAgenda.toLocaleString("id-ID")}
                    <span className="text-2xl font-normal text-blue-600 ml-2">Agenda</span>
                  </div>
                </div>
                <Icon3DCalendarCheck className="w-18 h-18 shrink-0" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded-2xl bg-blue-50/70 border border-blue-100">
                  <p className="text-xs text-blue-700/80 font-normal">Kehadiran Tercatat</p>
                  <p className="text-2xl font-semibold tabular-nums text-slate-900 mt-1">
                    {data.presensi.totalKehadiran.toLocaleString("id-ID")}
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                  <p className="text-xs text-slate-500 font-normal">Naskah Dinas Dibuat</p>
                  <p className="text-2xl font-semibold tabular-nums text-slate-900 mt-1">
                    {data.naskahDinas.total.toLocaleString("id-ID")}
                  </p>
                </div>
              </div>

              {data.presensi.agendaTeramai && data.presensi.agendaTeramai.jumlahHadir > 0 && (
                <p className="text-xs sm:text-sm text-slate-500">
                  Agenda teramai:{" "}
                  <span className="font-medium text-slate-800">
                    {data.presensi.agendaTeramai.namaKegiatan}
                  </span>{" "}
                  ({data.presensi.agendaTeramai.jumlahHadir} hadir).
                </p>
              )}
            </div>
          )}

          {/* SLIDE 6: FINALE SHAREABLE 1-CARD SUMMARY */}
          {currentSlide === 6 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-indigo-600 font-medium">
                    Ringkasan 1 Kartu
                  </p>
                  <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
                    SIPADIN Recap {data.tahun}
                  </h2>
                </div>
                <Badge
                  variant="secondary"
                  className="bg-slate-100 text-slate-700 border border-slate-200 font-normal text-[11px]"
                >
                  {data.teamName}
                </Badge>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80">
                  <p className="text-[11px] text-slate-500">Total SPJ</p>
                  <p className="text-xl font-semibold tabular-nums text-slate-900">
                    {data.spj.total} SPJ
                  </p>
                  <p className="text-[11px] text-sky-700 truncate">
                    {formatRupiah(data.spj.totalNominal)}
                  </p>
                </div>

                <div className="p-3 rounded-2xl bg-purple-50/60 border border-purple-100">
                  <p className="text-[11px] text-purple-700">Kategori Terbanyak</p>
                  <p className="text-base font-semibold truncate text-slate-900 mt-0.5">
                    {data.spj.topKategori && data.spj.topKategori.count > 0
                      ? data.spj.topKategori.label
                      : "-"}
                  </p>
                  <p className="text-[11px] text-purple-700/80">
                    {data.spj.topKategori?.count || 0} SPJ ({data.spj.topKategori?.percentage || 0}%)
                  </p>
                </div>

                <div className="p-3 rounded-2xl bg-emerald-50/60 border border-emerald-100">
                  <p className="text-[11px] text-emerald-700">Kelengkapan Dokumen</p>
                  <p className="text-xl font-semibold tabular-nums text-slate-900">
                    {data.spj.kelengkapanPersen}%
                  </p>
                  <p className="text-[11px] text-emerald-700/80">
                    {data.spj.denganDokumen}/{data.spj.total} SPJ lengkap
                  </p>
                </div>

                <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-100">
                  <p className="text-[11px] text-amber-700">Belum Ditandai Lunas</p>
                  <p className="text-xl font-semibold tabular-nums text-slate-900">
                    {data.spj.belumLunas} SPJ
                  </p>
                  <p className="text-[11px] text-amber-700/80 truncate">
                    {formatRupiah(data.spj.nominalBelumLunas)}
                  </p>
                </div>

                <div className="col-span-2 p-3 rounded-2xl bg-sky-50/70 border border-sky-100 flex items-center justify-between">
                  <div>
                    <p className="text-[11px] text-sky-700">Agenda Presensi Dilaksanakan</p>
                    <p className="text-xl font-semibold tabular-nums text-slate-900">
                      {data.presensi.totalAgenda} Agenda
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] text-sky-700">Kehadiran Tercatat</p>
                    <p className="text-xl font-semibold tabular-nums text-slate-900">
                      {data.presensi.totalKehadiran.toLocaleString("id-ID")}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button
                  type="button"
                  onClick={handleDownloadShareCard}
                  disabled={downloading}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs gap-1.5 rounded-full px-4"
                >
                  <Download className="w-3.5 h-3.5" />
                  {downloading ? "Menyiapkan Kartu..." : "Unduh 1 Card (PNG)"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCopyPublicLink}
                  className="border-slate-200 text-slate-700 hover:bg-slate-50 font-medium text-xs gap-1.5 rounded-full px-4"
                >
                  <Link2 className="w-3.5 h-3.5 text-indigo-600" />
                  Salin Link
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCopySummary}
                  className="border-slate-200 text-slate-700 hover:bg-slate-50 font-medium text-xs gap-1.5 rounded-full px-4"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  Salin Teks
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={handleRestart}
                  className="text-slate-500 hover:text-slate-800 font-normal text-xs gap-1.5 rounded-full"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Putar Ulang
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Navigation */}
        <div className="relative z-10 flex items-center justify-between pt-3 border-t border-slate-100">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={goPrev}
            disabled={currentSlide === 0}
            className="text-slate-600 hover:bg-slate-100 disabled:opacity-30 text-xs font-normal gap-1"
          >
            <ChevronLeft className="w-4 h-4" />
            Sebelumnya
          </Button>

          <span className="text-[11px] text-slate-400 tabular-nums font-normal">
            {currentSlide + 1} / {TOTAL_SLIDES}
          </span>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={goNext}
            disabled={currentSlide === TOTAL_SLIDES - 1}
            className="text-slate-600 hover:bg-slate-100 disabled:opacity-30 text-xs font-normal gap-1"
          >
            Lanjut
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
