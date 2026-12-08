import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getAllPegawaiForBinding } from "@/app/actions/absensi";
import { PageShell, PageHeader } from "@/components/shared";
import AbsensiWizard from "./AbsensiWizard";

export const metadata = {
  title: "Buat Agenda Presensi Baru - SIPADIN",
};

export default async function BuatAgendaPresensiPage() {
  const session = await auth();
  if (!session) redirect("/login");

  const allPegawai = await getAllPegawaiForBinding();

  return (
    <PageShell maxWidthClass="max-w-5xl">
      <PageHeader
        title="Buat Agenda Presensi"
        description="Lengkapi detail kegiatan, tentukan daftar pegawai yang diundang, dan terbitkan tautan presensi."
        backHref="/dashboard/presensi"
        backLabel="Kembali ke Presensi Digital"
      />

      <AbsensiWizard allPegawai={allPegawai as any} />
    </PageShell>
  );
}
