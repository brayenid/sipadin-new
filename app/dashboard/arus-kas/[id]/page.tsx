import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { PageHeader, PageShell, StatusBadge } from "@/components/shared";
import type { ArusKasTransaksiDto, BukuKasDto } from "@/app/actions/arus-kas";
import ArusKasClient from "../ArusKasClient";

export const metadata = {
  title: "Detail Arus Kas - SIPADIN",
};

export default async function ArusKasDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id || !session.user.teamId) {
    redirect("/login");
  }

  const { id } = await params;

  const [buku, rawSpjList] = await Promise.all([
    prisma.bukuKas.findFirst({
      where: { id, teamId: session.user.teamId },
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
          },
          orderBy: [{ tanggal: "desc" }, { createdAt: "desc" }],
        },
      },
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
        tanggalSpj: true,
        totalPengeluaran: true,
        terbayar: true,
      },
    }),
  ]);

  if (!buku) notFound();

  const bukuDto: BukuKasDto = {
    id: buku.id,
    nama: buku.nama,
    penanggungJawab: buku.penanggungJawab,
    saldoAwalTunai: Number(buku.saldoAwalTunai),
    saldoAwalNonTunai: Number(buku.saldoAwalNonTunai),
    spjId: buku.spjId,
    spj: buku.spj
      ? {
          id: buku.spj.id,
          perihal: buku.spj.perihal,
          jenisSpj: buku.spj.jenisSpj,
          totalPengeluaran: Number(buku.spj.totalPengeluaran),
          terbayar: buku.spj.terbayar,
        }
      : null,
    createdAt: buku.createdAt.toISOString(),
  };

  const transaksiList: ArusKasTransaksiDto[] = buku.transaksi.map((t) => ({
    id: t.id,
    bukuKasId: t.bukuKasId,
    jenis: t.jenis as ArusKasTransaksiDto["jenis"],
    akun: t.akun as ArusKasTransaksiDto["akun"],
    nominalTunai: Number(t.nominalTunai),
    nominalNonTunai: Number(t.nominalNonTunai),
    arahPindah: t.arahPindah as ArusKasTransaksiDto["arahPindah"],
    uraian: t.uraian,
    kategori: t.kategori,
    tanggal: t.tanggal.toISOString(),
    nomorBukti: t.nomorBukti,
    fotoNotaUrl: t.fotoNotaUrl,
    spjId: t.spjId,
    spj: t.spj
      ? {
          id: t.spj.id,
          perihal: t.spj.perihal,
          jenisSpj: t.spj.jenisSpj,
          totalPengeluaran: Number(t.spj.totalPengeluaran),
          terbayar: t.spj.terbayar,
        }
      : null,
    createdAt: t.createdAt.toISOString(),
  }));

  const spjOptions = rawSpjList.map((s) => ({
    id: s.id,
    perihal: s.perihal || "(Tanpa perihal)",
    jenisSpj: s.jenisSpj,
    tanggalSpj: s.tanggalSpj.toISOString(),
    totalPengeluaran: Number(s.totalPengeluaran),
    terbayar: s.terbayar,
  }));

  return (
    <PageShell>
      <PageHeader
        title={buku.nama}
        backHref="/dashboard/arus-kas"
        badge={
          buku.spj ? (
            <StatusBadge tone="info" className="text-[11px]">
              Terkait SPJ
            </StatusBadge>
          ) : (
            <StatusBadge tone="neutral" className="text-[11px]">
              Mandiri
            </StatusBadge>
          )
        }
        description={
          <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
            {buku.spj ? (
              <Link
                href={`/dashboard/spj/${buku.spj.id}`}
                className="inline-flex items-center gap-1 text-primary hover:underline"
              >
                <ExternalLink className="size-3.5" />
                SPJ: {buku.spj.perihal || buku.spj.jenisSpj}
              </Link>
            ) : (
              <span>Buku arus kas mandiri.</span>
            )}
            {buku.penanggungJawab && (
              <span className="text-slate-600">
                • Penanggung Jawab: <strong className="font-medium text-slate-800">{buku.penanggungJawab}</strong>
              </span>
            )}
          </span>
        }
      />

      <ArusKasClient
        initialBukuList={[bukuDto]}
        initialTransaksi={transaksiList}
        spjOptions={spjOptions}
      />
    </PageShell>
  );
}
