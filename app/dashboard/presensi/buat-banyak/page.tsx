import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { PageShell, PageHeader } from "@/components/shared";
import BulkAgendaGrid from "./BulkAgendaGrid";

export const metadata = {
  title: "Buat Banyak Agenda Presensi - SIPADIN",
};

export default async function BuatBanyakAgendaPage() {
  const session = await auth();
  if (!session) redirect("/login");

  return (
    <PageShell>
      <PageHeader
        title="Buat Banyak Agenda"
        description="Input atau tempel (paste) banyak agenda presensi sekaligus bergaya tabel Excel."
        backHref="/dashboard/presensi"
      />

      <BulkAgendaGrid />
    </PageShell>
  );
}
