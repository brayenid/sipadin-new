import { getSipadinYearlyRecap } from "@/app/actions/recap";
import SipadinRecapClient from "./SipadinRecapClient";

export const metadata = {
  title: "SIPADIN Recap - Kilas Balik Tahunan",
};

export default async function SipadinRecapPage({
  searchParams,
}: {
  searchParams: Promise<{ tahun?: string; scope?: string }>;
}) {
  const resolved = await searchParams;
  const parsedYear = resolved.tahun ? parseInt(resolved.tahun, 10) : undefined;
  const data = await getSipadinYearlyRecap({
    tahun: parsedYear && !Number.isNaN(parsedYear) ? parsedYear : undefined,
    scope: resolved.scope,
  });

  return (
    <div style={{ fontFamily: "'Outfit', system-ui, sans-serif" }}>
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700&display=swap"
      />
      <SipadinRecapClient data={data} />
    </div>
  );
}
