import { spjVisibilityFilter } from "@/lib/spj-visibility";
import { auth } from "@/lib/auth";
import {
  FileText,
  TrendingDown,
  Wallet,
  ClipboardList,
  Plus,
  Eye,
  ArrowUpRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  PageShell,
  PageHeader,
  SummaryGrid,
  SummaryCard,
  SectionCard,
  StatusBadge,
  EmptyState,
} from "@/components/shared";
import { prisma } from "@/lib/prisma";
import { formatCurrency } from "@/lib/utils";
import { formatWita } from "@/lib/date-utils";
import SerapanAnggaranCard from "./SerapanAnggaranCard";
import KelengkapanBerkasCards from "./KelengkapanBerkasCards";
import { getTahunAnggaranDetail } from "@/app/actions/anggaran";
import MobileBottomNav from "@/components/dashboard/MobileBottomNav";

export const metadata = {
  title: "Dashboard - SIPADIN",
};

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user) return null;

  // Ambil data statistik dari database berdasarkan teamId
  const teamId = session.user.teamId;

  // 1. Cari Tahun Anggaran terbaru
  const recentTahunRows = await prisma.tahunAnggaran.findMany({
    orderBy: { tahun: 'desc' },
    take: 4,
    select: { tahun: true }
  });
  const recentTahunList = recentTahunRows.map(r => r.tahun);
  
  const activeTahunAnggaranId = recentTahunRows.length > 0 ? (await prisma.tahunAnggaran.findFirst({ where: { tahun: recentTahunList[0] } }))?.id : undefined;
  const activeTahunString = recentTahunList[0] || "Semua Tahun";

  let initialSerapanData = null;
  if (recentTahunList.length > 0) {
    try {
      initialSerapanData = await getTahunAnggaranDetail(recentTahunList[0]);
    } catch (e) {
      console.error(e);
    }
  }

  const isSuperAdmin = session.user.role === 'SUPER_ADMIN';

  const hiddenFilter = await spjVisibilityFilter(session.user.role);
  const spjWhereFilter = isSuperAdmin 
    ? {
        isDeleted: false,
        ...(activeTahunAnggaranId ? { kodeRekening: { subKegiatan: { kegiatan: { tahunAnggaranId: activeTahunAnggaranId } } } } : {})
      }
    : {
        isDeleted: false,
        createdById: session.user.id,
        ...hiddenFilter,
        ...(activeTahunAnggaranId ? { kodeRekening: { subKegiatan: { kegiatan: { tahunAnggaranId: activeTahunAnggaranId } } } } : {})
      };

  // 2. Total SPJ di tahun berjalan
  const totalSpjCount = await prisma.spj.count({
    where: spjWhereFilter,
  });

  // 3. SPJ Perjadin di tahun berjalan
  const spjPerjadinCount = await prisma.spj.count({
    where: { ...spjWhereFilter, jenisSpj: "PERJADIN" },
  });

  // 4. Total Pengeluaran di tahun berjalan
  const spjAggregation = await prisma.spj.aggregate({
    where: spjWhereFilter,
    _sum: { totalPengeluaran: true },
  });
  const totalPengeluaran = spjAggregation._sum.totalPengeluaran || BigInt(0);

  // 5. Sisa Saldo di tahun berjalan
  const rekeningFilter = {
    ...(activeTahunAnggaranId ? { subKegiatan: { kegiatan: { tahunAnggaranId: activeTahunAnggaranId } } } : {}),
    ...(!isSuperAdmin ? { subKegiatan: { users: { some: { id: session.user.id } } } } : {})
  };

  const rekeningAggregation = await prisma.kodeRekening.aggregate({
    where: rekeningFilter,
    _sum: {
      sisaSaldo: true,
      saldoAwal: true
    }
  });
  const totalSisaSaldo = rekeningAggregation._sum.sisaSaldo || BigInt(0);
  const totalPagu = rekeningAggregation._sum.saldoAwal || BigInt(0);

  // 6. Recent SPJs
  const recentSpjs = await prisma.spj.findMany({
    where: spjWhereFilter,
    orderBy: { createdAt: 'desc' },
    take: 5,
    include: {
      perjadinDetail: true,
      maminDetail: {
        include: { vendor: true }
      },
      roster: true,
      kodeRekening: {
        include: {
          subKegiatan: {
            include: {
              kegiatan: true
            }
          }
        }
      }
    }
  });

  // 7. SPJ per Jenis SPJ di tahun berjalan
  const allSpjThisYear = await prisma.spj.findMany({
    where: spjWhereFilter,
    select: { jenisSpj: true, totalPengeluaran: true }
  });
  
  const spjPerJenisMap: Record<string, { count: number, total: bigint }> = {
    PERJADIN: { count: 0, total: BigInt(0) },
    MAKAN_MINUM: { count: 0, total: BigInt(0) },
    HONORARIUM: { count: 0, total: BigInt(0) },
    OPERASIONAL: { count: 0, total: BigInt(0) },
  };
  
  allSpjThisYear.forEach(spj => {
    if (spjPerJenisMap[spj.jenisSpj]) {
      spjPerJenisMap[spj.jenisSpj].count += 1;
      spjPerJenisMap[spj.jenisSpj].total += spj.totalPengeluaran;
    }
  });

  const spjPerJenis = Object.entries(spjPerJenisMap)
    .filter(([_, data]) => data.count > 0 || data.total > BigInt(0))
    .map(([jenis, data]) => ({ jenis, ...data }))
    .sort((a, b) => Number(b.total - a.total));

  const maxTotalSpjJenis = spjPerJenis.reduce((max, curr) => curr.total > max ? curr.total : max, BigInt(0));

  // 8. Naskah Dinas summary
  const naskahFilter = isSuperAdmin ? { isDeleted: false } : { isDeleted: false, createdById: session.user.id };
  const naskahDinasGrouped = await prisma.naskahDinas.groupBy({
    by: ['jenisNaskah'],
    where: naskahFilter,
    _count: { _all: true }
  });
  
  const totalNaskah = naskahDinasGrouped.reduce((acc, curr) => acc + curr._count._all, 0);
  
  const formatEnumName = (jenis: string) => {
    return jenis.split('_').map(w => w.charAt(0) + w.slice(1).toLowerCase()).join(' ');
  };

  // 9. Rekap Perjalanan Dinas (Leaderboard Pegawai)
  const rosterPerjadin = await prisma.spjRosterItem.groupBy({
    by: ['pegawaiId'],
    where: {
      spj: {
        jenisSpj: 'PERJADIN',
        ...spjWhereFilter
      }
    },
    _count: {
      spjId: true
    },
    orderBy: {
      _count: { spjId: 'desc' }
    }
  });

  const pegawaiIds = rosterPerjadin.map((r) => r.pegawaiId);
  const pegawaiList = await prisma.pegawai.findMany({
    where: { id: { in: pegawaiIds } },
    select: { id: true, nama: true }
  });

  const rekapPerjadin = rosterPerjadin.map((r) => ({
    pegawai: pegawaiList.find((p) => p.id === r.pegawaiId),
    count: r._count.spjId
  }));

  // 10. Kelengkapan Berkas SPJ (Tautan Data Dukung Google Drive)
  const spjsForDrive = await prisma.spj.findMany({
    where: spjWhereFilter,
    select: { driveUrl: true, metaDokumen: true }
  });
  const totalSpjDrive = spjsForDrive.length;
  const spjWithDriveCount = spjsForDrive.filter(s => {
    const url = s.driveUrl || (s.metaDokumen as any)?.driveUrl;
    return typeof url === 'string' && url.trim().length > 0;
  }).length;
  const spjWithoutDriveCount = totalSpjDrive - spjWithDriveCount;
  const spjDrivePercent = totalSpjDrive > 0 ? (spjWithDriveCount / totalSpjDrive) * 100 : 0;

  // 11. Kelengkapan Bukti Scan Naskah Dinas (Tautan Berkas Fisik / Google Drive)
  const naskahForScan = await prisma.naskahDinas.findMany({
    where: naskahFilter,
    select: { data: true }
  });
  const totalNaskahScan = naskahForScan.length;
  const naskahWithScanCount = naskahForScan.filter(n => {
    const data = n.data as any;
    const url = data?.tautanNaskahAsli || data?.driveUrl;
    return typeof url === 'string' && url.trim().length > 0;
  }).length;
  const naskahWithoutScanCount = totalNaskahScan - naskahWithScanCount;
  const naskahScanPercent = totalNaskahScan > 0 ? (naskahWithScanCount / totalNaskahScan) * 100 : 0;

  const renderTanggalRange = (spj: any) => {
    if (spj.jenisSpj === 'PERJADIN' && spj.perjadinDetail) {
      const start = formatWita(spj.perjadinDetail.tglBerangkat, 'dd MMM yyyy');
      const end = formatWita(spj.perjadinDetail.tglKembali, 'dd MMM yyyy');
      
      const startParts = start.split(' ');
      const endParts = end.split(' ');
      
      if (startParts[1] === endParts[1] && startParts[2] === endParts[2]) {
        return `${startParts[0]} - ${end}`;
      }
      return `${start} - ${end}`;
    }
    
    return formatWita(spj.tanggalSpj, 'dd MMMM yyyy');
  };

  const getJenisBadge = (jenis: string) => {
    if (jenis === "PERJADIN") {
      return <StatusBadge tone="primary">Perjalanan Dinas</StatusBadge>;
    }
    if (jenis === "MAKAN_MINUM") {
      return <StatusBadge tone="warning">Makan/Minum & ATK</StatusBadge>;
    }
    return <StatusBadge tone="info">Honorarium</StatusBadge>;
  };

  return (
    <PageShell>
      {/* Header */}
      <PageHeader
        title="Ikhtisar Dashboard"
        description="Pantau ringkasan anggaran dan progres penyelesaian Surat Pertanggungjawaban (SPJ)."
        badge={<StatusBadge tone="primary">TA {activeTahunString}</StatusBadge>}
        actions={
          <Link href="/dashboard/spj/buat">
            <Button size="sm">
              <Plus className="size-3.5" />
              Buat SPJ
            </Button>
          </Link>
        }
      />

      {/* Summary Grid: 2x2 di mobile, 4 kolom di desktop */}
      <SummaryGrid columns={4}>
        <SummaryCard
          title="Total SPJ"
          value={totalSpjCount.toString()}
          subtitle={`TA ${activeTahunString}`}
          icon={<ClipboardList />}
          tone="primary"
        />
        <SummaryCard
          title="Total Pagu"
          value={formatCurrency(totalPagu.toString())}
          subtitle={`TA ${activeTahunString}`}
          icon={<FileText />}
          tone="primary"
        />
        <SummaryCard
          title="Total Pengeluaran"
          value={formatCurrency(totalPengeluaran.toString())}
          subtitle={`TA ${activeTahunString}`}
          icon={<TrendingDown />}
          tone="rose"
        />
        <SummaryCard
          title="Sisa Saldo"
          value={formatCurrency(totalSisaSaldo.toString())}
          subtitle={`TA ${activeTahunString}`}
          icon={<Wallet />}
          tone="emerald"
        />
      </SummaryGrid>

      {/* Baris Kelengkapan Data Dukung & Bukti Scan (URL Drive) */}
      <KelengkapanBerkasCards
        spjData={{
          total: totalSpjDrive,
          withDrive: spjWithDriveCount,
          withoutDrive: spjWithoutDriveCount,
          percent: spjDrivePercent,
        }}
        naskahData={{
          total: totalNaskahScan,
          withScan: naskahWithScanCount,
          withoutScan: naskahWithoutScanCount,
          percent: naskahScanPercent,
        }}
        activeTahun={activeTahunString}
      />

      {/* Baris Kedua: SPJ Per Jenis, Naskah Dinas & Rekap Perjadin */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-3">
        {/* Grafik SPJ Per Jenis (2 Kolom) */}
        <SectionCard
          title="Distribusi Pengeluaran"
          description={`Berdasarkan jenis SPJ sepanjang TA ${activeTahunString}.`}
          className="lg:col-span-2"
        >
          <div className="space-y-2.5">
            {spjPerJenis.length === 0 && (
              <p className="text-xs text-muted-foreground">Belum ada data pengeluaran.</p>
            )}
            {spjPerJenis.map((item, i) => {
              const percentage =
                maxTotalSpjJenis > BigInt(0)
                  ? Number((item.total * BigInt(100)) / maxTotalSpjJenis)
                  : 0;

              return (
                <div key={i} className="flex items-center gap-3 text-xs">
                  <div
                    className="w-24 sm:w-28 text-muted-foreground font-medium truncate shrink-0"
                    title={formatEnumName(item.jenis)}
                  >
                    {formatEnumName(item.jenis)}
                  </div>
                  <div className="flex-1 h-3 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary rounded-full transition-all duration-500"
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                  <div className="w-24 text-right text-foreground font-semibold whitespace-nowrap tabular-nums shrink-0">
                    {formatCurrency(item.total.toString())}
                  </div>
                </div>
              );
            })}
          </div>
        </SectionCard>

        {/* Naskah Dinas Summary (1 Kolom) */}
        <SectionCard
          title="Naskah Dinas"
          description="Dokumen yang telah dibuat."
          contentClassName="flex-1 flex flex-col"
          footer={
            <Link href="/dashboard/naskah-dinas" className="block">
              <Button variant="outline" size="sm" className="w-full text-muted-foreground hover:text-foreground">
                Kelola Naskah Dinas
                <ArrowUpRight className="size-3.5" />
              </Button>
            </Link>
          }
        >
          <div className="mb-3">
            <p className="text-2xl font-bold text-foreground tracking-tight tabular-nums">{totalNaskah}</p>
            <p className="text-[11px] font-medium text-muted-foreground">Total Keseluruhan</p>
          </div>

          <div className="overflow-y-auto max-h-44 space-y-1.5 flex-1 pr-0.5">
            {naskahDinasGrouped.length === 0 ? (
              <p className="text-xs text-muted-foreground">Belum ada naskah dinas.</p>
            ) : (
              naskahDinasGrouped.map((group, idx) => (
                <div
                  key={idx}
                  className="flex justify-between items-center px-2.5 py-1.5 rounded-lg bg-muted/40 border border-border/50"
                >
                  <span
                    className="text-xs font-medium text-muted-foreground truncate"
                    title={formatEnumName(group.jenisNaskah)}
                  >
                    {formatEnumName(group.jenisNaskah)}
                  </span>
                  <StatusBadge tone="neutral" className="ml-2 tabular-nums">
                    {group._count._all}
                  </StatusBadge>
                </div>
              ))
            )}
          </div>
        </SectionCard>

        {/* Rekap Perjadin Summary (1 Kolom) */}
        <SectionCard
          title="Rekap Perjadin"
          description={`Seluruh pegawai Perjadin TA ${activeTahunString}.`}
          contentClassName="flex-1 flex flex-col"
          footer={
            <Link href="/dashboard/rekap-perjadin" className="block">
              <Button variant="outline" size="sm" className="w-full text-muted-foreground hover:text-foreground">
                Lihat Semua
                <ArrowUpRight className="size-3.5" />
              </Button>
            </Link>
          }
        >
          <div className="overflow-y-auto max-h-52 space-y-1.5 flex-1 pr-0.5">
            {rekapPerjadin.length === 0 ? (
              <p className="text-xs text-muted-foreground">Belum ada rekap perjalanan dinas.</p>
            ) : (
              rekapPerjadin.map((item, idx) => (
                <div
                  key={idx}
                  className="flex justify-between items-center px-2.5 py-1.5 rounded-lg bg-muted/40 border border-border/50"
                >
                  <span
                    className="text-xs font-medium text-muted-foreground truncate"
                    title={item.pegawai?.nama}
                  >
                    {item.pegawai?.nama || "Unknown"}
                  </span>
                  <StatusBadge tone="primary" className="ml-2 tabular-nums shrink-0">
                    {item.count}x
                  </StatusBadge>
                </div>
              ))
            )}
          </div>
        </SectionCard>
      </div>

      {/* Baris Ketiga: Serapan Anggaran & SPJ Terbaru */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        {/* Serapan Anggaran */}
        <SerapanAnggaranCard
          tahunList={recentTahunList}
          initialData={initialSerapanData}
        />

        {/* Recent SPJs */}
        <SectionCard
          title="SPJ Terbaru"
          description="Daftar Surat Pertanggungjawaban yang terakhir kali dibuat."
          className="lg:col-span-2"
          noPadding
          actions={
            recentSpjs.length > 0 ? (
              <Link href="/dashboard/spj">
                <Button variant="outline" size="xs">
                  Lihat Semua
                </Button>
              </Link>
            ) : undefined
          }
        >
          {recentSpjs.length === 0 ? (
            <EmptyState
              title="Belum ada SPJ"
              description="Surat Pertanggungjawaban yang baru dibuat akan muncul di sini."
            />
          ) : (
            <>
              {/* Desktop: Fixed Anti-Melar Table */}
              <div className="hidden md:block w-full">
                <Table className="table-fixed w-full">
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="w-28">Tanggal</TableHead>
                      <TableHead className="w-36">Jenis</TableHead>
                      <TableHead>Perihal</TableHead>
                      <TableHead className="w-32 text-right">Total</TableHead>
                      <TableHead className="w-11 text-right"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recentSpjs.map((spj) => (
                      <TableRow key={spj.id}>
                        <TableCell className="font-medium whitespace-nowrap tabular-nums text-xs text-muted-foreground">
                          {renderTanggalRange(spj)}
                        </TableCell>
                        <TableCell>{getJenisBadge(spj.jenisSpj)}</TableCell>
                        <TableCell>
                          <p className="line-clamp-2 text-[13px] text-foreground" title={spj.perihal || "-"}>
                            {spj.perihal || "-"}
                          </p>
                        </TableCell>
                        <TableCell className="text-right font-semibold whitespace-nowrap tabular-nums">
                          {formatCurrency(spj.totalPengeluaran.toString())}
                        </TableCell>
                        <TableCell className="text-right">
                          <Link href={`/dashboard/spj/${spj.id}`} aria-label="Lihat detail SPJ">
                            <Button variant="ghost" size="icon-sm" className="text-muted-foreground hover:text-primary">
                              <Eye className="size-4" />
                            </Button>
                          </Link>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile: Compact List Cards */}
              <div className="md:hidden divide-y divide-border/60">
                {recentSpjs.map((spj) => (
                  <Link
                    key={spj.id}
                    href={`/dashboard/spj/${spj.id}`}
                    className="block p-3 active:bg-muted/50 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      {getJenisBadge(spj.jenisSpj)}
                      <span className="text-[11px] text-muted-foreground tabular-nums">
                        {renderTanggalRange(spj)}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-foreground line-clamp-2">
                      {spj.perihal || "-"}
                    </p>
                    <div className="mt-1.5 flex items-center justify-between">
                      <span className="text-xs font-bold text-foreground tabular-nums">
                        {formatCurrency(spj.totalPengeluaran.toString())}
                      </span>
                      <span className="text-[11px] text-primary font-medium inline-flex items-center gap-0.5">
                        Detail <ArrowUpRight className="size-3" />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </>
          )}
        </SectionCard>
      </div>

      {/* Floating Bottom Menu for Mobile */}
      <MobileBottomNav />
    </PageShell>
  );
}
