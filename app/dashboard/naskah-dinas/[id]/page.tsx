import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import NaskahDinasDeleteButton from "../NaskahDinasDeleteButton";
import FormSuratTugas from "./FormSuratTugas";
import FormTelaahanStaf from "./FormTelaahanStaf";
import FormSuratPerintah from "./FormSuratPerintah";
import FormSuratEdaran from "./FormSuratEdaran";
import FormSuratEdaranBupati from "./FormSuratEdaranBupati";
import FormSuratUmum from "./FormSuratUmum";
import FormNotula from "./FormNotula";
import { PageShell, PageHeader } from "@/components/shared";

export const metadata = {
  title: "Edit Naskah Dinas - SIPADIN",
};

export default async function NaskahDinasDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  if (!session) redirect("/login");

  const { id } = await params;

  const naskah = await prisma.naskahDinas.findFirst({
    where: { id, teamId: session.user.teamId },
  });

  if (!naskah) {
    redirect("/dashboard/naskah-dinas");
  }

  const pegawais = await prisma.pegawai
    .findMany({
      where: { teamId: session.user.teamId, timInternal: true },
      orderBy: { nama: "asc" },
    })
    .then(async (internalList) => {
      if (internalList.length > 0) return internalList;
      return prisma.pegawai.findMany({
        where: { teamId: session.user.teamId },
        orderBy: { nama: "asc" },
      });
    });

  const formattedJenis = naskah.jenisNaskah
    .replace(/[^a-zA-Z]/g, " ")
    .split(" ")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");

  return (
    <PageShell>
      <PageHeader
        title={`Edit ${formattedJenis}`}
        description="Lengkapi data untuk menghasilkan dokumen PDF yang sesuai."
        backHref="/dashboard/naskah-dinas"
        actions={<NaskahDinasDeleteButton id={naskah.id} redirectAfterDelete />}
      />

      {(() => {
        switch (naskah.jenisNaskah) {
          case "SURAT_TUGAS":
            return <FormSuratTugas naskah={naskah} pegawaiList={pegawais} />;
          case "TELAAHAN_STAF":
            return <FormTelaahanStaf naskah={naskah} pegawaiList={pegawais} />;
          case "SURAT_PERINTAH":
            return <FormSuratPerintah naskah={naskah} pegawaiList={pegawais} />;
          case "SURAT_EDARAN_SEKDA":
            return <FormSuratEdaran naskah={naskah} pegawaiList={pegawais} />;
          case "SURAT_EDARAN_BUPATI":
            return <FormSuratEdaranBupati naskah={naskah} pegawaiList={pegawais} />;
          case "SURAT_UMUM":
            return <FormSuratUmum naskah={naskah} pegawaiList={pegawais} />;
          case "NOTULA":
            return <FormNotula naskah={naskah} pegawaiList={pegawais} />;
          default:
            return null;
        }
      })()}
    </PageShell>
  );
}
