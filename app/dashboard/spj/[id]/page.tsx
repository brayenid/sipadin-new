import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect, notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import SpjDetailTabs from "./SpjDetailTabs";
import { serializeBigInt } from "@/lib/utils";
import { formatWita } from "@/lib/date-utils";
import { isSpjHidden } from "@/lib/spj-visibility";
import MobileBottomNav from "@/components/dashboard/MobileBottomNav";
import { PageShell, PageHeader } from "@/components/shared";

export const metadata = {
  title: "Detail SPJ - SIPADIN",
};

export default async function SpjDetailPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await auth();
  if (!session) redirect("/login");

  const spj = await prisma.spj.findFirst({
    where: { 
      id: params.id,
      teamId: session.user.teamId
    },
    include: {
      kodeRekening: {
        include: {
          subKegiatan: {
            include: {
              kegiatan: {
                include: {
                  tahunAnggaran: true
                }
              }
            }
          }
        }
      },
      perjadinDetail: true,
      maminDetail: {
        include: {
          vendor: true
        }
      },
      roster: {
        include: {
          pegawai: true,
          pengeluaranDetails: true // Load DOPD per personel
        },
        orderBy: { order: "asc" }
      },
      pengeluaranDetails: {
        where: { spjRosterItemId: null } // Load pengeluaran umum yang tidak nempel di personel
      },
      buktiDukung: {
        orderBy: { createdAt: "desc" }
      },
      pembayaran: {
        orderBy: { tanggal: "asc" }
      }
    }
  });

  if (spj && session.user.role !== "SUPER_ADMIN" && isSpjHidden(spj.metaDokumen)) notFound();

  // Hanya pegawai Tim Internal yang dimuat untuk dropdown/penandatangan SPJ
  const pegawaiList = await prisma.pegawai.findMany({
    where: { teamId: session.user.teamId, timInternal: true },
    orderBy: { nama: "asc" }
  }).then(async (internalList) => {
    if (internalList.length > 0) return internalList;
    return prisma.pegawai.findMany({
      where: { teamId: session.user.teamId },
      orderBy: { nama: "asc" }
    });
  });
  
  const vendorList = await prisma.vendorPihakKetiga.findMany({
    where: { teamId: session.user.teamId },
    orderBy: { namaVendor: "asc" }
  });

  const tahunAnggarans = await prisma.tahunAnggaran.findMany({
    include: {
      kegiatan: {
        include: {
          subKegiatan: {
            where: session.user.role === "SUPER_ADMIN" ? undefined : {
              users: { some: { id: session.user.id } }
            },
            include: {
              rekening: true
            }
          }
        }
      }
    },
    orderBy: { tahun: "desc" }
  });

  if (!spj) notFound();

  // Serialisasikan data yang memiliki tipe BigInt agar aman dikirim ke Client Components
  const serializedSpj = serializeBigInt(spj);
  const serializedPegawaiList = serializeBigInt(pegawaiList);
  const serializedVendorList = serializeBigInt(vendorList);
  const serializedTahunAnggarans = serializeBigInt(tahunAnggarans);

  const jenisLabel =
    spj.jenisSpj === "MAKAN_MINUM"
      ? "Makan/Minum & ATK"
      : spj.jenisSpj === "PERJADIN"
      ? "Perjalanan Dinas"
      : spj.jenisSpj;

  return (
    <PageShell>
      <PageHeader
        title="Detail SPJ"
        backHref="/dashboard/spj"
        badge={
          <Badge variant="outline" className="text-[11px] font-medium text-slate-600 bg-slate-50">
            {jenisLabel}
          </Badge>
        }
        description={
          spj.perihal ? (
            <>
              {spj.perihal}
              <br />
              <span className="text-xs text-slate-500">
                {formatWita(spj.tanggalSpj, "dd MMM yyyy")}
              </span>
            </>
          ) : (
            formatWita(spj.tanggalSpj, "dd MMMM yyyy")
          )
        }
        actions={
          <div className="surface-card px-3.5 py-2 rounded-xl flex items-center justify-between sm:block sm:text-right w-full sm:w-auto">
            <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
              Total Pengajuan
            </p>
            <p className="text-base sm:text-lg font-bold text-slate-900 tabular-nums">
              {new Intl.NumberFormat("id-ID", {
                style: "currency",
                currency: "IDR",
                maximumFractionDigits: 0,
              }).format(Number(spj.totalPengeluaran))}
            </p>
          </div>
        }
      />

      <SpjDetailTabs
        spj={serializedSpj}
        pegawaiList={serializedPegawaiList}
        vendorList={serializedVendorList}
        tahunAnggarans={serializedTahunAnggarans}
      />

      <MobileBottomNav />
    </PageShell>
  );
}
