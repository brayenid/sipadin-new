import { getTahunAnggaranSummary } from "@/app/actions/anggaran";
import AnggaranList from "./AnggaranList";
import { auth } from "@/lib/auth";
import { PageShell } from "@/components/shared";

export const metadata = {
  title: "Tahun Anggaran - SIPADIN",
};

export default async function TahunAnggaranPage(props: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const session = await auth();
  const searchParams = await props.searchParams;
  const search = searchParams.q || "";
  const page = parseInt(searchParams.page || "1");

  const result = await getTahunAnggaranSummary(search, page, 12);

  return (
    <PageShell>
      <AnggaranList
        initialData={result.data}
        totalData={result.totalData}
        totalPages={result.totalPages}
        currentPage={page}
        searchQuery={search}
        isSuperAdmin={session?.user?.role === "SUPER_ADMIN"}
      />
    </PageShell>
  );
}
