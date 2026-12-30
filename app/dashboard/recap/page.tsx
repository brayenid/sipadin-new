import { getSipadinYearlyRecap } from "@/app/actions/recap";
import SipadinRecapClient from "./SipadinRecapClient";

export const metadata = {
  title: "SIPADIN Recap - Kilas Balik Tahunan",
};

export default async function SipadinRecapPage({
  searchParams,
}: {
  searchParams: Promise<{ tahun?: string }>;
}) {
  const resolved = await searchParams;
  const parsedYear = resolved.tahun ? parseInt(resolved.tahun, 10) : undefined;
  const data = await getSipadinYearlyRecap(
    parsedYear && !Number.isNaN(parsedYear) ? parsedYear : undefined
  );

  return <SipadinRecapClient data={data} />;
}
