import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { PageShell } from "@/components/shared";
import ArusKasListClient, { type BukuKasListItem } from "./ArusKasListClient";

export const metadata = {
  title: "Arus Kas - SIPADIN",
};

export default async function ArusKasListPage() {
  const session = await auth();
  if (!session?.user?.id || !session.user.teamId) {
    redirect("/login");
  }

  const [rawBukuList, rawSpjList] = await Promise.all([
    prisma.bukuKas.findMany({
      where: { teamId: session.user.teamId },
      include: {
        spj: {
          select: {
            id: true,
            perihal: true,
            jenisSpj: true,
            totalPengeluaran: true,
            terbayar: true,
          },
        },
        transaksi: {
          select: {
            jenis: true,
            nominalTunai: true,
            nominalNonTunai: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.spj.findMany({
      where: {
        teamId: session.user.teamId,
        isDeleted: false,
      },
      orderBy: [{ tanggalSpj: "desc" }, { createdAt: "desc" }],
      take: 200,
      select: {
        id: true,
        perihal: true,
        jenisSpj: true,
        totalPengeluaran: true,
        pembayaran: {
          select: { nominal: true },
        },
      },
    }),
  ]);

  const list: BukuKasListItem[] = rawBukuList.map((b) => {
    const saldoAwalTunai = Number(b.saldoAwalTunai);
    const saldoAwalNonTunai = Number(b.saldoAwalNonTunai);
    let totalMasuk = 0;
    let totalKeluar = 0;

    for (const t of b.transaksi) {
      const total = Number(t.nominalTunai) + Number(t.nominalNonTunai);
      if (t.jenis === "MASUK") totalMasuk += total;
      else if (t.jenis === "KELUAR") totalKeluar += total;
    }

    return {
      id: b.id,
      nama: b.nama,
      penanggungJawab: b.penanggungJawab,
      saldoAwalTunai,
      saldoAwalNonTunai,
      totalMasuk,
      totalKeluar,
      saldoAkhir: saldoAwalTunai + saldoAwalNonTunai + totalMasuk - totalKeluar,
      jumlahTransaksi: b.transaksi.length,
      spjId: b.spjId,
      spj: b.spj
        ? {
            id: b.spj.id,
            perihal: b.spj.perihal,
            jenisSpj: b.spj.jenisSpj,
            totalPengeluaran: Number(b.spj.totalPengeluaran),
            terbayar: b.spj.terbayar,
          }
        : null,
      createdAt: b.createdAt.toISOString(),
    };
  });

  const spjOptions = rawSpjList.map((s) => ({
    id: s.id,
    perihal: s.perihal || "(Tanpa perihal)",
    jenisSpj: s.jenisSpj,
    totalPengeluaran: Number(s.totalPengeluaran),
    pembayaranCount: s.pembayaran.length,
    totalPembayaran: s.pembayaran.reduce((acc, p) => acc + Number(p.nominal), 0),
  }));

  return (
    <PageShell>
      <ArusKasListClient initialList={list} spjOptions={spjOptions} />
    </PageShell>
  );
}
