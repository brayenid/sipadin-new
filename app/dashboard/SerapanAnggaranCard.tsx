"use client";

import { useState, useEffect } from "react";
import { formatCurrency } from "@/lib/utils";
import { getTahunAnggaranDetail } from "@/app/actions/anggaran";
import { Loader2, Maximize2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SectionCard } from "@/components/shared";
import Link from "next/link";

type RekeningData = {
  id: string;
  kodeRekening: string;
  judulRekening: string;
  saldoAwal: bigint;
  sisaSaldo: bigint;
};

type SubKegiatanData = {
  id: string;
  kodeSub: string;
  judulSub: string;
  rekening: RekeningData[];
};

type KegiatanData = {
  id: string;
  kodeKegiatan: string;
  judulKegiatan: string;
  subKegiatan: SubKegiatanData[];
};

type TahunDetailData = {
  id: string;
  tahun: string;
  kegiatan: KegiatanData[];
};

export default function SerapanAnggaranCard({
  tahunList,
  initialData,
}: {
  tahunList: string[];
  initialData: any;
}) {
  const [selectedTahun, setSelectedTahun] = useState<string>(
    tahunList.length > 0 ? tahunList[0] : ""
  );
  
  const [data, setData] = useState<TahunDetailData | null>(initialData);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    async function fetchData() {
      if (!selectedTahun) return;
      
      // Jika tahun yang dipilih sama dengan initialData, tidak perlu fetch ulang
      if (initialData && initialData.tahun === selectedTahun) {
        setData(initialData);
        return;
      }

      setLoading(true);
      try {
        const detail = await getTahunAnggaranDetail(selectedTahun);
        setData(detail as unknown as TahunDetailData);
      } catch (error) {
        console.error("Gagal memuat detail tahun:", error);
        setData(null);
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, [selectedTahun, initialData]);

  // Kalkulasi agregasi
  let totalPagu = BigInt(0);
  let totalSisaSaldo = BigInt(0);

  if (data) {
    data.kegiatan.forEach((k) => {
      k.subKegiatan.forEach((s) => {
        s.rekening.forEach((r) => {
          totalPagu += BigInt(r.saldoAwal);
          totalSisaSaldo += BigInt(r.sisaSaldo);
        });
      });
    });
  }

  const totalPengeluaran = totalPagu - totalSisaSaldo;
  const absPercent = totalPagu > BigInt(0) ? Number((totalPengeluaran * BigInt(100)) / totalPagu) : 0;
  const isOver = absPercent >= 100;
  const barColorClass = absPercent < 50 ? 'text-red-500' : absPercent < 70 ? 'text-amber-500' : 'text-emerald-500';

  if (tahunList.length === 0) {
    return (
      <SectionCard
        title="Serapan Anggaran"
        description="Belum ada data Tahun Anggaran yang tersedia."
        className="lg:col-span-1"
        contentClassName="flex-1 flex items-center justify-center py-10 text-muted-foreground text-xs"
      >
        Tidak ada data.
      </SectionCard>
    );
  }

  return (
    <SectionCard
      title="Serapan Anggaran"
      description="Status realisasi pagu dana."
      className="lg:col-span-1 relative"
      actions={
        <div className="flex items-center gap-1.5">
          <Select value={selectedTahun} onValueChange={(val) => { if (val) setSelectedTahun(val); }} disabled={loading}>
            <SelectTrigger className="h-8 text-xs font-medium w-[78px] shadow-none">
              <SelectValue placeholder="Tahun" />
            </SelectTrigger>
            <SelectContent>
              {tahunList.map(t => (
                <SelectItem key={t} value={t}>{t}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Link href={`/dashboard/tahun-anggaran/serapan?tahun=${selectedTahun}`} title="Lihat Rincian Detail">
            <Button variant="outline" size="icon-sm" type="button">
              <Maximize2 className="size-3.5" />
            </Button>
          </Link>
        </div>
      }
      contentClassName="flex-1 flex flex-col justify-center relative min-h-[240px]"
    >
      {loading ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-card/80 z-10">
          <Loader2 className="size-5 text-primary animate-spin mb-1.5" />
          <span className="text-xs text-muted-foreground font-medium">Memuat data...</span>
        </div>
      ) : (
        <div className="w-full flex flex-col items-center">
              {/* Circle display */}
              <div className="relative w-32 h-32 flex items-center justify-center">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                  <circle cx="50" cy="50" r="40" fill="transparent" stroke="currentColor" strokeWidth="8" className="text-slate-100" />
                  <circle 
                    cx="50" cy="50" r="40" 
                    fill="transparent" stroke="currentColor" strokeWidth="8" 
                    strokeDasharray={251.2} 
                    strokeDashoffset={251.2 - (251.2 * Math.min(absPercent, 100)) / 100} 
                    strokeLinecap="round"
                    className={`${barColorClass} transition-all duration-1000 ease-out`} 
                  />
                </svg>
                <div className="absolute flex flex-col items-center justify-center text-center">
                  <span className="text-2xl font-extrabold text-slate-900">{absPercent.toFixed(1)}%</span>
                  <span className="text-[10px] text-slate-500 font-medium">Terserap</span>
                </div>
              </div>
              
              <div className="w-full space-y-1.5 mt-5">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-muted-foreground">Pagu Dana</span>
                  <span className="font-semibold text-foreground tabular-nums">{formatCurrency(totalPagu.toString())}</span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-muted-foreground">Realisasi</span>
                  <span className="font-semibold text-foreground tabular-nums">{formatCurrency(totalPengeluaran.toString())}</span>
                </div>
                <div className="flex justify-between items-center text-xs pt-2 border-t border-border/60">
                  <span className="text-muted-foreground">Sisa Saldo</span>
                  <span className={`font-bold tabular-nums ${isOver ? 'text-destructive' : 'text-emerald-600 dark:text-emerald-400'}`}>
                    {formatCurrency(totalSisaSaldo.toString())}
                  </span>
                </div>
              </div>
            </div>
          )}
    </SectionCard>
  );
}
