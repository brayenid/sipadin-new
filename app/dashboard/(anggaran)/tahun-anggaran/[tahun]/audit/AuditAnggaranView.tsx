"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import * as XLSX from "xlsx";
import {
  ChevronLeft,
  ChevronDown,
  ChevronRight,
  Search,
  FileDown,
  ExternalLink,
  AlertTriangle,
  CheckCircle2,
  Receipt,
  Wallet,
  Scale,
  Filter,
  ChevronsUpDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatCurrency } from "@/lib/utils";

type AuditSpj = {
  id: string;
  nomorBku: string | null;
  tanggalSpj: string;
  tanggalPelaksanaan: string | null;
  jenisSpj: string;
  perihal: string | null;
  totalPengeluaran: string;
  terbayar: boolean;
  createdAt: string;
  createdBy: { id: string; name: string } | null;
  team: { id: string; name: string } | null;
};

type AuditRekening = {
  id: string;
  kodeRekening: string;
  judulRekening: string;
  saldoAwal: string;
  sisaSaldo: string;
  spjs: AuditSpj[];
};

type AuditSubKegiatan = {
  id: string;
  kodeSub: string;
  judulSub: string;
  users: { id: string; name: string }[];
  rekening: AuditRekening[];
};

type AuditKegiatan = {
  id: string;
  kodeKegiatan: string;
  judulKegiatan: string;
  subKegiatan: AuditSubKegiatan[];
};

type AuditTahunData = {
  id: string;
  tahun: string;
  kegiatan: AuditKegiatan[];
};

const JENIS_SPJ_LABEL: Record<string, { label: string; className: string }> = {
  PERJADIN: {
    label: "Perjadin",
    className: "bg-blue-50 text-blue-700 border-blue-200",
  },
  MAKAN_MINUM: {
    label: "Makan & Minum",
    className: "bg-amber-50 text-amber-700 border-amber-200",
  },
  HONORARIUM: {
    label: "Honorarium",
    className: "bg-purple-50 text-purple-700 border-purple-200",
  },
  OPERASIONAL: {
    label: "Operasional",
    className: "bg-slate-100 text-slate-700 border-slate-200",
  },
};

function formatDateId(iso: string | null) {
  if (!iso) return "-";
  return new Date(iso).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function AuditAnggaranView({ data }: { data: AuditTahunData }) {
  const [searchQuery, setSearchQuery] = useState("");
  const [jenisFilter, setJenisFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | "WITH_SPJ" | "MISMATCH"
  >("ALL");

  // Default expand all rekening that have at least 1 SPJ
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    data.kegiatan.forEach((k) =>
      k.subKegiatan.forEach((s) =>
        s.rekening.forEach((r) => {
          if (r.spjs.length > 0) init[r.id] = true;
        })
      )
    );
    return init;
  });

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Compute global summary (unfiltered)
  const summary = useMemo(() => {
    let totalPagu = BigInt(0);
    let totalSisa = BigInt(0);
    let totalSpjNominal = BigInt(0);
    let totalSpjCount = 0;
    let mismatchCount = 0;

    data.kegiatan.forEach((k) => {
      k.subKegiatan.forEach((s) => {
        s.rekening.forEach((r) => {
          const pagu = BigInt(r.saldoAwal);
          const sisa = BigInt(r.sisaSaldo);
          const terpakaiSistem = pagu - sisa;
          const spjSum = r.spjs.reduce(
            (acc, spj) => acc + BigInt(spj.totalPengeluaran),
            BigInt(0)
          );

          totalPagu += pagu;
          totalSisa += sisa;
          totalSpjNominal += spjSum;
          totalSpjCount += r.spjs.length;
          if (terpakaiSistem !== spjSum) {
            mismatchCount += 1;
          }
        });
      });
    });

    const totalTerpakaiSistem = totalPagu - totalSisa;
    const totalSelisih = totalTerpakaiSistem - totalSpjNominal;

    return {
      totalPagu,
      totalSisa,
      totalTerpakaiSistem,
      totalSpjNominal,
      totalSelisih,
      totalSpjCount,
      mismatchCount,
    };
  }, [data]);

  // Filter hierarchy
  const filteredKegiatan = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return data.kegiatan
      .map((k) => {
        const filteredSubs = k.subKegiatan
          .map((s) => {
            const filteredReks = s.rekening
              .map((r) => {
                const pagu = BigInt(r.saldoAwal);
                const sisa = BigInt(r.sisaSaldo);
                const terpakaiSistem = pagu - sisa;
                const spjSumAll = r.spjs.reduce(
                  (acc, spj) => acc + BigInt(spj.totalPengeluaran),
                  BigInt(0)
                );
                const isMismatch = terpakaiSistem !== spjSumAll;

                if (statusFilter === "WITH_SPJ" && r.spjs.length === 0) {
                  return null;
                }
                if (statusFilter === "MISMATCH" && !isMismatch) {
                  return null;
                }

                const rekMatchesQuery =
                  !q ||
                  r.kodeRekening.toLowerCase().includes(q) ||
                  r.judulRekening.toLowerCase().includes(q) ||
                  s.kodeSub.toLowerCase().includes(q) ||
                  s.judulSub.toLowerCase().includes(q) ||
                  k.kodeKegiatan.toLowerCase().includes(q) ||
                  k.judulKegiatan.toLowerCase().includes(q);

                const matchingSpjs = r.spjs.filter((spj) => {
                  const jenisOk =
                    jenisFilter === "ALL" || spj.jenisSpj === jenisFilter;
                  if (!jenisOk) return false;
                  if (!q || rekMatchesQuery) return true;
                  return (
                    (spj.nomorBku?.toLowerCase().includes(q) ?? false) ||
                    (spj.perihal?.toLowerCase().includes(q) ?? false) ||
                    (spj.createdBy?.name.toLowerCase().includes(q) ?? false) ||
                    (spj.team?.name.toLowerCase().includes(q) ?? false)
                  );
                });

                if (jenisFilter !== "ALL" && matchingSpjs.length === 0) {
                  return null;
                }

                if (q && !rekMatchesQuery && matchingSpjs.length === 0) {
                  return null;
                }

                return {
                  ...r,
                  pagu,
                  sisa,
                  terpakaiSistem,
                  spjSumAll,
                  selisihAudit: terpakaiSistem - spjSumAll,
                  filteredSpjs: matchingSpjs,
                };
              })
              .filter((r): r is NonNullable<typeof r> => r !== null);

            if (filteredReks.length === 0) return null;
            return { ...s, rekening: filteredReks };
          })
          .filter((s): s is NonNullable<typeof s> => s !== null);

        if (filteredSubs.length === 0) return null;
        return { ...k, subKegiatan: filteredSubs };
      })
      .filter((k): k is NonNullable<typeof k> => k !== null);
  }, [data, searchQuery, jenisFilter, statusFilter]);

  const allVisibleRekIds = useMemo(() => {
    const ids: string[] = [];
    filteredKegiatan.forEach((k) =>
      k.subKegiatan.forEach((s) =>
        s.rekening.forEach((r) => ids.push(r.id))
      )
    );
    return ids;
  }, [filteredKegiatan]);

  const isAllExpanded =
    allVisibleRekIds.length > 0 &&
    allVisibleRekIds.every((id) => expandedIds[id]);

  const toggleExpandAll = () => {
    if (isAllExpanded) {
      setExpandedIds({});
    } else {
      const next: Record<string, boolean> = {};
      allVisibleRekIds.forEach((id) => {
        next[id] = true;
      });
      setExpandedIds(next);
    }
  };

  const exportToExcel = () => {
    const rows: Record<string, string | number>[] = [];

    filteredKegiatan.forEach((k) => {
      k.subKegiatan.forEach((s) => {
        s.rekening.forEach((r) => {
          if (r.filteredSpjs.length === 0) {
            rows.push({
              "Kode Kegiatan": k.kodeKegiatan,
              "Sub Kegiatan": `${s.kodeSub} - ${s.judulSub}`,
              "Kode Rekening": r.kodeRekening,
              "Uraian Rekening": r.judulRekening,
              "Pagu (Rp)": Number(r.pagu),
              "Terpakai Sistem (Rp)": Number(r.terpakaiSistem),
              "Total SPJ (Rp)": Number(r.spjSumAll),
              "Selisih Audit (Rp)": Number(r.selisihAudit),
              "Sisa Saldo (Rp)": Number(r.sisa),
              "Nomor BKU": "-",
              "Tanggal SPJ": "-",
              "Jenis SPJ": "-",
              Perihal: "Belum ada SPJ",
              "Pembuat / Tim": "-",
              "Status Bayar": "-",
              "Nominal SPJ (Rp)": 0,
            });
          } else {
            r.filteredSpjs.forEach((spj) => {
              rows.push({
                "Kode Kegiatan": k.kodeKegiatan,
                "Sub Kegiatan": `${s.kodeSub} - ${s.judulSub}`,
                "Kode Rekening": r.kodeRekening,
                "Uraian Rekening": r.judulRekening,
                "Pagu (Rp)": Number(r.pagu),
                "Terpakai Sistem (Rp)": Number(r.terpakaiSistem),
                "Total SPJ (Rp)": Number(r.spjSumAll),
                "Selisih Audit (Rp)": Number(r.selisihAudit),
                "Sisa Saldo (Rp)": Number(r.sisa),
                "Nomor BKU": spj.nomorBku || "Tanpa BKU",
                "Tanggal SPJ": formatDateId(spj.tanggalSpj),
                "Jenis SPJ": JENIS_SPJ_LABEL[spj.jenisSpj]?.label || spj.jenisSpj,
                Perihal: spj.perihal || "-",
                "Pembuat / Tim": [spj.createdBy?.name, spj.team?.name]
                  .filter(Boolean)
                  .join(" / "),
                "Status Bayar": spj.terbayar ? "Terbayar" : "Belum Terbayar",
                "Nominal SPJ (Rp)": Number(BigInt(spj.totalPengeluaran)),
              });
            });
          }
        });
      });
    });

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, `Audit_${data.tahun}`);
    XLSX.writeFile(wb, `Audit_Penggunaan_Anggaran_${data.tahun}.xlsx`);
  };

  return (
    <div className="space-y-6 pb-16 lg:pb-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5 text-xs sm:text-sm text-slate-500 mb-3 flex-wrap">
            <Link
              href="/dashboard/tahun-anggaran"
              className="hover:text-slate-900 transition-colors flex items-center gap-1"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Tahun Anggaran
            </Link>
            <span>/</span>
            <Link
              href={`/dashboard/tahun-anggaran/${data.tahun}`}
              className="hover:text-slate-900 transition-colors"
            >
              {data.tahun}
            </Link>
            <span>/</span>
            <span className="font-medium text-slate-900">Audit Penggunaan</span>
          </div>
          <h1 className="text-xl font-extrabold sm:text-2xl sm:font-bold tracking-tight text-slate-900">
            Audit Penggunaan Anggaran {data.tahun}
          </h1>
          <p className="text-xs font-medium sm:text-sm sm:font-normal text-slate-500 mt-1">
            Telusuri daftar SPJ yang menggunakan masing-masing kode rekening dan periksa kesesuaian saldo.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={toggleExpandAll} className="bg-white">
            <ChevronsUpDown className="w-4 h-4 mr-2" />
            {isAllExpanded ? "Tutup Semua" : "Buka Semua"}
          </Button>
          <Button variant="outline" onClick={exportToExcel} className="bg-white">
            <FileDown className="w-4 h-4 mr-2" />
            Ekspor Excel
          </Button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4 border-slate-200/70 bg-white">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Pagu Anggaran</span>
            <Wallet className="w-4 h-4 text-slate-400" />
          </div>
          <p className="text-lg font-bold text-slate-900 mt-1.5">
            {formatCurrency(summary.totalPagu)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Sisa Saldo: <span className="font-semibold text-emerald-700">{formatCurrency(summary.totalSisa)}</span>
          </p>
        </Card>

        <Card className="p-4 border-slate-200/70 bg-white">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Terpakai (Saldo Sistem)</span>
            <Scale className="w-4 h-4 text-indigo-500" />
          </div>
          <p className="text-lg font-bold text-indigo-700 mt-1.5">
            {formatCurrency(summary.totalTerpakaiSistem)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Pagu dikurangi sisa saldo rekening
          </p>
        </Card>

        <Card className="p-4 border-slate-200/70 bg-white">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Nominal SPJ Aktif</span>
            <Receipt className="w-4 h-4 text-blue-500" />
          </div>
          <p className="text-lg font-bold text-slate-900 mt-1.5">
            {formatCurrency(summary.totalSpjNominal)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Dari <span className="font-semibold text-slate-700">{summary.totalSpjCount}</span> dokumen SPJ aktif
          </p>
        </Card>

        <Card
          className={`p-4 border ${
            summary.mismatchCount > 0 || summary.totalSelisih !== BigInt(0)
              ? "border-amber-300 bg-amber-50/40"
              : "border-emerald-200 bg-emerald-50/30"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-600">
            <span>Status Kesesuaian Audit</span>
            {summary.mismatchCount > 0 || summary.totalSelisih !== BigInt(0) ? (
              <AlertTriangle className="w-4 h-4 text-amber-600" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            )}
          </div>
          {summary.mismatchCount > 0 || summary.totalSelisih !== BigInt(0) ? (
            <>
              <p className="text-lg font-bold text-amber-700 mt-1.5">
                {summary.mismatchCount} Rekening Selisih
              </p>
              <p className="text-[11px] text-amber-700/90 mt-1">
                Total selisih: {formatCurrency(summary.totalSelisih)}
              </p>
            </>
          ) : (
            <>
              <p className="text-lg font-bold text-emerald-700 mt-1.5">
                Sesuai (100%)
              </p>
              <p className="text-[11px] text-emerald-700/80 mt-1">
                Semua saldo rekening cocok dengan SPJ aktif
              </p>
            </>
          )}
        </Card>
      </div>

      {/* Filter & Search Bar */}
      <Card className="p-4 border-slate-200/70 bg-white">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari kode rekening, uraian, nomor BKU, perihal SPJ, atau pembuat..."
              className="pl-9 bg-slate-50/60"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 text-xs text-slate-500 mr-1">
              <Filter className="w-3.5 h-3.5" />
              <span>Filter:</span>
            </div>

            <select
              value={jenisFilter}
              onChange={(e) => setJenisFilter(e.target.value)}
              className="h-9 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            >
              <option value="ALL">Semua Jenis SPJ</option>
              <option value="PERJADIN">Perjadin</option>
              <option value="MAKAN_MINUM">Makan &amp; Minum</option>
              <option value="HONORARIUM">Honorarium</option>
              <option value="OPERASIONAL">Operasional</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as "ALL" | "WITH_SPJ" | "MISMATCH")
              }
              className="h-9 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            >
              <option value="ALL">Semua Rekening</option>
              <option value="WITH_SPJ">Hanya yang Ada SPJ</option>
              <option value="MISMATCH">Hanya yang Selisih Audit</option>
            </select>
          </div>
        </div>
      </Card>

      {/* Audit List */}
      {filteredKegiatan.length === 0 ? (
        <Card className="p-12 text-center text-slate-500 border-slate-200/70">
          <Receipt className="w-8 h-8 mx-auto mb-2 opacity-30" />
          <p className="text-sm font-medium">Tidak ada data rekening atau SPJ yang cocok dengan filter.</p>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredKegiatan.map((keg) => (
            <Card
              key={keg.id}
              className="border-slate-200/70 overflow-hidden shadow-[0_2px_8px_-3px_rgba(0,0,0,0.04)]"
            >
              {/* Kegiatan Header */}
              <div className="px-5 py-3.5 bg-slate-900 text-white">
                <span className="text-[11px] font-mono text-slate-300">
                  KEGIATAN • {keg.kodeKegiatan}
                </span>
                <h2 className="text-sm sm:text-base font-bold leading-snug mt-0.5">
                  {keg.judulKegiatan}
                </h2>
              </div>

              <div className="divide-y divide-slate-200">
                {keg.subKegiatan.map((sub) => (
                  <div key={sub.id} className="bg-white">
                    {/* Sub-Kegiatan Header */}
                    <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200/70 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                      <div>
                        <span className="text-[11px] font-mono text-slate-500">
                          SUB-KEGIATAN • {sub.kodeSub}
                        </span>
                        <h3 className="text-xs sm:text-sm font-semibold text-slate-800">
                          {sub.judulSub}
                        </h3>
                      </div>
                      {sub.users.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {sub.users.map((u) => (
                            <span
                              key={u.id}
                              className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100 font-medium"
                            >
                              {u.name}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Rekening Rows */}
                    <div className="divide-y divide-slate-100">
                      {sub.rekening.map((rek) => {
                        const isExpanded = !!expandedIds[rek.id];
                        const hasMismatch = rek.selisihAudit !== BigInt(0);

                        return (
                          <div key={rek.id} className="bg-white">
                            {/* Rekening Summary Row */}
                            <button
                              type="button"
                              onClick={() => toggleExpand(rek.id)}
                              className="w-full text-left px-5 py-3.5 hover:bg-slate-50/80 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                            >
                              <div className="flex items-start gap-2.5 flex-1 min-w-0">
                                <span className="mt-0.5 text-slate-400 shrink-0">
                                  {isExpanded ? (
                                    <ChevronDown className="w-4 h-4" />
                                  ) : (
                                    <ChevronRight className="w-4 h-4" />
                                  )}
                                </span>
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-xs font-mono font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                                      {rek.kodeRekening}
                                    </span>
                                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-100">
                                      {rek.filteredSpjs.length} SPJ
                                    </span>
                                    {hasMismatch ? (
                                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                                        <AlertTriangle className="w-3 h-3" />
                                        Selisih {formatCurrency(rek.selisihAudit)}
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                                        <CheckCircle2 className="w-3 h-3" />
                                        Sesuai
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-sm font-semibold text-slate-900 mt-1">
                                    {rek.judulRekening}
                                  </p>
                                </div>
                              </div>

                              {/* Financial Columns */}
                              <div className="grid grid-cols-3 gap-3 sm:gap-5 text-xs shrink-0 pl-6 lg:pl-0">
                                <div>
                                  <span className="block text-[10px] uppercase tracking-wider text-slate-400">
                                    Pagu
                                  </span>
                                  <span className="font-semibold text-slate-800">
                                    {formatCurrency(rek.pagu)}
                                  </span>
                                </div>
                                <div>
                                  <span className="block text-[10px] uppercase tracking-wider text-slate-400">
                                    Total SPJ
                                  </span>
                                  <span className="font-bold text-indigo-700">
                                    {formatCurrency(rek.spjSumAll)}
                                  </span>
                                </div>
                                <div>
                                  <span className="block text-[10px] uppercase tracking-wider text-slate-400">
                                    Sisa Saldo
                                  </span>
                                  <span className="font-semibold text-emerald-700">
                                    {formatCurrency(rek.sisa)}
                                  </span>
                                </div>
                              </div>
                            </button>

                            {/* Expanded SPJ Table */}
                            {isExpanded && (
                              <div className="px-5 pb-4 pt-1 bg-slate-50/50 border-t border-slate-100">
                                {rek.filteredSpjs.length === 0 ? (
                                  <p className="text-xs text-slate-400 italic py-3 pl-6">
                                    Belum ada SPJ yang menggunakan kode rekening ini.
                                  </p>
                                ) : (
                                  <div className="overflow-x-auto rounded-lg border border-slate-200/80 bg-white">
                                    <table className="w-full text-xs">
                                      <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                                        <tr>
                                          <th className="text-left font-semibold px-3 py-2">
                                            No. BKU / Tanggal
                                          </th>
                                          <th className="text-left font-semibold px-3 py-2">
                                            Jenis
                                          </th>
                                          <th className="text-left font-semibold px-3 py-2">
                                            Perihal / Uraian
                                          </th>
                                          <th className="text-left font-semibold px-3 py-2">
                                            Pembuat / Tim
                                          </th>
                                          <th className="text-left font-semibold px-3 py-2">
                                            Status
                                          </th>
                                          <th className="text-right font-semibold px-3 py-2">
                                            Nominal
                                          </th>
                                          <th className="text-right font-semibold px-3 py-2">
                                            Aksi
                                          </th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-slate-100">
                                        {rek.filteredSpjs.map((spj) => {
                                          const badge =
                                            JENIS_SPJ_LABEL[spj.jenisSpj] || {
                                              label: spj.jenisSpj,
                                              className:
                                                "bg-slate-100 text-slate-700 border-slate-200",
                                            };
                                          return (
                                            <tr
                                              key={spj.id}
                                              className="hover:bg-slate-50/80 transition-colors"
                                            >
                                              <td className="px-3 py-2.5 whitespace-nowrap">
                                                <div className="font-mono font-semibold text-slate-800">
                                                  {spj.nomorBku || (
                                                    <span className="text-slate-400 font-normal italic">
                                                      Tanpa BKU
                                                    </span>
                                                  )}
                                                </div>
                                                <div className="text-[11px] text-slate-400">
                                                  {formatDateId(spj.tanggalSpj)}
                                                </div>
                                              </td>
                                              <td className="px-3 py-2.5 whitespace-nowrap">
                                                <span
                                                  className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold border ${badge.className}`}
                                                >
                                                  {badge.label}
                                                </span>
                                              </td>
                                              <td className="px-3 py-2.5 max-w-xs">
                                                <p className="text-slate-800 line-clamp-2">
                                                  {spj.perihal || "-"}
                                                </p>
                                              </td>
                                              <td className="px-3 py-2.5 whitespace-nowrap">
                                                <div className="text-slate-800 font-medium">
                                                  {spj.createdBy?.name || "-"}
                                                </div>
                                                {spj.team?.name && (
                                                  <div className="text-[11px] text-slate-400">
                                                    {spj.team.name}
                                                  </div>
                                                )}
                                              </td>
                                              <td className="px-3 py-2.5 whitespace-nowrap">
                                                {spj.terbayar ? (
                                                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                    Terbayar
                                                  </span>
                                                ) : (
                                                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                                                    Belum Bayar
                                                  </span>
                                                )}
                                              </td>
                                              <td className="px-3 py-2.5 text-right whitespace-nowrap font-semibold text-slate-900">
                                                {formatCurrency(
                                                  BigInt(spj.totalPengeluaran)
                                                )}
                                              </td>
                                              <td className="px-3 py-2.5 text-right whitespace-nowrap">
                                                <Link
                                                  href={`/dashboard/spj/${spj.id}`}
                                                  className="inline-flex items-center gap-1 text-indigo-600 hover:text-indigo-800 font-medium"
                                                >
                                                  Detail
                                                  <ExternalLink className="w-3 h-3" />
                                                </Link>
                                              </td>
                                            </tr>
                                          );
                                        })}
                                      </tbody>
                                    </table>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
