import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Plus, FolderKanban, X, ChevronRight, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { formatWita } from "@/lib/date-utils";
import NaskahDinasSearch from "./NaskahDinasSearch";
import NaskahDinasRowActions from "./NaskahDinasRowActions";
import MobileBottomNav from "@/components/dashboard/MobileBottomNav";
import {
  PageShell,
  PageHeader,
  SectionCard,
  PaginationBar,
  EmptyState,
} from "@/components/shared";

function getBadgeColor(jenis: string) {
  switch (jenis) {
    case "SURAT_TUGAS":
      return "bg-emerald-50 text-emerald-700 border-emerald-200/80";
    case "TELAAHAN_STAF":
      return "bg-amber-50 text-amber-700 border-amber-200/80";
    case "SURAT_PERINTAH":
      return "bg-rose-50 text-rose-700 border-rose-200/80";
    case "SURAT_EDARAN_SEKDA":
      return "bg-indigo-50 text-indigo-700 border-indigo-200/80";
    case "SURAT_EDARAN_BUPATI":
      return "bg-purple-50 text-purple-700 border-purple-200/80";
    case "SURAT_UMUM":
      return "bg-blue-50 text-blue-700 border-blue-200/80";
    default:
      return "bg-slate-50 text-slate-700 border-slate-200/80";
  }
}

export const metadata = {
  title: "Tata Naskah Dinas - SIPADIN",
};

export default async function NaskahDinasListPage(props: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const session = await auth();
  if (!session) redirect("/login");

  const resolvedSearchParams = await props.searchParams;
  const page = Math.max(1, Number(resolvedSearchParams?.page) || 1);
  const q = typeof resolvedSearchParams?.q === "string" ? resolvedSearchParams.q : "";
  const jenis = typeof resolvedSearchParams?.jenis === "string" ? resolvedSearchParams.jenis : "all";
  const agenda = typeof resolvedSearchParams?.agenda === "string" ? resolvedSearchParams.agenda : "";

  const limit = 10;
  const skip = (page - 1) * limit;

  const whereClause: Record<string, unknown> = {
    teamId: session.user.teamId,
    isDeleted: false,
  };

  if (q) {
    whereClause.OR = [
      { perihal: { contains: q, mode: "insensitive" } },
      { id: { contains: q, mode: "insensitive" } },
      { agenda: { contains: q, mode: "insensitive" } },
    ];
  }

  if (jenis && jenis !== "all") {
    whereClause.jenisNaskah = jenis;
  }

  if (agenda) {
    whereClause.agenda = agenda;
  }

  const [list, totalData] = await Promise.all([
    prisma.naskahDinas.findMany({
      where: whereClause,
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
      include: { createdBy: { select: { name: true } } },
    }),
    prisma.naskahDinas.count({
      where: whereClause,
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalData / limit));

  const paginationSearchParams: Record<string, string> = {};
  if (q) paginationSearchParams.q = q;
  if (jenis && jenis !== "all") paginationSearchParams.jenis = jenis;
  if (agenda) paginationSearchParams.agenda = agenda;

  return (
    <PageShell>
      <PageHeader
        title="Naskah Dinas"
        description="Kelola pembuatan dan arsip tata naskah dinas."
        actions={
          <div className="hidden lg:flex items-center gap-2">
            <Link href="/dashboard/naskah-dinas/agenda">
              <Button variant="outline" className="shadow-none">
                <FolderKanban className="w-4 h-4" />
                Agenda
              </Button>
            </Link>
            <Link href="/dashboard/naskah-dinas/buat">
              <Button className="shadow-none">
                <Plus className="w-4 h-4" />
                Buat Naskah
              </Button>
            </Link>
          </div>
        }
      />

      {agenda && (
        <div className="surface-card flex items-center justify-between px-4 py-2.5 rounded-xl text-xs">
          <div className="flex items-center gap-2 text-slate-700 min-w-0">
            <FolderKanban className="w-4 h-4 text-primary shrink-0" />
            <span className="truncate">
              Agenda: <strong className="font-semibold text-slate-900">{agenda}</strong>
            </span>
          </div>
          <Link
            href="/dashboard/naskah-dinas"
            className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 font-medium text-xs shrink-0 ml-2"
          >
            <X className="w-3.5 h-3.5" />
            Reset
          </Link>
        </div>
      )}

      <NaskahDinasSearch />

      <SectionCard noPadding>
        {list.length === 0 ? (
          <EmptyState
            icon={<FileText className="w-6 h-6" />}
            title="Belum ada naskah dinas"
            description={
              q || jenis !== "all" || agenda
                ? "Tidak ada naskah dinas yang sesuai dengan filter pencarian."
                : "Mulai buat naskah dinas baru untuk tim Anda."
            }
          />
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block">
              <Table className="table-fixed w-full">
                <TableHeader className="bg-slate-50/70">
                  <TableRow>
                    <TableHead className="w-44">Jenis Naskah</TableHead>
                    <TableHead>Nomor / Perihal</TableHead>
                    <TableHead className="w-32">Tanggal</TableHead>
                    <TableHead className="w-36">Pembuat</TableHead>
                    <TableHead className="w-12 text-center">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {list.map((item) => {
                    const tautanAsli =
                      typeof item.data === "object" &&
                      item.data !== null &&
                      "tautanNaskahAsli" in item.data
                        ? String((item.data as Record<string, unknown>).tautanNaskahAsli || "")
                        : null;

                    return (
                      <TableRow key={item.id} className="hover:bg-slate-50/60">
                        <TableCell className="align-top">
                          <Badge
                            variant="outline"
                            className={`text-[11px] font-medium ${getBadgeColor(item.jenisNaskah)}`}
                          >
                            {item.jenisNaskah.replace(/_/g, " ")}
                          </Badge>
                        </TableCell>
                        <TableCell className="align-top">
                          <Link
                            href={`/dashboard/naskah-dinas/${item.id}`}
                            className="font-medium text-slate-900 hover:text-primary transition-colors block truncate"
                            title={item.nomorSurat || "-"}
                          >
                            {item.nomorSurat || "-"}
                          </Link>
                          <p
                            className="text-xs text-slate-500 mt-0.5 line-clamp-2"
                            title={item.perihal || ""}
                          >
                            {item.perihal || "-"}
                          </p>
                          {item.agenda && (
                            <div className="mt-1.5">
                              <Link
                                href={`/dashboard/naskah-dinas?agenda=${encodeURIComponent(item.agenda)}`}
                              >
                                <Badge
                                  variant="secondary"
                                  className="bg-slate-100 text-slate-700 hover:bg-slate-200/80 text-[10px] px-1.5 py-0 inline-flex items-center gap-1 transition-colors"
                                >
                                  <FolderKanban className="w-2.5 h-2.5" />
                                  <span className="truncate max-w-[220px]">{item.agenda}</span>
                                </Badge>
                              </Link>
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="align-top text-xs font-medium text-slate-700 tabular-nums">
                          {formatWita(item.tanggal, "dd MMM yyyy")}
                        </TableCell>
                        <TableCell className="align-top text-xs text-slate-600">
                          <span className="block truncate" title={item.createdBy.name || ""}>
                            {item.createdBy.name}
                          </span>
                        </TableCell>
                        <TableCell className="align-top text-center">
                          <NaskahDinasRowActions
                            id={item.id}
                            perihal={item.perihal}
                            tautanNaskahAsli={tautanAsli}
                          />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-slate-100">
              {list.map((item) => {
                const tautanAsli =
                  typeof item.data === "object" &&
                  item.data !== null &&
                  "tautanNaskahAsli" in item.data
                    ? String((item.data as Record<string, unknown>).tautanNaskahAsli || "")
                    : null;

                return (
                  <div key={item.id} className="p-3.5 flex items-start justify-between gap-2.5">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge
                          variant="outline"
                          className={`text-[10px] font-medium ${getBadgeColor(item.jenisNaskah)}`}
                        >
                          {item.jenisNaskah.replace(/_/g, " ")}
                        </Badge>
                        <span className="text-[11px] text-slate-500 tabular-nums">
                          {formatWita(item.tanggal, "dd MMM yyyy")}
                        </span>
                      </div>
                      <Link
                        href={`/dashboard/naskah-dinas/${item.id}`}
                        className="block font-semibold text-sm text-slate-900 truncate"
                      >
                        {item.nomorSurat || "-"}
                      </Link>
                      <p className="text-xs text-slate-600 line-clamp-2">{item.perihal || "-"}</p>
                      <div className="flex items-center gap-2 flex-wrap pt-0.5 text-[11px] text-slate-500">
                        <span>{item.createdBy.name}</span>
                        {item.agenda && (
                          <Link
                            href={`/dashboard/naskah-dinas?agenda=${encodeURIComponent(item.agenda)}`}
                            className="inline-flex items-center gap-1 text-primary font-medium truncate max-w-[180px]"
                          >
                            <FolderKanban className="w-3 h-3 shrink-0" />
                            <span className="truncate">{item.agenda}</span>
                          </Link>
                        )}
                      </div>
                    </div>
                    <NaskahDinasRowActions
                      id={item.id}
                      perihal={item.perihal}
                      tautanNaskahAsli={tautanAsli}
                    />
                  </div>
                );
              })}
            </div>

            <div className="border-t border-slate-100 px-4 py-3">
              <PaginationBar
                currentPage={page}
                totalPages={totalPages}
                totalItems={totalData}
                pageSize={limit}
                basePath="/dashboard/naskah-dinas"
                searchParams={paginationSearchParams}
              />
            </div>
          </>
        )}
      </SectionCard>

      <MobileBottomNav
        primaryAction={
          <Link href="/dashboard/naskah-dinas/buat" className="block w-full">
            <Button className="w-full h-10 font-semibold text-xs shadow-none">
              <Plus className="w-4 h-4" />
              Buat Naskah
            </Button>
          </Link>
        }
        secondaryDrawer={{
          title: "Opsi Naskah Dinas",
          description: "Cari dan kelompokkan naskah dinas berdasarkan agenda kegiatan",
          children: (
            <Link
              href="/dashboard/naskah-dinas/agenda"
              className="flex items-center justify-between p-3 rounded-xl hover:bg-slate-50 transition-colors group"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                  <FolderKanban className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-900">
                    Cari Berdasarkan Agenda
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Filter arsip naskah dinas berdasarkan agenda tim
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </Link>
          ),
        }}
      />
    </PageShell>
  );
}
