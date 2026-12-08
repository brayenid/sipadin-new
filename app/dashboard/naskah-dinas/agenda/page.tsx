import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import AgendaSearch from "./AgendaSearch";
import AgendaAccordionList, { type AgendaGroup } from "./AgendaAccordionList";
import { PageShell, PageHeader, PaginationBar } from "@/components/shared";

export const metadata = {
  title: "Cari Berdasarkan Agenda - SIPADIN",
};

export default async function AgendaNaskahDinasPage(props: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const resolvedSearchParams = await props.searchParams;
  const page = Math.max(1, Number(resolvedSearchParams?.page) || 1);
  const q = typeof resolvedSearchParams?.q === "string" ? resolvedSearchParams.q.trim() : "";

  const limit = 8;

  const naskahRaw = await prisma.naskahDinas.findMany({
    where: {
      teamId: session.user.teamId,
      isDeleted: false,
      agenda: { not: null },
      ...(q ? { agenda: { contains: q, mode: "insensitive" } } : {}),
    },
    select: {
      id: true,
      jenisNaskah: true,
      nomorSurat: true,
      tanggal: true,
      perihal: true,
      agenda: true,
      createdAt: true,
      createdBy: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const agendaMap: Record<string, AgendaGroup> = {};

  for (const n of naskahRaw) {
    const agendaName = n.agenda?.trim();
    if (!agendaName) continue;

    if (!agendaMap[agendaName]) {
      agendaMap[agendaName] = {
        namaAgenda: agendaName,
        totalBerkas: 0,
        latestTanggal: n.tanggal.toISOString(),
        jenisBreakdown: {},
        berkasList: [],
      };
    }

    agendaMap[agendaName].totalBerkas += 1;

    const jenis = n.jenisNaskah;
    agendaMap[agendaName].jenisBreakdown[jenis] =
      (agendaMap[agendaName].jenisBreakdown[jenis] || 0) + 1;

    agendaMap[agendaName].berkasList.push({
      id: n.id,
      jenisNaskah: n.jenisNaskah,
      nomorSurat: n.nomorSurat,
      tanggal: n.tanggal.toISOString(),
      perihal: n.perihal,
      createdByName: n.createdBy?.name,
    });
  }

  const allGroups = Object.values(agendaMap).sort(
    (a, b) => new Date(b.latestTanggal).getTime() - new Date(a.latestTanggal).getTime()
  );

  const totalAgendas = allGroups.length;
  const totalPages = Math.max(1, Math.ceil(totalAgendas / limit));
  const startIndex = (page - 1) * limit;
  const paginatedGroups = allGroups.slice(startIndex, startIndex + limit);

  return (
    <PageShell>
      <PageHeader
        title="Agenda Naskah Dinas"
        description="Telusuri berkas naskah dinas yang terkelompok berdasarkan agenda kegiatan."
        backHref="/dashboard/naskah-dinas"
        actions={
          <Link href="/dashboard/naskah-dinas/buat">
            <Button className="shadow-none">
              <Plus className="w-4 h-4" />
              Buat Naskah
            </Button>
          </Link>
        }
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <AgendaSearch initialQuery={q} />
        <div className="text-xs text-slate-500 tabular-nums shrink-0">
          Ditemukan <span className="font-semibold text-slate-900">{totalAgendas}</span> agenda
        </div>
      </div>

      <AgendaAccordionList groups={paginatedGroups} />

      {totalPages > 1 && (
        <div className="surface-card rounded-xl px-4 py-3">
          <PaginationBar
            currentPage={page}
            totalPages={totalPages}
            totalItems={totalAgendas}
            pageSize={limit}
            basePath="/dashboard/naskah-dinas/agenda"
            searchParams={q ? { q } : undefined}
          />
        </div>
      )}
    </PageShell>
  );
}
