import { getAgendaAbsensiList, getPejabatWajibAbsen, getAllPegawaiForBinding } from "@/app/actions/absensi";
import { PageShell } from "@/components/shared";
import AgendaList from "./AgendaList";

export const metadata = {
  title: "Presensi Perangkat Daerah - SIPADIN",
};

export default async function PresensiPage({
  searchParams,
}: {
  searchParams: Promise<{
    tahun?: string;
    bulan?: string;
    startDate?: string;
    endDate?: string;
  }>;
}) {
  const resolvedParams = await searchParams;
  const selectedYear = resolvedParams.tahun || "";
  const selectedBulan = resolvedParams.bulan || "ALL";
  const customStartDate = resolvedParams.startDate || "";
  const customEndDate = resolvedParams.endDate || "";

  let startDate = "";
  let endDate = "";

  if (customStartDate && customEndDate) {
    startDate = customStartDate;
    endDate = customEndDate;
  } else if (selectedYear && selectedBulan && selectedBulan !== "ALL") {
    const monthNum = parseInt(selectedBulan, 10);
    const paddedMonth = monthNum < 10 ? `0${monthNum}` : `${monthNum}`;
    const lastDay = new Date(parseInt(selectedYear, 10), monthNum, 0).getDate();
    startDate = `${selectedYear}-${paddedMonth}-01`;
    endDate = `${selectedYear}-${paddedMonth}-${lastDay < 10 ? `0${lastDay}` : lastDay}`;
  } else if (selectedYear) {
    startDate = `${selectedYear}-01-01`;
    endDate = `${selectedYear}-12-31`;
  }

  const [agendas, pejabatList, allPegawai] = await Promise.all([
    getAgendaAbsensiList({
      startDate: startDate || undefined,
      endDate: endDate || undefined,
    }),
    getPejabatWajibAbsen(),
    getAllPegawaiForBinding(),
  ]);

  return (
    <PageShell>
      <AgendaList
        initialData={agendas as any}
        totalPejabatTerdaftar={pejabatList.length}
        allPegawai={allPegawai as any}
        selectedYear={selectedYear}
        selectedBulan={selectedBulan}
        customStartDate={customStartDate}
        customEndDate={customEndDate}
      />
    </PageShell>
  );
}
