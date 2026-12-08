"use client";

import Link from "next/link";
import { ArrowUpRight, CheckCircle2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SectionCard } from "@/components/shared";

interface KelengkapanStatProps {
  title: string;
  description: string;
  percent: number;
  completedCount: number;
  pendingCount: number;
  totalCount: number;
  unitLabel: string;
  completedLabel: string;
  pendingLabel: string;
  actionHref: string;
  actionText: string;
}

function ProgressCircleCard({
  title,
  description,
  percent,
  completedCount,
  pendingCount,
  totalCount,
  unitLabel,
  completedLabel,
  pendingLabel,
  actionHref,
  actionText,
}: KelengkapanStatProps) {
  const safePercent = Math.min(Math.max(percent, 0), 100);
  const strokeColorClass =
    safePercent >= 80
      ? "text-emerald-500"
      : safePercent >= 50
      ? "text-indigo-500"
      : safePercent > 0
      ? "text-amber-500"
      : "text-slate-300";

  const badgeBgClass =
    safePercent >= 80
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : safePercent >= 50
      ? "bg-indigo-50 text-indigo-700 border-indigo-200"
      : safePercent > 0
      ? "bg-amber-50 text-amber-700 border-amber-200"
      : "bg-slate-50 text-slate-600 border-slate-200";

  return (
    <SectionCard
      title={title}
      description={description}
      contentClassName="flex-1 flex flex-col justify-between"
      footer={
        <Link href={actionHref} className="block">
          <Button
            variant="outline"
            size="sm"
            className="w-full justify-center group text-muted-foreground hover:text-foreground"
          >
            <span>{actionText}</span>
            <ArrowUpRight className="size-3.5 text-muted-foreground group-hover:text-foreground transition-colors" />
          </Button>
        </Link>
      }
    >
      <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-5">
        {/* Circular Gauge */}
        <div className="relative size-24 shrink-0 flex items-center justify-center">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
            <circle
              cx="50"
              cy="50"
              r="38"
              fill="transparent"
              stroke="currentColor"
              strokeWidth="8"
              className="text-muted"
            />
            <circle
              cx="50"
              cy="50"
              r="38"
              fill="transparent"
              stroke="currentColor"
              strokeWidth="8"
              strokeDasharray={238.76}
              strokeDashoffset={238.76 - (238.76 * safePercent) / 100}
              strokeLinecap="round"
              className={`${strokeColorClass} transition-all duration-700 ease-out`}
            />
          </svg>
          <div className="absolute flex flex-col items-center justify-center text-center">
            <span className="text-lg sm:text-xl font-bold text-foreground tracking-tight tabular-nums">
              {safePercent.toFixed(0)}%
            </span>
            <span className="text-[9px] text-muted-foreground font-medium uppercase tracking-wider">
              Lengkap
            </span>
          </div>
        </div>

        {/* Breakdown Stats */}
        <div className="flex-1 w-full space-y-1.5">
          <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-muted/40 border border-border/50 text-xs">
            <span className="text-muted-foreground flex items-center gap-1.5 font-medium">
              <CheckCircle2 className="size-3.5 text-emerald-500 shrink-0" />
              {completedLabel}
            </span>
            <span className="font-semibold text-foreground tabular-nums">
              {completedCount}{" "}
              <span className="font-normal text-muted-foreground text-[11px]">
                {unitLabel}
              </span>
            </span>
          </div>

          <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-muted/40 border border-border/50 text-xs">
            <span className="text-muted-foreground flex items-center gap-1.5 font-medium">
              <AlertCircle className="size-3.5 text-amber-500 shrink-0" />
              {pendingLabel}
            </span>
            <span className="font-semibold text-foreground tabular-nums">
              {pendingCount}{" "}
              <span className="font-normal text-muted-foreground text-[11px]">
                {unitLabel}
              </span>
            </span>
          </div>

          <div className="flex items-center justify-between pt-1 px-1 text-xs text-muted-foreground">
            <span>Total Keseluruhan</span>
            <span className="font-semibold text-foreground tabular-nums">
              {totalCount} {unitLabel}
            </span>
          </div>
        </div>
      </div>
    </SectionCard>
  );
}

export default function KelengkapanBerkasCards({
  spjData,
  naskahData,
  activeTahun,
}: {
  spjData: {
    total: number;
    withDrive: number;
    withoutDrive: number;
    percent: number;
  };
  naskahData: {
    total: number;
    withScan: number;
    withoutScan: number;
    percent: number;
  };
  activeTahun: string;
}) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
      <ProgressCircleCard
        title="Data Dukung SPJ"
        description={`Kelengkapan tautan Google Drive TA ${activeTahun}.`}
        percent={spjData.percent}
        completedCount={spjData.withDrive}
        pendingCount={spjData.withoutDrive}
        totalCount={spjData.total}
        unitLabel="berkas"
        completedLabel="Ada Tautan Drive"
        pendingLabel="Belum Ada Tautan"
        actionHref="/dashboard/spj"
        actionText="Kelola Berkas SPJ"
      />

      <ProgressCircleCard
        title="Bukti Scan Naskah Dinas"
        description="Kelengkapan tautan berkas fisik / scan naskah dinas."
        percent={naskahData.percent}
        completedCount={naskahData.withScan}
        pendingCount={naskahData.withoutScan}
        totalCount={naskahData.total}
        unitLabel="dokumen"
        completedLabel="Ada Bukti Scan"
        pendingLabel="Belum Ada Scan"
        actionHref="/dashboard/naskah-dinas"
        actionText="Kelola Naskah Dinas"
      />
    </div>
  );
}
