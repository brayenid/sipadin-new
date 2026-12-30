import { Outfit } from "next/font/google";
import { getSipadinYearlyRecap } from "@/app/actions/recap";
import SipadinRecapClient from "./SipadinRecapClient";

const outfit = Outfit({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  display: "swap",
});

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
    <div className={outfit.className}>
      <SipadinRecapClient data={data} />
    </div>
  );
}
