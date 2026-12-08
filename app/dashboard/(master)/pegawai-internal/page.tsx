import { getPegawaisPaginated, getPegawaiInternalStats } from "@/app/actions/pegawai";
import { auth } from "@/lib/auth";
import PegawaiInternalList from "./PegawaiInternalList";
import { PageShell, PageHeader } from "@/components/shared";

export const metadata = {
  title: "Master Pegawai Internal - SIPADIN",
};

export default async function PegawaiInternalPage({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string;
    limit?: string;
    search?: string;
    status?: "ALL" | "INTERNAL" | "EKSTERNAL";
    eselon?: string;
    sort?: "nama" | "golongan" | "jabatan" | "instansi";
    dir?: "asc" | "desc";
  }>;
}) {
  const session = await auth();
  const isSuperAdmin = session?.user?.role === "SUPER_ADMIN";
  const sp = await searchParams;

  const [data, stats] = await Promise.all([
    getPegawaisPaginated({
      page: Number(sp.page) || 1,
      limit: Number(sp.limit) || 50,
      search: sp.search,
      timInternal: sp.status || "ALL",
      eselon: sp.eselon,
      sort: sp.sort,
      direction: sp.dir,
    }),
    getPegawaiInternalStats(),
  ]);

  return (
    <PageShell>
      <PageHeader
        title="Pegawai Internal"
        description="Tentukan pegawai yang masuk ke Tim Internal untuk pencarian personel, SPJ, dan Tata Naskah Dinas."
      />

      <PegawaiInternalList
        initialData={data.items}
        pagination={data.pagination}
        stats={stats}
        isSuperAdmin={isSuperAdmin}
      />
    </PageShell>
  );
}
