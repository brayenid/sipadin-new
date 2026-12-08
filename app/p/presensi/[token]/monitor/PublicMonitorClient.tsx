"use client";

import React, { useState, useTransition } from "react";
import { getPublicAgendaMonitorData } from "@/app/actions/absensi";
import { formatWita } from "@/lib/date-utils";
import {
  Building2,
  Calendar,
  Clock,
  MapPin,
  Users,
  Search,
  RefreshCw,
  Camera,
  ExternalLink,
  CheckCircle2,
} from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SectionCard, CompactSelect, StatusBadge, EmptyState } from "@/components/shared";

interface MonitorData {
  agenda: {
    id: string;
    publicToken: string | null;
    namaKegiatan: string;
    hari: string | null;
    tanggal: string | null;
    waktu: string | null;
    tempat: string | null;
    deskripsi: string | null;
    targetPeserta: string | null;
    targetKategori: string | null;
    status: string;
    isPublicActive: boolean;
    waktuBukaAbsen: string | null;
    waktuTutupAbsen: string | null;
    enableCheckOut: boolean;
    waktuBukaPulang: string | null;
    waktuTutupPulang: string | null;
    isRecurring: boolean;
    recurringDays: string[] | null;
    recurringWeeks: number[] | null;
    recurringJamBuka: string | null;
    recurringJamTutup: string | null;
    kategori: string | null;
    picNama: string | null;
    picJabatan: string | null;
  };
  sesi: {
    id: string | null;
    tanggalSesi: string | null;
  };
  stats: {
    total: number;
    hadir: number;
    mewakili: number;
    izin: number;
    tidakHadir: number;
    totalMengisi: number;
    persentase: number;
  };
  peserta: {
    id: string;
    urutan: number;
    nama: string;
    nip: string | null;
    jabatan: string;
    instansi: string;
    eselon: string | null;
    status: string;
    namaPerwakilan: string | null;
    jabatanPerwakilan: string | null;
    keterangan: string | null;
    waktuInput: string | null;
    waktuPulang: string | null;
    isSelfInput: boolean;
    isNonUndangan: boolean;
    fotoUrl: string | null;
    fotoPulangUrl: string | null;
    lokasiText: string | null;
    distanceMeters: number | null;
    isInsideRadius: boolean | null;
    hasFoto: boolean;
    hasFotoPulang: boolean;
  }[];
  lastUpdated: string;
}

export default function PublicMonitorClient({
  initialData,
}: {
  token: string;
  initialData: MonitorData;
}) {
  const PAGE_STEP = 25;
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_STEP);
  const [data, setData] = useState<MonitorData>(initialData);
  const [isPending, startTransition] = useTransition();
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("ALL");
  const [selectedPhoto, setSelectedPhoto] = useState<{
    url: string;
    title: string;
    nama: string;
    waktu?: string | null;
  } | null>(null);

  // Manual Refresh Handler
  const handleRefresh = () => {
    startTransition(async () => {
      try {
        const freshData = await getPublicAgendaMonitorData(data.agenda.id);
        setData(freshData);
        toast.success("Data presensi diperbarui");
      } catch (err: any) {
        toast.error(err.message || "Gagal memuat ulang data presensi.");
      }
    });
  };

  // Filter Peserta
  const filteredPeserta = data.peserta.filter((p) => {
    const q = searchQuery.toLowerCase().trim();
    const matchQuery =
      !q ||
      p.nama.toLowerCase().includes(q) ||
      (p.nip && p.nip.toLowerCase().includes(q)) ||
      p.jabatan.toLowerCase().includes(q) ||
      p.instansi.toLowerCase().includes(q) ||
      (p.namaPerwakilan && p.namaPerwakilan.toLowerCase().includes(q)) ||
      (p.keterangan && p.keterangan.toLowerCase().includes(q));

    const matchStatus =
      filterStatus === "ALL"
        ? true
        : filterStatus === "HADIR"
        ? p.status === "HADIR"
        : filterStatus === "MEWAKILI"
        ? p.status === "MEWAKILI"
        : filterStatus === "IZIN"
        ? p.status === "IZIN"
        : p.status === "TIDAK_HADIR";

    return matchQuery && matchStatus;
  });

  const displayedPeserta = filteredPeserta.slice(0, visibleCount);
  const hasMore = visibleCount < filteredPeserta.length;
  const remainingCount = filteredPeserta.length - visibleCount;

  const formattedLastUpdated = formatWita(data.lastUpdated, "HH:mm:ss");

  return (
    <div className="min-h-screen bg-background text-foreground pb-24 sm:pb-12 font-sans text-xs">
      {/* Top Header */}
      <header className="bg-card/95 backdrop-blur border-b border-border/60 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-13 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/sipadin.png"
              alt="SIPADIN"
              className="h-6 w-auto object-contain shrink-0"
            />
            <div className="min-w-0 border-l border-border/70 pl-2.5">
              <span className="text-[11px] font-semibold text-muted-foreground block leading-tight">
                Live Monitor
              </span>
              <p className="text-xs font-medium text-foreground truncate max-w-[180px] sm:max-w-md leading-tight">
                {data.agenda.namaKegiatan}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleRefresh}
              disabled={isPending}
              className="hidden sm:inline-flex"
            >
              <RefreshCw className={`size-3.5 ${isPending ? "animate-spin" : ""}`} />
              <span>{isPending ? "Memuat..." : "Segarkan"}</span>
              <span className="text-[10px] text-muted-foreground tabular-nums">({formattedLastUpdated})</span>
            </Button>

            <Link
              href={
                data.agenda.publicToken
                  ? `/p/presensi/${data.agenda.publicToken}`
                  : `/p/presensi/${data.agenda.id}`
              }
              target="_blank"
            >
              <Button type="button" size="sm">
                <span>Presensi</span>
                <ExternalLink className="size-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-3 sm:px-6 py-4 space-y-3.5">
        {/* Info & Stats Bar */}
        <SectionCard contentClassName="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/60 pb-3">
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-bold text-foreground leading-snug">
                {data.agenda.namaKegiatan}
              </h1>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground mt-1">
                {data.agenda.tanggal && (
                  <span className="flex items-center gap-1">
                    <Calendar className="size-3.5 shrink-0" />
                    {data.agenda.hari ? `${data.agenda.hari}, ` : ""}
                    {formatWita(data.agenda.tanggal, "dd MMMM yyyy")}
                  </span>
                )}
                {data.agenda.waktu && (
                  <span className="flex items-center gap-1">
                    <Clock className="size-3.5 shrink-0" />
                    {data.agenda.waktu}
                  </span>
                )}
                {data.agenda.tempat && (
                  <span className="flex items-center gap-1">
                    <MapPin className="size-3.5 shrink-0" />
                    {data.agenda.tempat}
                  </span>
                )}
              </div>
            </div>

            <StatusBadge tone="primary" className="self-start sm:self-center tabular-nums">
              Partisipasi {data.stats.persentase}% ({data.stats.totalMengisi}/{data.stats.total})
            </StatusBadge>
          </div>

          {/* Divided Stat Strip */}
          <div className="flex flex-wrap items-center divide-x divide-border/70 text-xs">
            {[
              { label: "Total", value: data.stats.total },
              { label: "Hadir", value: data.stats.hadir },
              { label: "Mewakili", value: data.stats.mewakili },
              { label: "Izin", value: data.stats.izin },
              { label: "Belum", value: data.stats.tidakHadir },
            ].map((stat, idx) => (
              <div
                key={stat.label}
                className={`flex items-center gap-1.5 tabular-nums ${
                  idx === 0 ? "pr-3" : "px-3"
                }`}
              >
                <span className="text-muted-foreground">{stat.label}</span>
                <span className="font-semibold text-foreground">{stat.value}</span>
              </div>
            ))}
          </div>
        </SectionCard>

        {/* Filter & Search Bar (Unified h-9) */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
          <div className="relative flex-1 max-w-sm">
            <Search className="size-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            <Input
              type="text"
              placeholder="Cari nama, jabatan, atau OPD..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 h-9 text-xs bg-card"
            />
          </div>

          <CompactSelect
            aria-label="Filter status kehadiran"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            options={[
              { value: "ALL", label: `Semua (${data.stats.total})` },
              { value: "HADIR", label: `Hadir (${data.stats.hadir})` },
              { value: "MEWAKILI", label: `Mewakili (${data.stats.mewakili})` },
              { value: "IZIN", label: `Izin (${data.stats.izin})` },
              { value: "TIDAK_HADIR", label: `Belum (${data.stats.tidakHadir})` },
            ]}
          />
        </div>

        {/* Table Container */}
        <div className="surface-card rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full table-fixed text-left border-collapse">
              <thead className="bg-muted/40 border-b border-border/70 text-muted-foreground font-semibold text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="w-10 py-2.5 px-3 text-center">No</th>
                  <th className="py-2.5 px-3">Pegawai &amp; OPD</th>
                  <th className="w-28 py-2.5 px-3 text-center">Status</th>
                  <th className="w-52 py-2.5 px-3">Perwakilan / Alasan</th>
                  <th className="w-36 py-2.5 px-3 text-center">Bukti &amp; Waktu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {displayedPeserta.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-400">
                      Tidak ada peserta yang cocok dengan pencarian.
                    </td>
                  </tr>
                ) : (
                  displayedPeserta.map((p, idx) => {
                    const isHadir = p.status === "HADIR";
                    const isMewakili = p.status === "MEWAKILI";
                    const isIzin = p.status === "IZIN";
                    const isTidakHadir = p.status === "TIDAK_HADIR";

                    return (
                      <tr
                        key={p.id}
                        className={`transition-colors ${
                          isHadir
                            ? "bg-emerald-50/20 hover:bg-emerald-50/40"
                            : isMewakili
                            ? "bg-blue-50/20 hover:bg-amber-50/40"
                            : isIzin
                            ? "bg-amber-50/20 hover:bg-amber-50/40"
                            : "hover:bg-slate-50/60"
                        }`}
                      >
                        {/* No */}
                        <td className="py-2.5 px-3 text-center text-slate-500 font-medium">
                          {idx + 1}
                        </td>

                        {/* Pegawai & OPD */}
                        <td className="py-2.5 px-3">
                          <div className="font-bold text-slate-900 flex items-center gap-1.5 flex-wrap">
                            <span>{p.nama}</span>
                            {p.isNonUndangan && (
                              <span className="px-1.5 py-0.2 bg-purple-50 text-purple-700 text-[9px] font-bold rounded border border-purple-200">
                                Non-Undangan
                              </span>
                            )}
                            {p.isSelfInput && (
                              <span className="px-1.5 py-0.2 bg-indigo-50 text-indigo-700 text-[9px] font-bold rounded border border-indigo-200">
                                Mandiri
                              </span>
                            )}
                          </div>
                          <div className="text-slate-600 text-[11px] mt-0.5 leading-snug">
                            {p.jabatan}
                            {p.nip && <span className="text-slate-400 font-mono"> • NIP. {p.nip}</span>}
                          </div>
                          <div className="text-indigo-700 font-semibold text-[11px] mt-0.5 flex items-center gap-1">
                            <Building2 className="w-3 h-3 text-indigo-500 shrink-0" />
                            <span>{p.instansi}</span>
                          </div>
                        </td>

                        {/* Status Kehadiran (Clean native badge) */}
                        <td className="py-2.5 px-3 text-center">
                          {isHadir && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              Hadir
                            </span>
                          )}
                          {isMewakili && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold bg-blue-50 text-blue-800 border border-blue-200">
                              <Users className="w-3 h-3 text-blue-600" />
                              Mewakili
                            </span>
                          )}
                          {isIzin && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                              Izin / Dinas Luar
                            </span>
                          )}
                          {isTidakHadir && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-slate-100 text-slate-500 border border-slate-200">
                              Tidak Hadir
                            </span>
                          )}
                        </td>

                        {/* Data Perwakilan / Alasan */}
                        <td className="py-2.5 px-3">
                          {isMewakili ? (
                            <div className="p-2 bg-blue-50/80 rounded-md border border-blue-200/80 text-[11px] space-y-0.5">
                              <p className="font-bold text-slate-900">{p.namaPerwakilan || "-"}</p>
                              {p.jabatanPerwakilan && (
                                <p className="text-slate-600 text-[10.5px]">{p.jabatanPerwakilan}</p>
                              )}
                            </div>
                          ) : isIzin ? (
                            <div className="p-1.5 bg-amber-50/80 rounded-md border border-amber-200/80 text-[11px] text-amber-900">
                              <span className="font-semibold text-[10px] text-amber-700 block uppercase">Alasan:</span>
                              <span className="italic text-slate-800">&ldquo;{p.keterangan || "Izin"}&rdquo;</span>
                            </div>
                          ) : isHadir && p.keterangan ? (
                            <span className="text-[11px] text-slate-600 italic">
                              Catatan: {p.keterangan}
                            </span>
                          ) : (
                            <span className="text-slate-300 font-mono text-center block">-</span>
                          )}
                        </td>

                        {/* Bukti & Waktu Presensi */}
                        <td className="py-2.5 px-3 text-center">
                          {p.waktuInput ? (
                            <div className="space-y-1 inline-flex flex-col items-center">
                              <div className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-700 bg-slate-50 border border-slate-200 px-2 py-0.5 rounded">
                                <Clock className="w-3 h-3 text-slate-400" />
                                <span>{formatWita(p.waktuInput, "HH:mm")} WITA</span>
                              </div>

                              {p.waktuPulang && (
                                <div className="text-[10px] font-mono text-indigo-700">
                                  Pulang: {formatWita(p.waktuPulang, "HH:mm")} WITA
                                </div>
                              )}

                              {p.fotoUrl && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSelectedPhoto({
                                      url: p.fotoUrl!,
                                      title: `Bukti Presensi`,
                                      nama: isMewakili ? `${p.namaPerwakilan} (Mewakili ${p.nama})` : p.nama,
                                      waktu: p.waktuInput,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 text-[10px] text-indigo-600 hover:text-indigo-800 border border-indigo-200 hover:bg-indigo-50 px-1.5 py-0.2 rounded transition cursor-pointer font-medium"
                                >
                                  <Camera className="w-2.5 h-2.5" />
                                  <span>Lihat Foto</span>
                                </button>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-300 font-mono text-center block">-</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Load More & Pagination Bar */}
          {filteredPeserta.length > PAGE_STEP && (
            <div className="p-3 bg-slate-50/80 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs">
              <span className="text-slate-500 text-[11.5px]">
                Menampilkan <b>{Math.min(visibleCount, filteredPeserta.length)}</b> dari <b>{filteredPeserta.length}</b> pegawai
              </span>

              <div className="flex items-center gap-2">
                {hasMore ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setVisibleCount((prev) => prev + PAGE_STEP)}
                      className="h-8 px-3.5 rounded-md font-semibold bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 shadow-2xs transition cursor-pointer"
                    >
                      Muat Lebih Banyak (+{Math.min(PAGE_STEP, remainingCount)})
                    </button>
                    <button
                      type="button"
                      onClick={() => setVisibleCount(filteredPeserta.length)}
                      className="h-8 px-3 rounded-md font-medium text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 transition cursor-pointer"
                    >
                      Tampilkan Semua
                    </button>
                  </>
                ) : (
                  <span className="text-slate-400 text-[11px] font-medium">
                    Semua data telah ditampilkan
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Floating Refresh Button Khusus Mobile */}
      <div className="sm:hidden fixed bottom-4 right-4 z-40">
        <button
          type="button"
          onClick={handleRefresh}
          disabled={isPending}
          className="flex items-center gap-1.5 h-10 px-4 rounded-full bg-slate-900 text-white font-semibold text-xs shadow-lg hover:bg-slate-800 active:scale-95 transition cursor-pointer disabled:opacity-70"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isPending ? "animate-spin" : ""}`} />
          <span>{isPending ? "Menyegarkan..." : "Segarkan"}</span>
        </button>
      </div>

      {/* Modal Preview Foto Selfie */}
      {selectedPhoto && (
        <div
          onClick={() => setSelectedPhoto(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white max-w-sm w-full rounded-xl p-4 space-y-3 shadow-xl border border-slate-200 animate-in zoom-in-95 duration-100"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div>
                <h4 className="text-xs font-bold text-slate-900">{selectedPhoto.title}</h4>
                <p className="text-[11px] text-slate-500 truncate max-w-[220px]">{selectedPhoto.nama}</p>
              </div>
              <button
                onClick={() => setSelectedPhoto(null)}
                className="w-6 h-6 rounded bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center text-xs font-bold transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="relative aspect-4/3 bg-slate-950 rounded-lg overflow-hidden flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={selectedPhoto.url}
                alt="Bukti Presensi"
                className="w-full h-full object-cover"
              />
            </div>

            {selectedPhoto.waktu && (
              <div className="text-center text-[11px] font-mono text-slate-500">
                Waktu: {formatWita(selectedPhoto.waktu, "dd MMMM yyyy HH:mm:ss")} WITA
              </div>
            )}

            <button
              onClick={() => setSelectedPhoto(null)}
              className="w-full py-2 bg-slate-900 text-white rounded-lg text-xs font-semibold hover:bg-slate-800 transition cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
