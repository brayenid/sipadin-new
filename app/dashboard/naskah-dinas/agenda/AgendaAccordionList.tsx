"use client";

import { useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FolderKanban, ChevronDown, Calendar, Eye, ArrowRight } from "lucide-react";
import { formatWita } from "@/lib/date-utils";
import { SectionCard, EmptyState } from "@/components/shared";

export type NaskahItem = {
  id: string;
  jenisNaskah: string;
  nomorSurat: string | null;
  tanggal: string;
  perihal: string | null;
  createdByName?: string;
};

export type AgendaGroup = {
  namaAgenda: string;
  totalBerkas: number;
  latestTanggal: string;
  jenisBreakdown: Record<string, number>;
  berkasList: NaskahItem[];
};

function getBadgeColor(jenis: string) {
  switch (jenis) {
    case "SURAT_TUGAS":
      return "bg-emerald-50 text-emerald-700 border-emerald-200/80";
    case "TELAAHAN_STAF":
      return "bg-amber-50 text-amber-700 border-amber-200/80";
    case "SURAT_PERINTAH":
      return "bg-rose-50 text-rose-700 border-rose-200/80";
    case "SURAT_EDARAN_SEKDA":
      return "bg-indigo-50 text-indigo-700 border-indigo-200/80";
    case "SURAT_EDARAN_BUPATI":
      return "bg-purple-50 text-purple-700 border-purple-200/80";
    case "SURAT_UMUM":
      return "bg-blue-50 text-blue-700 border-blue-200/80";
    default:
      return "bg-slate-50 text-slate-700 border-slate-200/80";
  }
}

function getJenisLabel(jenis: string) {
  switch (jenis) {
    case "SURAT_TUGAS":
      return "Surat Tugas";
    case "TELAAHAN_STAF":
      return "Telaahan Staf";
    case "SURAT_PERINTAH":
      return "Surat Perintah";
    case "SURAT_EDARAN_SEKDA":
      return "Surat Edaran Sekda";
    case "SURAT_EDARAN_BUPATI":
      return "Surat Edaran Bupati";
    case "SURAT_UMUM":
      return "Surat Umum";
    default:
      return jenis;
  }
}

export default function AgendaAccordionList({ groups }: { groups: AgendaGroup[] }) {
  const [openAgenda, setOpenAgenda] = useState<string | null>(null);

  if (groups.length === 0) {
    return (
      <SectionCard>
        <EmptyState
          icon={<FolderKanban className="w-6 h-6" />}
          title="Belum ada agenda kegiatan"
          description='Beri tag "Agenda Kegiatan" saat membuat atau mengedit naskah dinas untuk mengelompokkannya.'
        />
      </SectionCard>
    );
  }

  return (
    <div className="space-y-2.5">
      {groups.map((group) => {
        const isOpen = openAgenda === group.namaAgenda;

        return (
          <div
            key={group.namaAgenda}
            className="surface-card rounded-xl overflow-hidden transition-all"
          >
            <button
              type="button"
              onClick={() => setOpenAgenda(isOpen ? null : group.namaAgenda)}
              className="w-full flex flex-col sm:flex-row sm:items-center justify-between p-3.5 sm:p-4 text-left hover:bg-slate-50/70 transition-colors gap-3"
            >
              <div className="flex items-start gap-3 flex-1 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600 shrink-0 mt-0.5 sm:mt-0">
                  <FolderKanban className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-semibold text-sm text-slate-900 leading-snug">
                      {group.namaAgenda}
                    </h3>
                    <Badge
                      variant="secondary"
                      className="bg-slate-100 text-slate-700 text-[11px] font-medium px-2 py-0 tabular-nums"
                    >
                      {group.totalBerkas} berkas
                    </Badge>
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap mt-1.5">
                    {Object.entries(group.jenisBreakdown).map(([jenis, count]) => (
                      <span
                        key={jenis}
                        className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium border ${getBadgeColor(
                          jenis
                        )}`}
                      >
                        {count}× {getJenisLabel(jenis)}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                <div className="flex items-center gap-1.5 text-xs text-slate-500 tabular-nums">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span>{formatWita(new Date(group.latestTanggal), "dd MMM yyyy")}</span>
                </div>
                <div className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 shrink-0">
                  <ChevronDown
                    className={`w-4 h-4 transition-transform duration-200 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </div>
              </div>
            </button>

            {isOpen && (
              <div className="border-t border-slate-100 bg-slate-50/50 p-3.5 sm:p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    Daftar Berkas ({group.berkasList.length})
                  </p>
                  <Link
                    href={`/dashboard/naskah-dinas?agenda=${encodeURIComponent(group.namaAgenda)}`}
                    className="text-xs text-primary hover:underline font-medium flex items-center gap-1"
                  >
                    Buka di Tabel
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                <div className="divide-y divide-slate-100 bg-white rounded-lg overflow-hidden">
                  {group.berkasList.map((berkas) => (
                    <div
                      key={berkas.id}
                      className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-slate-50/60 transition-colors"
                    >
                      <div className="space-y-1 flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium border ${getBadgeColor(
                              berkas.jenisNaskah
                            )}`}
                          >
                            {getJenisLabel(berkas.jenisNaskah)}
                          </span>
                          <span className="text-xs font-mono font-medium text-slate-600">
                            {berkas.nomorSurat || "Tanpa Nomor"}
                          </span>
                          <span className="text-[11px] text-slate-400 tabular-nums">
                            • {formatWita(new Date(berkas.tanggal), "dd MMM yyyy")}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm font-medium text-slate-900 line-clamp-2">
                          {berkas.perihal || "Tanpa Perihal"}
                        </p>
                      </div>

                      <div className="shrink-0 self-end sm:self-center">
                        <Link href={`/dashboard/naskah-dinas/${berkas.id}`}>
                          <Button variant="outline" size="sm" className="shadow-none">
                            <Eye className="w-3.5 h-3.5" />
                            Detail
                          </Button>
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
