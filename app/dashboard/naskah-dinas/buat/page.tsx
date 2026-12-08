import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import NaskahDinasWizard from "./NaskahDinasWizard";
import { PageShell, PageHeader } from "@/components/shared";

export const metadata = {
  title: "Buat Naskah Dinas Baru - SIPADIN",
};

export default async function NaskahDinasBuatPage() {
  const session = await auth();
  if (!session) redirect("/login");

  return (
    <PageShell>
      <PageHeader
        title="Buat Naskah Dinas"
        description="Pilih jenis dokumen dan isi informasi dasar sebelum melengkapi detail."
        backHref="/dashboard/naskah-dinas"
      />

      <NaskahDinasWizard />
    </PageShell>
  );
}
