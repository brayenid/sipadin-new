import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import SpjWizard from "./SpjWizard";
import MobileBottomNav from "@/components/dashboard/MobileBottomNav";
import { PageShell, PageHeader } from "@/components/shared";

export const metadata = {
  title: "Buat SPJ Baru - SIPADIN",
};

export default async function BuatSpjPage() {
  const session = await auth();
  if (!session) redirect("/login");

  // Fetch data master yang dibutuhkan untuk form (Hanya pegawai Tim Internal untuk performa & kenyamanan)
  const [pegawais, vendors, tahunAnggarans, teams] = await Promise.all([
    prisma.pegawai.findMany({
      where: session.user.role === "SUPER_ADMIN"
        ? { timInternal: true }
        : { teamId: session.user.teamId, timInternal: true },
      orderBy: { nama: "asc" },
    }).then(async (internalList) => {
      if (internalList.length > 0) return internalList;
      return prisma.pegawai.findMany({
        where: session.user.role === "SUPER_ADMIN" ? undefined : { teamId: session.user.teamId },
        orderBy: { nama: "asc" },
      });
    }),
    prisma.vendorPihakKetiga.findMany({
      where: session.user.role === "SUPER_ADMIN" ? undefined : { teamId: session.user.teamId },
      orderBy: { namaVendor: "asc" },
    }),
    prisma.tahunAnggaran.findMany({
      include: {
        kegiatan: {
          include: {
            subKegiatan: {
              where: session.user.role === "SUPER_ADMIN" ? undefined : {
                users: { some: { id: session.user.id } }
              },
              include: {
                rekening: true,
                users: { select: { id: true, teamId: true } }
              }
            },
          }
        }
      },
      orderBy: { tahun: "desc" },
    }),
    session.user.role === "SUPER_ADMIN" ? prisma.user.findMany({ where: { role: 'TIM_KERJA' }, orderBy: { name: "asc" } }) : Promise.resolve([]),
  ]);

  return (
    <PageShell>
      <PageHeader
        title="Buat SPJ Baru"
        description="Formulir terpadu untuk perekaman transaksi Surat Pertanggungjawaban."
        backHref="/dashboard/spj"
        backLabel="Kembali ke Daftar SPJ"
      />

      <SpjWizard
        pegawais={pegawais}
        vendors={vendors}
        tahunAnggarans={tahunAnggarans}
        teams={teams}
        userRole={session.user.role}
        userTeamId={session.user.teamId}
        userId={session.user.id}
      />

      {/* Floating Hamburger Menu for Mobile */}
      <MobileBottomNav />
    </PageShell>
  );
}
