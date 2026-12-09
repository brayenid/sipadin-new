import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Eye, ExternalLink, CheckCircle2, Clock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  PageShell,
  PageHeader,
  SectionCard,
  StatusBadge,
  PaginationBar,
  EmptyState,
} from '@/components/shared'
import SpjFilters from './SpjFilters'
import { spjVisibilityFilter, isSpjHidden } from '@/lib/spj-visibility'
import SpjHeaderActions from './SpjHeaderActions'
import SpjRowActions from './SpjRowActions'
import SpjTerbayarBadge from './SpjTerbayarBadge'
import SpjMobileNav from './SpjMobileNav'
import { Prisma } from '@prisma/client'
import { formatWita } from '@/lib/date-utils'

export const metadata = {
  title: 'Daftar SPJ - SIPADIN'
}

export default async function SpjListPage({
  searchParams
}: {
  searchParams: Promise<{ page?: string; search?: string; jenis?: string }>
}) {
  const session = await auth()
  if (!session) redirect('/login')

  const sp = await searchParams

  const page = Number(sp?.page) || 1
  const limit = 10
  const skip = (page - 1) * limit
  const searchQuery = sp?.search || ''
  const jenisQuery = sp?.jenis || ''

  const whereClause: Prisma.SpjWhereInput = {
    isDeleted: false,
    ...(await spjVisibilityFilter(session.user.role)),
    ...(session.user.role === 'SUPER_ADMIN' ? {} : { createdById: session.user.id }),
    ...(jenisQuery ? { jenisSpj: jenisQuery as any } : {}),
    ...(searchQuery
      ? {
          OR: [
            { kodeRekening: { judulRekening: { contains: searchQuery, mode: 'insensitive' } } },
            { roster: { some: { nama: { contains: searchQuery, mode: 'insensitive' } } } },
            { perihal: { contains: searchQuery, mode: 'insensitive' } },
            { perjadinDetail: { tempatTujuan: { contains: searchQuery, mode: 'insensitive' } } },
            { maminDetail: { vendor: { namaVendor: { contains: searchQuery, mode: 'insensitive' } } } }
          ]
        }
      : {})
  }

  const [spjList, totalData, internalPegawais] = await Promise.all([
    prisma.spj.findMany({
      where: whereClause,
      include: {
        kodeRekening: true,
        perjadinDetail: true,
        maminDetail: { include: { vendor: true } },
        roster: true,
        buktiDukung: {
          orderBy: { createdAt: 'desc' },
          select: { id: true, fileUrl: true, judul: true, jumlahHalaman: true }
        },
        pembayaran: {
          select: { nominal: true }
        }
      },
      orderBy: [
        { tanggalSpj: 'desc' },
        { createdAt: 'desc' }
      ],
      skip,
      take: limit
    }),
    prisma.spj.count({
      where: whereClause
    }),
    prisma.pegawai.findMany({
      where: session.user.role === 'SUPER_ADMIN'
        ? { timInternal: true }
        : { teamId: session.user.teamId, timInternal: true },
      orderBy: { nama: 'asc' },
      select: {
        id: true,
        nama: true,
        nip: true,
        jabatan: true,
        pangkat: true,
        golongan: true,
        instansi: true,
      }
    }).then(async (list) => {
      if (list.length > 0) return list
      return prisma.pegawai.findMany({
        where: session.user.role === 'SUPER_ADMIN' ? undefined : { teamId: session.user.teamId },
        orderBy: { nama: 'asc' },
        select: {
          id: true,
          nama: true,
          nip: true,
          jabatan: true,
          pangkat: true,
          golongan: true,
          instansi: true,
        }
      })
    })
  ])

  const totalPages = Math.ceil(totalData / limit)

  const formatRupiah = (val: bigint) => {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(
      Number(val)
    )
  }

  const renderTanggalRange = (spj: any) => {
    if (spj.jenisSpj === 'PERJADIN' && spj.perjadinDetail) {
      const start = formatWita(spj.perjadinDetail.tglBerangkat, 'dd MMM yyyy');
      const end = formatWita(spj.perjadinDetail.tglKembali, 'dd MMM yyyy');
      
      // Jika bulannya sama, persingkat (misal: 12 - 15 Okt 2026)
      const startParts = start.split(' ');
      const endParts = end.split(' ');
      
      if (startParts[1] === endParts[1] && startParts[2] === endParts[2]) {
        return `${startParts[0]} - ${end}`;
      }
      return `${start} - ${end}`;
    }
    
    return formatWita(spj.tanggalSpj, 'dd MMM yyyy');
  }

  const getJenisBadge = (jenis: string) => {
    switch (jenis) {
      case 'PERJADIN':
        return <StatusBadge tone="primary">Perjalanan Dinas</StatusBadge>
      case 'MAKAN_MINUM':
        return <StatusBadge tone="warning">Makan/Minum &amp; ATK</StatusBadge>
      case 'HONORARIUM':
        return <StatusBadge tone="info">Honorarium</StatusBadge>
      default:
        return <StatusBadge tone="neutral">{jenis}</StatusBadge>
    }
  }

  const createPageUrl = (targetPage: number) => {
    const params = new URLSearchParams()
    if (targetPage > 1) params.set('page', targetPage.toString())
    if (searchQuery) params.set('search', searchQuery)
    if (jenisQuery) params.set('jenis', jenisQuery)
    return `/dashboard/spj?${params.toString()}`
  }

  const renderArsipLink = (spj: any) => {
    const r2Files = spj.buktiDukung || []
    const driveLink = spj.driveUrl || (spj.metaDokumen as any)?.driveUrl || null
    if (r2Files.length === 1) {
      return (
        <a
          href={r2Files[0].fileUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-500/10 hover:bg-emerald-500/15 border border-emerald-500/20 px-2 py-0.5 rounded-md transition-colors whitespace-nowrap"
          title={r2Files[0].judul}
        >
          <ExternalLink className="size-3" />
          PDF ({r2Files[0].jumlahHalaman})
        </a>
      )
    }
    if (r2Files.length > 1) {
      return (
        <Link
          href={`/dashboard/spj/${spj.id}`}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-500/10 hover:bg-emerald-500/15 border border-emerald-500/20 px-2 py-0.5 rounded-md transition-colors whitespace-nowrap"
        >
          <Eye className="size-3" />
          {r2Files.length} PDF
        </Link>
      )
    }
    if (driveLink) {
      return (
        <a
          href={driveLink}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary bg-primary/10 hover:bg-primary/15 border border-primary/20 px-2 py-0.5 rounded-md transition-colors whitespace-nowrap"
        >
          <ExternalLink className="size-3" />
          Drive
        </a>
      )
    }
    return <span className="text-[11px] text-muted-foreground/70 italic">Belum ada</span>
  }

  return (
    <PageShell>
      <PageHeader
        title="Daftar SPJ"
        description="Kelola dan pantau seluruh Surat Pertanggungjawaban."
        badge={
          <StatusBadge tone="neutral" className="tabular-nums">
            {totalData} SPJ
          </StatusBadge>
        }
        actions={<SpjHeaderActions pegawaiList={internalPegawais} />}
      />

      <SpjFilters />

      <SectionCard
        noPadding
        footer={
          totalData > 0 ? (
            <PaginationBar
              currentPage={page}
              totalPages={totalPages}
              totalItems={totalData}
              pageSize={limit}
              basePath="/dashboard/spj"
              searchParams={{
                search: searchQuery || undefined,
                jenis: jenisQuery || undefined,
              }}
              itemLabel="SPJ"
            />
          ) : undefined
        }
      >
        {spjList.length === 0 ? (
          <EmptyState
            title="Belum ada SPJ"
            description="Coba ubah kata kunci pencarian atau buat SPJ baru."
          />
        ) : (
          <>
            {/* Desktop: Anti-Melar Fixed Table */}
            <div className="hidden md:block w-full">
              <Table className="table-fixed w-full">
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-44">Tanggal</TableHead>
                    <TableHead className="w-36">Jenis</TableHead>
                    <TableHead className="max-w-[260px]">Keterangan</TableHead>
                    <TableHead className="w-24 text-center">Arsip</TableHead>
                    <TableHead className="w-32 text-right">Total Biaya</TableHead>
                    <TableHead className="w-24 text-right"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {spjList.map((spj) => (
                    <TableRow key={spj.id}>
                      <TableCell className="font-medium whitespace-normal leading-snug tabular-nums text-xs text-muted-foreground">
                        {renderTanggalRange(spj)}
                      </TableCell>
                      <TableCell>{getJenisBadge(spj.jenisSpj)}</TableCell>
                      <TableCell className="max-w-[260px]">
                        <div className="flex flex-col gap-1 min-w-0 overflow-hidden">
                          {spj.jenisSpj === 'MAKAN_MINUM' ? (
                            <>
                              <span className="font-medium text-foreground line-clamp-2 leading-snug" title={spj.perihal || ''}>
                                {spj.perihal || '-'}
                              </span>
                              <span className="text-[11px] text-muted-foreground truncate" title={spj.maminDetail?.vendor?.namaVendor || ''}>
                                Vendor: {spj.maminDetail?.vendor?.namaVendor || '-'}
                              </span>
                            </>
                          ) : spj.jenisSpj === 'HONORARIUM' ? (
                            <>
                              <span className="font-medium text-foreground line-clamp-2 leading-snug" title={spj.perihal || ''}>
                                {spj.perihal || '-'}
                              </span>
                              <span className="text-[11px] text-muted-foreground truncate capitalize">
                                Narasumber:{' '}
                                {((spj.metaDokumen as any)?.daftarHadirNarasumber?.narasumber || []).length > 0
                                  ? ((spj.metaDokumen as any)?.daftarHadirNarasumber?.narasumber as any[])
                                      .map((n) => (n.nama || '').split(' ')[0].toLowerCase())
                                      .join(', ')
                                  : '-'}
                              </span>
                            </>
                          ) : (
                            <>
                              <span
                                className="font-medium text-foreground truncate capitalize"
                                title={spj.roster?.map((r) => r.nama).join(', ').toLowerCase()}
                              >
                                {spj.roster && spj.roster.length > 0
                                  ? spj.roster.map((r) => r.nama.split(' ')[0].toLowerCase()).join(', ')
                                  : '-'}
                              </span>
                              <span className="text-xs text-muted-foreground line-clamp-2 leading-snug" title={spj.perihal || ''}>
                                {spj.perihal || '-'}
                              </span>
                              {spj.jenisSpj === 'PERJADIN' && spj.perjadinDetail && (
                                <span className="text-[11px] text-muted-foreground truncate">
                                  Tujuan: {spj.perjadinDetail.tempatTujuan}
                                </span>
                              )}
                            </>
                          )}
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                            {spj.kodeRekening && (
                              <span
                                className="text-[10px] text-primary bg-primary/8 border border-primary/15 rounded px-1.5 py-0.5 font-semibold truncate max-w-[180px] tabular-nums"
                                title={`${spj.kodeRekening.kodeRekening} - ${spj.kodeRekening.judulRekening}`}
                              >
                                Rek: {spj.kodeRekening.kodeRekening}
                              </span>
                            )}
                            <SpjTerbayarBadge
                              spjId={spj.id}
                              initialTerbayar={spj.terbayar}
                              totalDiterima={spj.pembayaran.reduce((acc, p) => acc + Number(p.nominal), 0)}
                            />
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-center">{renderArsipLink(spj)}</TableCell>
                      <TableCell className="text-right font-semibold whitespace-nowrap tabular-nums text-foreground">
                        {formatRupiah(spj.totalPengeluaran)}
                        {!spj.terbayar && spj.pembayaran.length > 0 && (() => {
                          const diterima = spj.pembayaran.reduce((acc, p) => acc + Number(p.nominal), 0)
                          const sisa = Number(spj.totalPengeluaran) - diterima
                          if (diterima <= 0 || sisa === 0) return null
                          return (
                            <div className={`text-[10px] font-medium ${sisa < 0 ? 'text-rose-600' : 'text-indigo-600'}`}>
                              {sisa < 0 ? `Lebih: ${formatRupiah(BigInt(Math.round(Math.abs(sisa))))}` : `Sisa: ${formatRupiah(BigInt(Math.round(sisa)))}`}
                            </div>
                          )
                        })()}
                      </TableCell>
                      <TableCell className="text-right">
                        <SpjRowActions
                          spj={{
                            id: spj.id,
                            perihal: spj.perihal,
                            kodeRekeningId: spj.kodeRekeningId,
                            totalPengeluaran: spj.totalPengeluaran,
                            jenisSpj: spj.jenisSpj,
                            kodeRekening: spj.kodeRekening,
                          }}
                          isSuperAdmin={session.user.role === 'SUPER_ADMIN'}
                          initialHidden={isSpjHidden(spj.metaDokumen)}
                          initialTerbayar={spj.terbayar}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Mobile: Compact List Cards */}
            <div className="md:hidden divide-y divide-border/60">
              {spjList.map((spj) => (
                <div key={spj.id} className="p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {getJenisBadge(spj.jenisSpj)}
                      <SpjTerbayarBadge
                        spjId={spj.id}
                        initialTerbayar={spj.terbayar}
                        totalDiterima={spj.pembayaran.reduce((acc, p) => acc + Number(p.nominal), 0)}
                        compact
                      />
                    </div>
                    <span className="text-[11px] text-muted-foreground tabular-nums shrink-0">
                      {renderTanggalRange(spj)}
                    </span>
                  </div>

                  <Link href={`/dashboard/spj/${spj.id}`} className="block space-y-0.5">
                    <p className="text-xs font-semibold text-foreground line-clamp-2 leading-snug">
                      {spj.perihal || '-'}
                    </p>
                    {spj.jenisSpj === 'PERJADIN' && spj.perjadinDetail && (
                      <p className="text-[11px] text-muted-foreground truncate">
                        Tujuan: {spj.perjadinDetail.tempatTujuan}
                      </p>
                    )}
                    {spj.jenisSpj === 'MAKAN_MINUM' && spj.maminDetail?.vendor && (
                      <p className="text-[11px] text-muted-foreground truncate">
                        Vendor: {spj.maminDetail.vendor.namaVendor}
                      </p>
                    )}
                  </Link>

                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-border/40">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-xs font-bold text-foreground tabular-nums">
                        {formatRupiah(spj.totalPengeluaran)}
                      </span>
                      {renderArsipLink(spj)}
                    </div>
                    <SpjRowActions
                      spj={{
                        id: spj.id,
                        perihal: spj.perihal,
                        kodeRekeningId: spj.kodeRekeningId,
                        totalPengeluaran: spj.totalPengeluaran,
                        jenisSpj: spj.jenisSpj,
                        kodeRekening: spj.kodeRekening,
                      }}
                      isSuperAdmin={session.user.role === 'SUPER_ADMIN'}
                      initialHidden={isSpjHidden(spj.metaDokumen)}
                      initialTerbayar={spj.terbayar}
                    />
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </SectionCard>

      {/* Mobile bottom action bar */}
      <SpjMobileNav pegawaiList={internalPegawais} />
    </PageShell>
  )
}
