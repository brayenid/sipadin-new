import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getAkuns } from "@/app/actions/akun";
import AkunList from "./AkunList";
import { PageShell, PageHeader } from "@/components/shared";

export const metadata = {
  title: "Master Akun - SIPADIN",
};

export default async function AkunPage() {
  const session = await auth();

  if (!session || session.user.role !== "SUPER_ADMIN") {
    redirect("/dashboard");
  }

  const initialData = await getAkuns();

  return (
    <PageShell>
      <PageHeader
        title="Master Akun"
        description="Kelola data pengguna aplikasi dan hak akses."
      />

      <AkunList initialData={initialData} />
    </PageShell>
  );
}
