import { getPegawaisPaginated } from "@/app/actions/pegawai";
import { auth } from "@/lib/auth";
import PegawaiList from "./PegawaiList";
import { PageShell, PageHeader } from "@/components/shared";

export const metadata = {
  title: "Master Pegawai - SIPADIN",
};

export default async function PegawaiPage({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string;
    limit?: string;
    search?: string;
    tab?: string;
    sort?: "nama" | "golongan" | "jabatan" | "instansi";
    dir?: "asc" | "desc";
  }>;
}) {
  const session = await auth();
  const isSuperAdmin = session?.user?.role === "SUPER_ADMIN";
  const sp = await searchParams;

  const data = await getPegawaisPaginated({
    page: Number(sp.page) || 1,
    limit: Number(sp.limit) || 50,
    search: sp.search,
    sort: sp.sort,
    direction: sp.dir,
  });

  return (
    <PageShell>
      <PageHeader
        title="Master Pegawai"
        description="Kelola data pegawai untuk dicantumkan dalam SPJ, presensi, dan naskah dinas."
      />

      <PegawaiList
        initialData={data.items}
        pagination={data.pagination}
        isSuperAdmin={isSuperAdmin}
      />
    </PageShell>
  );
}
