"use server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SpjType, StatusAgendaAbsensi, StatusKehadiran, UserRole } from "@prisma/client";

const SPJ_TYPE_LABELS: Record<SpjType, string> = {
  PERJADIN: "Perjalanan Dinas",
  MAKAN_MINUM: "Makan & Minum",
  HONORARIUM: "Honorarium",
  OPERASIONAL: "Operasional",
};

export async function getSipadinYearlyRecap(params?: {
  tahun?: number;
  scope?: string; // "GLOBAL" atau teamId (khusus SUPER_ADMIN)
}) {
  const session = await auth();
  if (!session) throw new Error("Unauthorized");

  const isSuperAdmin = session.user.role === UserRole.SUPER_ADMIN;
  const requestedScope = params?.scope?.trim();

  // Super Admin boleh memilih GLOBAL atau teamId tertentu; Tim biasa selalu ke teamId sendiri
  const effectiveScope = isSuperAdmin
    ? requestedScope || "GLOBAL"
    : session.user.teamId;

  const isGlobal = isSuperAdmin && effectiveScope === "GLOBAL";
  const teamFilter = isGlobal ? {} : { teamId: effectiveScope };

  const currentYear = new Date().getFullYear();
  const targetYear =
    params?.tahun && params.tahun >= 2020 && params.tahun <= 2100
      ? params.tahun
      : currentYear;

  const startOfYear = new Date(Date.UTC(targetYear, 0, 1, 0, 0, 0));
  const endOfYear = new Date(Date.UTC(targetYear + 1, 0, 1, 0, 0, 0));

  const [teams, spjs, agendas, totalNaskahDinas, availableSpjYears, availableAgendaYears] =
    await Promise.all([
      isSuperAdmin
        ? prisma.team.findMany({
            select: { id: true, name: true },
            orderBy: { name: "asc" },
          })
        : prisma.team.findMany({
            where: { id: session.user.teamId },
            select: { id: true, name: true },
          }),
      prisma.spj.findMany({
        where: {
          ...teamFilter,
          isDeleted: false,
          tanggalSpj: {
            gte: startOfYear,
            lt: endOfYear,
          },
        },
        select: {
          id: true,
          jenisSpj: true,
          totalPengeluaran: true,
          terbayar: true,
          driveUrl: true,
          tanggalSpj: true,
          _count: {
            select: {
              buktiDukung: true,
            },
          },
        },
      }),
      prisma.agendaAbsensi.findMany({
        where: {
          ...teamFilter,
          isDeleted: false,
          status: { not: StatusAgendaAbsensi.DIBATALKAN },
          tanggal: {
            gte: startOfYear,
            lt: endOfYear,
          },
        },
        select: {
          id: true,
          namaKegiatan: true,
          tanggal: true,
          kategori: true,
          peserta: {
            where: {
              status: { in: [StatusKehadiran.HADIR, StatusKehadiran.MEWAKILI] },
            },
            select: { id: true, status: true },
          },
        },
      }),
      prisma.naskahDinas.count({
        where: {
          ...teamFilter,
          isDeleted: false,
          tanggal: {
            gte: startOfYear,
            lt: endOfYear,
          },
        },
      }),
      prisma.spj.findMany({
        where: { ...teamFilter, isDeleted: false },
        select: { tanggalSpj: true },
        distinct: ["tanggalSpj"],
      }),
      prisma.agendaAbsensi.findMany({
        where: { ...teamFilter, isDeleted: false },
        select: { tanggal: true },
        distinct: ["tanggal"],
      }),
    ]);

  const activeTeamName = isGlobal
    ? "Global (Seluruh Tim)"
    : teams.find((t) => t.id === effectiveScope)?.name || "Tim Kerja";

  // Daftar tahun yang tersedia
  const yearSet = new Set<number>([currentYear, targetYear]);
  for (const s of availableSpjYears) yearSet.add(new Date(s.tanggalSpj).getFullYear());
  for (const a of availableAgendaYears) yearSet.add(new Date(a.tanggal).getFullYear());
  const availableYears = Array.from(yearSet).sort((a, b) => b - a);

  // 1. Statistik SPJ
  const totalSpj = spjs.length;
  let totalNominalSpj = BigInt(0);
  let spjDenganDokumen = 0;
  let spjBelumLunas = 0;
  let nominalBelumLunas = BigInt(0);
  let spjLunas = 0;

  const kategoriCountMap: Record<SpjType, { count: number; nominal: bigint }> = {
    PERJADIN: { count: 0, nominal: BigInt(0) },
    MAKAN_MINUM: { count: 0, nominal: BigInt(0) },
    HONORARIUM: { count: 0, nominal: BigInt(0) },
    OPERASIONAL: { count: 0, nominal: BigInt(0) },
  };

  const monthlySpj = Array.from({ length: 12 }, (_, i) => ({
    month: i + 1,
    count: 0,
  }));

  for (const s of spjs) {
    totalNominalSpj += s.totalPengeluaran;
    const hasDoc = Boolean(s.driveUrl && s.driveUrl.trim().length > 0) || s._count.buktiDukung > 0;
    if (hasDoc) spjDenganDokumen += 1;

    if (s.terbayar) {
      spjLunas += 1;
    } else {
      spjBelumLunas += 1;
      nominalBelumLunas += s.totalPengeluaran;
    }

    if (kategoriCountMap[s.jenisSpj]) {
      kategoriCountMap[s.jenisSpj].count += 1;
      kategoriCountMap[s.jenisSpj].nominal += s.totalPengeluaran;
    }

    const mIdx = new Date(s.tanggalSpj).getMonth();
    if (monthlySpj[mIdx]) monthlySpj[mIdx].count += 1;
  }

  const kategoriBreakdown = (Object.keys(kategoriCountMap) as SpjType[])
    .map((key) => ({
      jenis: key,
      label: SPJ_TYPE_LABELS[key],
      count: kategoriCountMap[key].count,
      nominal: Number(kategoriCountMap[key].nominal),
      percentage: totalSpj > 0 ? Math.round((kategoriCountMap[key].count / totalSpj) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count);

  const topKategori = kategoriBreakdown[0] || null;
  const kelengkapanPersen = totalSpj > 0 ? Math.round((spjDenganDokumen / totalSpj) * 100) : 0;
  const lunasPersen = totalSpj > 0 ? Math.round((spjLunas / totalSpj) * 100) : 0;

  const bulanTersibuk = [...monthlySpj].sort((a, b) => b.count - a.count)[0];
  const MONTH_NAMES = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember",
  ];

  // 2. Statistik Presensi
  const totalAgendaPresensi = agendas.length;
  let totalKehadiranTercatat = 0;
  let agendaTeramai: { namaKegiatan: string; jumlahHadir: number } | null = null;

  for (const ag of agendas) {
    const hadirCount = ag.peserta.length;
    totalKehadiranTercatat += hadirCount;
    if (!agendaTeramai || hadirCount > agendaTeramai.jumlahHadir) {
      agendaTeramai = { namaKegiatan: ag.namaKegiatan, jumlahHadir: hadirCount };
    }
  }

  return {
    tahun: targetYear,
    availableYears,
    isSuperAdmin,
    selectedScope: effectiveScope,
    teams,
    teamName: activeTeamName,
    spj: {
      total: totalSpj,
      totalNominal: Number(totalNominalSpj),
      topKategori,
      kategoriBreakdown,
      denganDokumen: spjDenganDokumen,
      tanpaDokumen: totalSpj - spjDenganDokumen,
      kelengkapanPersen,
      lunas: spjLunas,
      belumLunas: spjBelumLunas,
      nominalBelumLunas: Number(nominalBelumLunas),
      lunasPersen,
      bulanTersibuk:
        bulanTersibuk && bulanTersibuk.count > 0
          ? { nama: MONTH_NAMES[bulanTersibuk.month - 1], count: bulanTersibuk.count }
          : null,
    },
    presensi: {
      totalAgenda: totalAgendaPresensi,
      totalKehadiran: totalKehadiranTercatat,
      agendaTeramai,
    },
    naskahDinas: {
      total: totalNaskahDinas,
    },
  };
}

export type SipadinRecapData = Awaited<ReturnType<typeof getSipadinYearlyRecap>>;

export async function getPublicSipadinYearlyRecap(params: {
  tahun: number;
  scope: string; // "global" atau teamId
}) {
  const currentYear = new Date().getFullYear();
  const targetYear =
    params.tahun && params.tahun >= 2020 && params.tahun <= 2100
      ? params.tahun
      : currentYear;

  const isGlobal = !params.scope || params.scope.toLowerCase() === "global";
  const teamFilter = isGlobal ? {} : { teamId: params.scope };

  const startOfYear = new Date(Date.UTC(targetYear, 0, 1, 0, 0, 0));
  const endOfYear = new Date(Date.UTC(targetYear + 1, 0, 1, 0, 0, 0));

  let teamName = "Global (Seluruh Tim)";
  if (!isGlobal) {
    const team = await prisma.team.findUnique({
      where: { id: params.scope },
      select: { name: true },
    });
    if (!team) return null;
    teamName = team.name;
  }

  const [spjs, agendas, totalNaskahDinas] = await Promise.all([
    prisma.spj.findMany({
      where: {
        ...teamFilter,
        isDeleted: false,
        tanggalSpj: { gte: startOfYear, lt: endOfYear },
      },
      select: {
        id: true,
        jenisSpj: true,
        totalPengeluaran: true,
        terbayar: true,
        driveUrl: true,
        tanggalSpj: true,
        _count: { select: { buktiDukung: true } },
      },
    }),
    prisma.agendaAbsensi.findMany({
      where: {
        ...teamFilter,
        isDeleted: false,
        status: { not: StatusAgendaAbsensi.DIBATALKAN },
        tanggal: { gte: startOfYear, lt: endOfYear },
      },
      select: {
        id: true,
        namaKegiatan: true,
        tanggal: true,
        peserta: {
          where: {
            status: { in: [StatusKehadiran.HADIR, StatusKehadiran.MEWAKILI] },
          },
          select: { id: true },
        },
      },
    }),
    prisma.naskahDinas.count({
      where: {
        ...teamFilter,
        isDeleted: false,
        tanggal: { gte: startOfYear, lt: endOfYear },
      },
    }),
  ]);

  const totalSpj = spjs.length;
  let totalNominalSpj = BigInt(0);
  let spjDenganDokumen = 0;
  let spjBelumLunas = 0;
  let nominalBelumLunas = BigInt(0);
  let spjLunas = 0;

  const kategoriCountMap: Record<SpjType, { count: number; nominal: bigint }> = {
    PERJADIN: { count: 0, nominal: BigInt(0) },
    MAKAN_MINUM: { count: 0, nominal: BigInt(0) },
    HONORARIUM: { count: 0, nominal: BigInt(0) },
    OPERASIONAL: { count: 0, nominal: BigInt(0) },
  };

  const monthlySpj = Array.from({ length: 12 }, (_, i) => ({ month: i + 1, count: 0 }));

  for (const s of spjs) {
    totalNominalSpj += s.totalPengeluaran;
    const hasDoc = Boolean(s.driveUrl && s.driveUrl.trim().length > 0) || s._count.buktiDukung > 0;
    if (hasDoc) spjDenganDokumen += 1;

    if (s.terbayar) {
      spjLunas += 1;
    } else {
      spjBelumLunas += 1;
      nominalBelumLunas += s.totalPengeluaran;
    }

    if (kategoriCountMap[s.jenisSpj]) {
      kategoriCountMap[s.jenisSpj].count += 1;
      kategoriCountMap[s.jenisSpj].nominal += s.totalPengeluaran;
    }

    const mIdx = new Date(s.tanggalSpj).getMonth();
    if (monthlySpj[mIdx]) monthlySpj[mIdx].count += 1;
  }

  const kategoriBreakdown = (Object.keys(kategoriCountMap) as SpjType[])
    .map((key) => ({
      jenis: key,
      label: SPJ_TYPE_LABELS[key],
      count: kategoriCountMap[key].count,
      nominal: Number(kategoriCountMap[key].nominal),
      percentage: totalSpj > 0 ? Math.round((kategoriCountMap[key].count / totalSpj) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count);

  const topKategori = kategoriBreakdown[0] || null;
  const kelengkapanPersen = totalSpj > 0 ? Math.round((spjDenganDokumen / totalSpj) * 100) : 0;
  const lunasPersen = totalSpj > 0 ? Math.round((spjLunas / totalSpj) * 100) : 0;

  const bulanTersibuk = [...monthlySpj].sort((a, b) => b.count - a.count)[0];
  const MONTH_NAMES = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember",
  ];

  const totalAgendaPresensi = agendas.length;
  let totalKehadiranTercatat = 0;
  let agendaTeramai: { namaKegiatan: string; jumlahHadir: number } | null = null;

  for (const ag of agendas) {
    const hadirCount = ag.peserta.length;
    totalKehadiranTercatat += hadirCount;
    if (!agendaTeramai || hadirCount > agendaTeramai.jumlahHadir) {
      agendaTeramai = { namaKegiatan: ag.namaKegiatan, jumlahHadir: hadirCount };
    }
  }

  return {
    tahun: targetYear,
    availableYears: [targetYear],
    isSuperAdmin: false,
    selectedScope: isGlobal ? "GLOBAL" : params.scope,
    teams: [],
    teamName,
    spj: {
      total: totalSpj,
      totalNominal: Number(totalNominalSpj),
      topKategori,
      kategoriBreakdown,
      denganDokumen: spjDenganDokumen,
      tanpaDokumen: totalSpj - spjDenganDokumen,
      kelengkapanPersen,
      lunas: spjLunas,
      belumLunas: spjBelumLunas,
      nominalBelumLunas: Number(nominalBelumLunas),
      lunasPersen,
      bulanTersibuk:
        bulanTersibuk && bulanTersibuk.count > 0
          ? { nama: MONTH_NAMES[bulanTersibuk.month - 1], count: bulanTersibuk.count }
          : null,
    },
    presensi: {
      totalAgenda: totalAgendaPresensi,
      totalKehadiran: totalKehadiranTercatat,
      agendaTeramai,
    },
    naskahDinas: {
      total: totalNaskahDinas,
    },
  } satisfies SipadinRecapData;
}
