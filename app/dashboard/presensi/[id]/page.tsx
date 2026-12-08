import { getAgendaAbsensiDetail, getAllPegawaiForBinding } from "@/app/actions/absensi";
import { Camera, MapPin } from "lucide-react";
import { PageShell, PageHeader, StatusBadge } from "@/components/shared";
import ChecklistForm from "./ChecklistForm";

export const metadata = {
  title: "Kelola Kehadiran Agenda - SIPADIN",
};

export default async function AgendaDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [agenda, allPegawai] = await Promise.all([
    getAgendaAbsensiDetail(id),
    getAllPegawaiForBinding(),
  ]);

  const badges =
    agenda.requirePhoto || agenda.requireLocation ? (
      <div className="flex items-center gap-1">
        {agenda.requirePhoto && (
          <StatusBadge
            tone="primary"
            className="px-1.5 py-1"
            title="Wajib Foto Selfie"
            aria-label="Wajib Foto Selfie"
          >
            <Camera className="size-3.5" />
          </StatusBadge>
        )}
        {agenda.requireLocation && (
          <StatusBadge
            tone="primary"
            className="px-1.5 py-1"
            title="Wajib Kunci GPS"
            aria-label="Wajib Kunci GPS"
          >
            <MapPin className="size-3.5" />
          </StatusBadge>
        )}
      </div>
    ) : undefined;

  return (
    <PageShell>
      <PageHeader
        title={agenda.namaKegiatan}
        backHref="/dashboard/presensi"
        backLabel="Kembali ke Daftar Agenda"
        badge={badges}
      />

      <ChecklistForm agenda={agenda as any} allPegawai={allPegawai} />
    </PageShell>
  );
}
