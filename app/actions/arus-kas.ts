"use server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export type BukuKasDto = {
  id: string;
  nama: string;
  penanggungJawab: string | null;
  saldoAwalTunai: number;
  saldoAwalNonTunai: number;
  spjId: string | null;
  spj?: {
    id: string;
    perihal: string | null;
    jenisSpj: string;
    totalPengeluaran: number;
    terbayar: boolean;
  } | null;
  createdAt: string;
};

export type ArusKasTransaksiDto = {
  id: string;
  bukuKasId: string;
  jenis: "MASUK" | "KELUAR" | "PINDAH";
  akun: "TUNAI" | "NON_TUNAI" | "MULTI";
  nominalTunai: number;
  nominalNonTunai: number;
  arahPindah: "NON_TUNAI_KE_TUNAI" | "TUNAI_KE_NON_TUNAI" | null;
  uraian: string;
  kategori: string;
  tanggal: string;
  nomorBukti: string | null;
  fotoNotaUrl: string | null;
  spjId: string | null;
  spj?: {
    id: string;
    perihal: string | null;
    jenisSpj: string;
    totalPengeluaran: number;
    terbayar: boolean;
  } | null;
  createdAt: string;
};

async function requireSession() {
  const session = await auth();
  if (!session?.user?.id || !session.user.teamId) {
    throw new Error("Unauthorized");
  }
  return session;
}

export async function ensureDefaultBukuKas() {
  const session = await requireSession();
  const existing = await prisma.bukuKas.findMany({
    where: { teamId: session.user.teamId },
    orderBy: { createdAt: "asc" },
  });

  if (existing.length > 0) {
    return existing.map((b) => ({
      id: b.id,
      nama: b.nama,
      saldoAwalTunai: Number(b.saldoAwalTunai),
      saldoAwalNonTunai: Number(b.saldoAwalNonTunai),
      createdAt: b.createdAt.toISOString(),
    }));
  }

  const created = await prisma.bukuKas.create({
    data: {
      teamId: session.user.teamId,
      nama: "Kas Operasional",
      saldoAwalTunai: BigInt(0),
      saldoAwalNonTunai: BigInt(0),
    },
  });

  return [
    {
      id: created.id,
      nama: created.nama,
      saldoAwalTunai: Number(created.saldoAwalTunai),
      saldoAwalNonTunai: Number(created.saldoAwalNonTunai),
      createdAt: created.createdAt.toISOString(),
    },
  ];
}

export async function createBukuKas(payload: {
  nama: string;
  penanggungJawab?: string | null;
  saldoAwalTunai?: number;
  saldoAwalNonTunai?: number;
  spjId?: string | null;
  loadInitFromSpj?: boolean;
}) {
  const session = await requireSession();
  const spjId = payload.spjId?.trim() || null;

  let linkedSpj: {
    id: string;
    perihal: string | null;
    jenisSpj: string;
    totalPengeluaran: bigint;
    terbayar: boolean;
    pembayaran: { nominal: bigint; tanggal: Date; keterangan: string | null }[];
  } | null = null;

  if (spjId) {
    linkedSpj = await prisma.spj.findFirst({
      where: { id: spjId, teamId: session.user.teamId, isDeleted: false },
      select: {
        id: true,
        perihal: true,
        jenisSpj: true,
        totalPengeluaran: true,
        terbayar: true,
        pembayaran: {
          orderBy: { tanggal: "asc" },
          select: { nominal: true, tanggal: true, keterangan: true },
        },
      },
    });
  }

  const nama = payload.nama?.trim() || linkedSpj?.perihal?.trim() || "";
  if (!nama) throw new Error("Nama arus kas wajib diisi.");

  const saldoAwalTunai = Math.round(Number(payload.saldoAwalTunai || 0));
  const saldoAwalNonTunai = Math.round(Number(payload.saldoAwalNonTunai || 0));

  const created = await prisma.$transaction(async (tx) => {
    const buku = await tx.bukuKas.create({
      data: {
        teamId: session.user.teamId,
        spjId: linkedSpj ? linkedSpj.id : null,
        nama,
        penanggungJawab: payload.penanggungJawab?.trim() || null,
        saldoAwalTunai: BigInt(saldoAwalTunai),
        saldoAwalNonTunai: BigInt(saldoAwalNonTunai),
      },
    });

    // Jika diminta muat data awal dari SPJ, salin riwayat uang muka (SpjPembayaran) sebagai transaksi MASUK awal
    if (linkedSpj && payload.loadInitFromSpj) {
      if (linkedSpj.pembayaran.length > 0) {
        for (const p of linkedSpj.pembayaran) {
          const val = Number(p.nominal);
          if (val === 0) continue;
          await tx.arusKasTransaksi.create({
            data: {
              bukuKasId: buku.id,
              teamId: session.user.teamId,
              createdById: session.user.id,
              jenis: val > 0 ? "MASUK" : "KELUAR",
              akun: "NON_TUNAI",
              nominalTunai: BigInt(0),
              nominalNonTunai: BigInt(Math.abs(val)),
              uraian: p.keterangan || (val > 0 ? "Uang Muka SPJ" : "Pengembalian Uang Muka"),
              kategori: "Anggaran / Dana",
              tanggal: p.tanggal,
              spjId: linkedSpj.id,
            },
          });
        }
      } else if (saldoAwalTunai === 0 && saldoAwalNonTunai === 0 && linkedSpj.totalPengeluaran > BigInt(0)) {
        await tx.arusKasTransaksi.create({
          data: {
            bukuKasId: buku.id,
            teamId: session.user.teamId,
            createdById: session.user.id,
            jenis: "MASUK",
            akun: "NON_TUNAI",
            nominalTunai: BigInt(0),
            nominalNonTunai: linkedSpj.totalPengeluaran,
            uraian: `Dana Awal SPJ: ${linkedSpj.perihal || linkedSpj.jenisSpj}`,
            kategori: "Anggaran / Dana",
            tanggal: new Date(),
            spjId: linkedSpj.id,
          },
        });
      }
    }

    return buku;
  });

  revalidatePath("/dashboard/arus-kas");
  return {
    id: created.id,
    nama: created.nama,
    penanggungJawab: created.penanggungJawab,
    saldoAwalTunai: Number(created.saldoAwalTunai),
    saldoAwalNonTunai: Number(created.saldoAwalNonTunai),
    spjId: created.spjId,
    spj: linkedSpj
      ? {
          id: linkedSpj.id,
          perihal: linkedSpj.perihal,
          jenisSpj: linkedSpj.jenisSpj,
          totalPengeluaran: Number(linkedSpj.totalPengeluaran),
          terbayar: linkedSpj.terbayar,
        }
      : null,
    createdAt: created.createdAt.toISOString(),
  } satisfies BukuKasDto;
}

export async function updateBukuKas(
  bukuKasId: string,
  payload: {
    nama?: string;
    penanggungJawab?: string | null;
    saldoAwalTunai?: number;
    saldoAwalNonTunai?: number;
  }
) {
  const session = await requireSession();
  const existing = await prisma.bukuKas.findFirst({
    where: { id: bukuKasId, teamId: session.user.teamId },
  });
  if (!existing) throw new Error("Buku kas tidak ditemukan.");

  const updated = await prisma.bukuKas.update({
    where: { id: bukuKasId },
    data: {
      ...(payload.nama !== undefined ? { nama: payload.nama.trim() || existing.nama } : {}),
      ...(payload.penanggungJawab !== undefined
        ? { penanggungJawab: payload.penanggungJawab?.trim() || null }
        : {}),
      ...(payload.saldoAwalTunai !== undefined
        ? { saldoAwalTunai: BigInt(Math.round(Number(payload.saldoAwalTunai || 0))) }
        : {}),
      ...(payload.saldoAwalNonTunai !== undefined
        ? { saldoAwalNonTunai: BigInt(Math.round(Number(payload.saldoAwalNonTunai || 0))) }
        : {}),
    },
  });

  revalidatePath("/dashboard/arus-kas");
  revalidatePath(`/dashboard/arus-kas/${bukuKasId}`);
  return {
    id: updated.id,
    nama: updated.nama,
    penanggungJawab: updated.penanggungJawab,
    saldoAwalTunai: Number(updated.saldoAwalTunai),
    saldoAwalNonTunai: Number(updated.saldoAwalNonTunai),
    spjId: updated.spjId,
    createdAt: updated.createdAt.toISOString(),
  } satisfies BukuKasDto;
}

export async function deleteBukuKas(bukuKasId: string) {
  const session = await requireSession();

  const existing = await prisma.bukuKas.findFirst({
    where: { id: bukuKasId, teamId: session.user.teamId },
  });
  if (!existing) throw new Error("Buku kas tidak ditemukan.");

  await prisma.bukuKas.delete({ where: { id: bukuKasId } });
  revalidatePath("/dashboard/arus-kas");
  return { success: true };
}

export async function createArusKasTransaksi(payload: {
  bukuKasId: string;
  jenis: "MASUK" | "KELUAR" | "PINDAH";
  akun: "TUNAI" | "NON_TUNAI" | "MULTI";
  nominalTunai: number;
  nominalNonTunai: number;
  arahPindah?: "NON_TUNAI_KE_TUNAI" | "TUNAI_KE_NON_TUNAI" | null;
  uraian: string;
  kategori: string;
  tanggal: string;
  nomorBukti?: string | null;
  fotoNotaUrl?: string | null;
  spjId?: string | null;
  syncToSpjPembayaran?: boolean;
}) {
  const session = await requireSession();

  const buku = await prisma.bukuKas.findFirst({
    where: { id: payload.bukuKasId, teamId: session.user.teamId },
  });
  if (!buku) throw new Error("Buku kas tidak ditemukan.");

  const uraian = payload.uraian?.trim();
  if (!uraian) throw new Error("Uraian transaksi wajib diisi.");

  const nominalTunai = Math.max(0, Math.round(Number(payload.nominalTunai || 0)));
  const nominalNonTunai = Math.max(0, Math.round(Number(payload.nominalNonTunai || 0)));
  const totalNominal = nominalTunai + nominalNonTunai;
  if (totalNominal <= 0) throw new Error("Nominal transaksi harus lebih dari 0.");

  const spjId = payload.spjId?.trim() || null;
  const tanggal = payload.tanggal ? new Date(payload.tanggal) : new Date();

  const created = await prisma.$transaction(async (tx) => {
    const trx = await tx.arusKasTransaksi.create({
      data: {
        bukuKasId: buku.id,
        teamId: session.user.teamId,
        createdById: session.user.id,
        jenis: payload.jenis,
        akun: payload.jenis === "PINDAH" ? "MULTI" : payload.akun,
        nominalTunai: BigInt(nominalTunai),
        nominalNonTunai: BigInt(nominalNonTunai),
        arahPindah: payload.jenis === "PINDAH" ? (payload.arahPindah || "NON_TUNAI_KE_TUNAI") : null,
        uraian,
        kategori: payload.jenis === "PINDAH" ? "Mutasi Saldo" : (payload.kategori?.trim() || "Operasional"),
        tanggal,
        nomorBukti: payload.nomorBukti?.trim() || null,
        fotoNotaUrl: payload.fotoNotaUrl?.trim() || null,
        spjId,
      },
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
    });

    // Opsional: catat juga ke SpjPembayaran agar sisa DOPD SPJ ikut ter-update
    if (spjId && payload.syncToSpjPembayaran && payload.jenis !== "PINDAH") {
      const spj = await tx.spj.findFirst({
        where: { id: spjId, teamId: session.user.teamId },
        select: { id: true, totalPengeluaran: true },
      });
      if (spj) {
        const signedNominal = payload.jenis === "MASUK" ? -totalNominal : totalNominal;
        await tx.spjPembayaran.create({
          data: {
            spjId,
            nominal: BigInt(signedNominal),
            tanggal,
            keterangan: `[Arus Kas] ${uraian}`,
          },
        });
        const allPayments = await tx.spjPembayaran.findMany({
          where: { spjId },
          select: { nominal: true },
        });
        const totalDiterima = allPayments.reduce((acc, p) => acc + p.nominal, BigInt(0));
        const isLunas = spj.totalPengeluaran > BigInt(0) && totalDiterima === spj.totalPengeluaran;
        await tx.spj.update({
          where: { id: spjId },
          data: { terbayar: isLunas },
        });
      }
    }

    return trx;
  });

  revalidatePath("/dashboard/arus-kas");
  if (spjId) {
    revalidatePath(`/dashboard/spj/${spjId}`);
    revalidatePath("/dashboard/spj");
  }

  return {
    id: created.id,
    bukuKasId: created.bukuKasId,
    jenis: created.jenis as ArusKasTransaksiDto["jenis"],
    akun: created.akun as ArusKasTransaksiDto["akun"],
    nominalTunai: Number(created.nominalTunai),
    nominalNonTunai: Number(created.nominalNonTunai),
    arahPindah: created.arahPindah as ArusKasTransaksiDto["arahPindah"],
    uraian: created.uraian,
    kategori: created.kategori,
    tanggal: created.tanggal.toISOString(),
    nomorBukti: created.nomorBukti,
    fotoNotaUrl: created.fotoNotaUrl,
    spjId: created.spjId,
    spj: created.spj
      ? {
          id: created.spj.id,
          perihal: created.spj.perihal,
          jenisSpj: created.spj.jenisSpj,
          totalPengeluaran: Number(created.spj.totalPengeluaran),
          terbayar: created.spj.terbayar,
        }
      : null,
    createdAt: created.createdAt.toISOString(),
  } satisfies ArusKasTransaksiDto;
}

export async function updateArusKasTransaksi(
  id: string,
  payload: {
    jenis: "MASUK" | "KELUAR" | "PINDAH";
    akun: "TUNAI" | "NON_TUNAI" | "MULTI";
    nominalTunai: number;
    nominalNonTunai: number;
    arahPindah?: "NON_TUNAI_KE_TUNAI" | "TUNAI_KE_NON_TUNAI" | null;
    uraian: string;
    kategori: string;
    tanggal: string;
    nomorBukti?: string | null;
    fotoNotaUrl?: string | null;
    spjId?: string | null;
  }
) {
  const session = await requireSession();
  const existing = await prisma.arusKasTransaksi.findFirst({
    where: { id, teamId: session.user.teamId },
  });
  if (!existing) throw new Error("Transaksi tidak ditemukan.");

  const uraian = payload.uraian?.trim();
  if (!uraian) throw new Error("Uraian transaksi wajib diisi.");

  const nominalTunai = Math.max(0, Math.round(Number(payload.nominalTunai || 0)));
  const nominalNonTunai = Math.max(0, Math.round(Number(payload.nominalNonTunai || 0)));
  if (nominalTunai + nominalNonTunai <= 0) {
    throw new Error("Nominal transaksi harus lebih dari 0.");
  }

  const updated = await prisma.arusKasTransaksi.update({
    where: { id },
    data: {
      jenis: payload.jenis,
      akun: payload.jenis === "PINDAH" ? "MULTI" : payload.akun,
      nominalTunai: BigInt(nominalTunai),
      nominalNonTunai: BigInt(nominalNonTunai),
      arahPindah: payload.jenis === "PINDAH" ? (payload.arahPindah || "NON_TUNAI_KE_TUNAI") : null,
      uraian,
      kategori: payload.jenis === "PINDAH" ? "Mutasi Saldo" : (payload.kategori?.trim() || "Operasional"),
      tanggal: payload.tanggal ? new Date(payload.tanggal) : existing.tanggal,
      nomorBukti: payload.nomorBukti?.trim() || null,
      ...(payload.fotoNotaUrl !== undefined ? { fotoNotaUrl: payload.fotoNotaUrl?.trim() || null } : {}),
      spjId: payload.spjId?.trim() || null,
    },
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
  });

  revalidatePath("/dashboard/arus-kas");
  return {
    id: updated.id,
    bukuKasId: updated.bukuKasId,
    jenis: updated.jenis as ArusKasTransaksiDto["jenis"],
    akun: updated.akun as ArusKasTransaksiDto["akun"],
    nominalTunai: Number(updated.nominalTunai),
    nominalNonTunai: Number(updated.nominalNonTunai),
    arahPindah: updated.arahPindah as ArusKasTransaksiDto["arahPindah"],
    uraian: updated.uraian,
    kategori: updated.kategori,
    tanggal: updated.tanggal.toISOString(),
    nomorBukti: updated.nomorBukti,
    fotoNotaUrl: updated.fotoNotaUrl,
    spjId: updated.spjId,
    spj: updated.spj
      ? {
          id: updated.spj.id,
          perihal: updated.spj.perihal,
          jenisSpj: updated.spj.jenisSpj,
          totalPengeluaran: Number(updated.spj.totalPengeluaran),
          terbayar: updated.spj.terbayar,
        }
      : null,
    createdAt: updated.createdAt.toISOString(),
  } satisfies ArusKasTransaksiDto;
}

export async function deleteArusKasTransaksi(id: string) {
  const session = await requireSession();
  const existing = await prisma.arusKasTransaksi.findFirst({
    where: { id, teamId: session.user.teamId },
  });
  if (!existing) throw new Error("Transaksi tidak ditemukan.");

  await prisma.arusKasTransaksi.delete({ where: { id } });
  revalidatePath("/dashboard/arus-kas");
  return { success: true };
}
