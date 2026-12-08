"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CalendarRange } from "lucide-react";
import { CompactSelect } from "@/components/shared";

export default function YearSelector({
  tahunList,
  currentTahun,
}: {
  tahunList: string[];
  currentTahun: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleTahunChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    if (val) {
      setLoading(true);
      router.push(`/dashboard/tahun-anggaran/serapan?tahun=${val}`);
    }
  };

  return (
    <CompactSelect
      aria-label="Pilih Tahun Anggaran"
      icon={<CalendarRange />}
      value={currentTahun}
      onChange={handleTahunChange}
      disabled={loading}
      options={tahunList.map((t) => ({ value: t, label: `TA ${t}` }))}
    />
  );
}
