"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { CalendarRange, Calendar } from "lucide-react";
import { CompactSelect } from "@/components/shared";
import { NAMA_BULAN } from "./constants";

export default function PeriodeFilterSelector({
  tahunList,
  selectedTahun,
  selectedBulan,
}: {
  tahunList: string[];
  selectedTahun?: string;
  selectedBulan?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const currentBulan = selectedBulan || searchParams.get("bulan") || "all";
  const currentTahun = selectedTahun || searchParams.get("tahun") || tahunList[0] || "";

  const handleTahunChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("tahun", e.target.value);
    router.push(`${pathname}?${params.toString()}`);
  };

  const handleBulanChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const params = new URLSearchParams(searchParams.toString());
    const val = e.target.value;
    if (val === "all") {
      params.delete("bulan");
    } else {
      params.set("bulan", val);
    }
    router.push(`${pathname}?${params.toString()}`);
  };

  return (
    <div className="flex items-center gap-1.5">
      <CompactSelect
        aria-label="Pilih Tahun Anggaran"
        icon={<CalendarRange />}
        value={currentTahun}
        onChange={handleTahunChange}
        options={tahunList.map((t) => ({ value: t, label: `TA ${t}` }))}
      />
      <CompactSelect
        aria-label="Pilih Bulan"
        icon={<Calendar />}
        value={currentBulan}
        onChange={handleBulanChange}
        options={NAMA_BULAN}
      />
    </div>
  );
}
