import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { Users, AlertTriangle, ClipboardList, Wallet } from "lucide-react";
import {
  PageShell,
  PageHeader,
  SummaryGrid,
  SummaryCard,
  SectionCard,
} from "@/components/shared";
import PeriodeFilterSelector from "./PeriodeFilterSelector";
import { NAMA_BULAN, SHORT_MONTH_NAMES } from "./constants";
import RekapList, { type RekapItem, type MonthStat } from "./RekapList";
import MobileBottomNav from "@/components/dashboard/MobileBottomNav";

export const metadata = {
  title: "Rekap Perjalanan Dinas - SIPADIN",
};

export default async function RekapPerjadinPage({
  searchParams,
}: {
  searchParams: Promise<{ tahun?: string; bulan?: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const sp = await searchParams;
  const isSuperAdmin = session.user.role === "SUPER_ADMIN";
  const userTeamId = session.user.teamId;

  // Ambil semua tahun anggaran yang tersedia
  const tahunRows = await prisma.tahunAnggaran.findMany({
    orderBy: { tahun: "desc" },
    select: { id: true, tahun: true },
  });

  // Tentukan tahun aktif
  const selectedTahun = sp?.tahun || tahunRows[0]?.tahun;
  const selectedTahunObj = tahunRows.find((t) => t.tahun === selectedTahun);

  // Tentukan filter bulan (1 - 12 atau undefined untuk 'all')
  const rawBulan = sp?.bulan;
  const selectedBulan = rawBulan && rawBulan !== "all" ? parseInt(rawBulan, 10) : null;
  const bulanLabel = selectedBulan
    ? NAMA_BULAN.find((b) => b.value === String(selectedBulan))?.label || `Bulan ${selectedBulan}`
    : "Semua Bulan (Jan - Des)";

  // Filter SPJ dasar
  const spjWhereFilter: any = {
    isDeleted: false,
    jenisSpj: "PERJADIN" as const,
    ...(isSuperAdmin ? {} : { teamId: userTeamId }),
    ...(!isSuperAdmin ? { createdById: session.user.id } : {}),
    ...(selectedTahunObj
      ? {
          kodeRekening: {
            subKegiatan: { kegiatan: { tahunAnggaranId: selectedTahunObj.id } },
          },
        }
      : {}),
  };

  // Ambil semua pegawai internal di tim ini (atau semua tim jika super admin)
  const allInternalPegawai = await prisma.pegawai.findMany({
    where: isSuperAdmin
      ? { timInternal: true }
      : { teamId: userTeamId, timInternal: true },
    select: {
      id: true,
      nama: true,
      jabatan: true,
      nip: true,
      timInternal: true,
    },
    orderBy: { nama: "asc" },
  });

  // Ambil seluruh roster perjadin beserta detail SPJ & pengeluarannya
  const rosterRaw = await prisma.spjRosterItem.findMany({
    where: { spj: spjWhereFilter },
    select: {
      pegawaiId: true,
      pengeluaranDetails: {
        where: { versi: "RIIL" },
        select: { kategori: true, hargaSatuan: true, faktorPengali: true },
      },
      spj: {
        select: {
          id: true,
          tanggalSpj: true,
          perihal: true,
          perjadinDetail: {
            select: {
              tempatBerangkat: true,
              tempatTujuan: true,
              tglBerangkat: true,
              tglKembali: true,
            },
          },
        },
      },
    },
    orderBy: { spj: { tanggalSpj: "asc" } },
  });

  // Hitung total SPJ Perjadin
  const totalSpjPerjadin = await prisma.spj.count({ where: spjWhereFilter });

  // Map agregasi per pegawai
  type PegawaiAgg = {
    countTotal: number;
    totalHari: number;
    totalPengeluaran: bigint;
    totalUangHarian: bigint;
    monthlyData: {
      [month: number]: {
        count: number;
        totalHari: number;
        totalPengeluaran: bigint;
        totalUangHarian: bigint;
        trips: {
          spjId: string;
          perihal: string;
          tempatTujuan: string;
          tempatBerangkat: string;
          tglBerangkat: string;
          tglKembali: string;
          month: number;
        }[];
      };
    };
  };

  const createEmptyMonthlyData = () => {
    const res: PegawaiAgg["monthlyData"] = {};
    for (let m = 1; m <= 12; m++) {
      res[m] = {
        count: 0,
        totalHari: 0,
        totalPengeluaran: BigInt(0),
        totalUangHarian: BigInt(0),
        trips: [],
      };
    }
    return res;
  };

  const pegawaiMap: Record<string, PegawaiAgg> = {};

  // Iterasi roster data (hanya pegawai yang memiliki riwayat perjalanan dinas)
  for (const r of rosterRaw) {
    if (!pegawaiMap[r.pegawaiId]) {
      pegawaiMap[r.pegawaiId] = {
        countTotal: 0,
        totalHari: 0,
        totalPengeluaran: BigInt(0),
        totalUangHarian: BigInt(0),
        monthlyData: createEmptyMonthlyData(),
      };
    }

    // Tentukan bulan berdasarkan tglBerangkat (atau tanggalSpj jika detail null)
    let tripDate = r.spj.tanggalSpj;
    if (r.spj.perjadinDetail?.tglBerangkat) {
      tripDate = r.spj.perjadinDetail.tglBerangkat;
    }
    const month = tripDate.getMonth() + 1; // 1 - 12

    // Hitung pengeluaran item ini
    let tripPengeluaran = BigInt(0);
    let tripUangHarian = BigInt(0);

    for (const d of r.pengeluaranDetails) {
      const pengali = (d.faktorPengali as { value: number }[]).reduce(
        (acc, f) => acc * (parseInt(String(f.value)) || 1),
        1
      );
      const subtotal = BigInt(d.hargaSatuan.toString()) * BigInt(pengali);
      tripPengeluaran += subtotal;

      const katLower = d.kategori?.trim().toLowerCase() || "";
      if (katLower.includes("harian")) {
        tripUangHarian += subtotal;
      }
    }

    // Hitung lama hari
    let hari = 1;
    if (r.spj.perjadinDetail) {
      const tglB = r.spj.perjadinDetail.tglBerangkat;
      const tglK = r.spj.perjadinDetail.tglKembali;
      hari = Math.round((tglK.getTime() - tglB.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    }

    // Tambah ke total tahunan
    pegawaiMap[r.pegawaiId].countTotal += 1;
    pegawaiMap[r.pegawaiId].totalHari += hari;
    pegawaiMap[r.pegawaiId].totalPengeluaran += tripPengeluaran;
    pegawaiMap[r.pegawaiId].totalUangHarian += tripUangHarian;

    // Tambah ke bulanan
    if (pegawaiMap[r.pegawaiId].monthlyData[month]) {
      const mData = pegawaiMap[r.pegawaiId].monthlyData[month];
      mData.count += 1;
      mData.totalHari += hari;
      mData.totalPengeluaran += tripPengeluaran;
      mData.totalUangHarian += tripUangHarian;
      mData.trips.push({
        spjId: r.spj.id,
        perihal: r.spj.perihal || "",
        tempatBerangkat: r.spj.perjadinDetail?.tempatBerangkat || "Sendawar",
        tempatTujuan: r.spj.perjadinDetail?.tempatTujuan || "-",
        tglBerangkat: (r.spj.perjadinDetail?.tglBerangkat || r.spj.tanggalSpj).toISOString(),
        tglKembali: (r.spj.perjadinDetail?.tglKembali || r.spj.tanggalSpj).toISOString(),
        month,
      });
    }
  }

  // Ambil detail data pegawai yang memiliki riwayat perjalanan dinas
  const allPegawaiIds = Object.keys(pegawaiMap);
  const pegawaiList = await prisma.pegawai.findMany({
    where: {
      id: { in: allPegawaiIds },
    },
    select: { id: true, nama: true, jabatan: true, nip: true, timInternal: true },
  });

  // Susun data rekap sesuai filter bulan aktif
  const rekapList: RekapItem[] = Object.entries(pegawaiMap)
    .map(([pegId, data]) => {
      const peg = pegawaiList.find((p) => p.id === pegId);

      // Buat monthlyStats (12 bulan)
      const monthlyStats: MonthStat[] = [];
      for (let m = 1; m <= 12; m++) {
        const mData = data.monthlyData[m];
        const mCount = mData?.count || 0;
        const mHari = mData?.totalHari || 0;
        monthlyStats.push({
          month: m,
          monthName: SHORT_MONTH_NAMES[m - 1],
          count: mCount,
          totalHari: mHari,
          isOverLimit: mHari > 15,
        });
      }

      // Tentukan count & trips berdasarkan filter bulan aktif
      let activeCount = data.countTotal;
      let activeHari = data.totalHari;
      let activePengeluaran = data.totalPengeluaran;
      let activeUangHarian = data.totalUangHarian;
      let activeTrips = Object.values(data.monthlyData).flatMap((m) => m.trips);
      let isOverLimit = monthlyStats.some((m) => m.isOverLimit);

      if (selectedBulan) {
        const mData = data.monthlyData[selectedBulan];
        activeCount = mData?.count || 0;
        activeHari = mData?.totalHari || 0;
        activePengeluaran = mData?.totalPengeluaran || BigInt(0);
        activeUangHarian = mData?.totalUangHarian || BigInt(0);
        activeTrips = mData?.trips || [];
        isOverLimit = activeHari > 15;
      }

      return {
        rank: 0, // nanti disort
        pegawaiId: pegId,
        nama: peg?.nama || "Pegawai Tidak Dikenal",
        jabatan: peg?.jabatan,
        nip: peg?.nip,
        timInternal: peg?.timInternal ?? true,
        count: activeCount,
        totalHari: activeHari,
        totalPengeluaran: activePengeluaran.toString(),
        totalUangHarian: activeUangHarian.toString(),
        isOverLimit,
        monthlyStats,
        trips: activeTrips,
      };
    })
    .filter((item) => item.count > 0); // Hanya tampilkan yang memiliki data perjalanan pada periode aktif

  // Sort default: frekuensi terbanyak
  rekapList.sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return b.totalHari - a.totalHari;
  });

  // Assign ranking
  rekapList.forEach((item, idx) => {
    item.rank = idx + 1;
  });

  const formatRupiah = (val: bigint) =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(Number(val));

  const totalPengeluaranAktif = rekapList.reduce(
    (acc, r) => acc + BigInt(r.totalPengeluaran),
    BigInt(0)
  );

  const totalPegawaiOverLimit = rekapList.filter((r) => r.isOverLimit).length;

  return (
    <PageShell>
      <PageHeader
        title="Rekap Perjalanan Dinas"
        description="Rangkuman frekuensi & akumulasi hari perjalanan dinas per bulan (maks. 15 hari/bulan)."
        backHref="/dashboard/spj"
        backLabel="Kembali ke Daftar SPJ"
        actions={
          <PeriodeFilterSelector
            tahunList={tahunRows.map((t) => t.tahun)}
            selectedTahun={selectedTahun}
            selectedBulan={selectedBulan ? String(selectedBulan) : "all"}
          />
        }
      />

      {/* Over Limit Alert Banner jika ada pegawai > 15 hari */}
      {totalPegawaiOverLimit > 0 && (
        <div className="flex items-center gap-2.5 px-3.5 py-2.5 bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-400 rounded-xl text-xs font-medium">
          <AlertTriangle className="size-4 shrink-0" />
          <span>
            Ditemukan <strong>{totalPegawaiOverLimit} pegawai</strong> dengan perjalanan dinas lebih dari{" "}
            <strong>15 hari</strong> dalam satu bulan.
          </span>
        </div>
      )}

      {/* Uniform Summary Grid */}
      <SummaryGrid columns={4}>
        <SummaryCard
          title="Total SPJ Perjadin"
          value={totalSpjPerjadin.toString()}
          subtitle={`TA ${selectedTahun || "-"}`}
          icon={<ClipboardList />}
          tone="primary"
        />
        <SummaryCard
          title="Pegawai Internal"
          value={allInternalPegawai.length.toString()}
          subtitle="personil terdaftar"
          icon={<Users />}
          tone="slate"
        />
        <SummaryCard
          title="Over Limit (>15 Hari)"
          value={totalPegawaiOverLimit.toString()}
          subtitle={selectedBulan ? bulanLabel : "sepanjang tahun"}
          icon={<AlertTriangle />}
          tone={totalPegawaiOverLimit > 0 ? "rose" : "emerald"}
        />
        <SummaryCard
          title="Total Pengeluaran"
          value={formatRupiah(totalPengeluaranAktif)}
          subtitle={selectedBulan ? bulanLabel : `TA ${selectedTahun || "-"}`}
          icon={<Wallet />}
          tone="emerald"
        />
      </SummaryGrid>

      {/* Tabel Rekap */}
      <SectionCard noPadding>
        <RekapList
          items={rekapList}
          isMonthFiltered={Boolean(selectedBulan)}
          selectedBulanNumber={selectedBulan}
        />
      </SectionCard>

      <MobileBottomNav />
    </PageShell>
  );
}
