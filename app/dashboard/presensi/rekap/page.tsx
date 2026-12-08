import { getRekapKehadiranOpd } from "@/app/actions/absensi";
import { PageShell, PageHeader } from "@/components/shared";
import RekapKehadiranView from "./RekapKehadiranView";

export const metadata = {
  title: "Rekapitulasi Kehadiran OPD - SIPADIN",
};

export default async function RekapAbsensiPage({
  searchParams,
}: {
  searchParams: Promise<{
    tahun?: string;
    bulan?: string;
    startDate?: string;
    endDate?: string;
    kategori?: "ALL" | "RAPAT" | "APEL" | "RUTIN";
    kehadiran?: "ALL" | "HADIR";
  }>;
}) {
  const resolvedParams = await searchParams;
  const currentYear = new Date().getFullYear().toString();
  const selectedYear = resolvedParams.tahun || currentYear;
  const selectedBulan = resolvedParams.bulan || "ALL";
  const selectedKategori = resolvedParams.kategori || "ALL";
  const selectedKehadiran = resolvedParams.kehadiran || "ALL";
  const customStartDate = resolvedParams.startDate || "";
  const customEndDate = resolvedParams.endDate || "";

  let startDate = `${selectedYear}-01-01`;
  let endDate = `${selectedYear}-12-31`;

  if (customStartDate && customEndDate) {
    startDate = customStartDate;
    endDate = customEndDate;
  } else if (selectedBulan && selectedBulan !== "ALL") {
    const monthNum = parseInt(selectedBulan, 10);
    const paddedMonth = monthNum < 10 ? `0${monthNum}` : `${monthNum}`;
    const lastDay = new Date(parseInt(selectedYear, 10), monthNum, 0).getDate();
    startDate = `${selectedYear}-${paddedMonth}-01`;
    endDate = `${selectedYear}-${paddedMonth}-${lastDay < 10 ? `0${lastDay}` : lastDay}`;
  }

  const data = await getRekapKehadiranOpd({
    startDate,
    endDate,
    kategoriAgenda: selectedKategori,
  });

  return (
    <PageShell>
      <PageHeader
        title="Rekapitulasi Kehadiran"
        description="Laporan akumulasi tingkat kehadiran Pegawai pada seluruh kegiatan."
        backHref="/dashboard/presensi"
        backLabel="Kembali ke Presensi Digital"
      />

      <RekapKehadiranView
        initialData={data as any}
        selectedYear={selectedYear}
        selectedBulan={selectedBulan}
        selectedKategori={selectedKategori}
        selectedKehadiran={selectedKehadiran}
        customStartDate={customStartDate}
        customEndDate={customEndDate}
      />
    </PageShell>
  );
}
