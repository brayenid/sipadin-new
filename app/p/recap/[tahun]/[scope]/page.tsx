import { notFound } from "next/navigation";
import { getPublicSipadinYearlyRecap } from "@/app/actions/recap";
import SipadinRecapClient from "@/app/dashboard/recap/SipadinRecapClient";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ tahun: string; scope: string }>;
}) {
  const { tahun, scope } = await params;
  const parsedYear = parseInt(tahun, 10) || new Date().getFullYear();
  const data = await getPublicSipadinYearlyRecap({ tahun: parsedYear, scope });

  if (!data) {
    return { title: "SIPADIN Recap Tidak Ditemukan" };
  }

  return {
    title: `SIPADIN Recap ${data.tahun} — ${data.teamName}`,
    description: `Kilas balik tahunan ${data.teamName}: ${data.spj.total} SPJ, ${data.spj.kelengkapanPersen}% dokumen lengkap, ${data.presensi.totalAgenda} agenda presensi.`,
  };
}

export default async function PublicSipadinRecapPage({
  params,
}: {
  params: Promise<{ tahun: string; scope: string }>;
}) {
  const { tahun, scope } = await params;
  const parsedYear = parseInt(tahun, 10);

  if (Number.isNaN(parsedYear) || parsedYear < 2020 || parsedYear > 2100) {
    notFound();
  }

  const data = await getPublicSipadinYearlyRecap({
    tahun: parsedYear,
    scope: decodeURIComponent(scope),
  });

  if (!data) {
    notFound();
  }

  return (
    <div style={{ fontFamily: "'Outfit', system-ui, sans-serif" }}>
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700&display=swap"
      />
      <SipadinRecapClient data={data} isPublic />
    </div>
  );
}
