import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getTahunAnggaranDetail } from "@/app/actions/anggaran";
import { redirect } from "next/navigation";
import { FileText, TrendingDown, Wallet, PieChart } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import {
  PageShell,
  PageHeader,
  SummaryGrid,
  SummaryCard,
  EmptyState,
} from "@/components/shared";
import SerapanDetailView from "./SerapanDetailView";
import YearSelector from "./YearSelector";

export const metadata = {
  title: "Rincian Serapan Anggaran - SIPADIN",
};

export default async function SerapanAnggaranPage({
  searchParams,
}: {
  searchParams: Promise<{ tahun?: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const sp = await searchParams;

  const recentTahunRows = await prisma.tahunAnggaran.findMany({
    orderBy: { tahun: "desc" },
    select: { tahun: true },
  });

  const tahunList = recentTahunRows.map((r) => r.tahun);

  if (tahunList.length === 0) {
    return (
      <PageShell>
        <PageHeader
          title="Serapan Anggaran"
          description="Pantau rincian pagu, realisasi, dan sisa saldo anggaran."
          backHref="/dashboard/tahun-anggaran"
          backLabel="Kembali ke Tahun Anggaran"
        />
        <EmptyState
          title="Belum ada data tahun anggaran"
          description="Tambahkan tahun anggaran terlebih dahulu untuk melihat serapan."
        />
      </PageShell>
    );
  }

  const selectedTahun =
    sp?.tahun && tahunList.includes(sp.tahun) ? sp.tahun : tahunList[0];

  let initialSerapanData: any = null;
  try {
    initialSerapanData = await getTahunAnggaranDetail(selectedTahun);
  } catch (e) {
    console.error(e);
  }

  let totalPagu = BigInt(0);
  let totalSisa = BigInt(0);
  if (initialSerapanData?.kegiatan) {
    initialSerapanData.kegiatan.forEach((k: any) => {
      k.subKegiatan.forEach((s: any) => {
        s.rekening.forEach((r: any) => {
          totalPagu += BigInt(r.saldoAwal);
          totalSisa += BigInt(r.sisaSaldo);
        });
      });
    });
  }
  const totalRealisasi = totalPagu - totalSisa;
  const percent =
    totalPagu > BigInt(0)
      ? Number((totalRealisasi * BigInt(1000)) / totalPagu) / 10
      : 0;

  return (
    <PageShell>
      <PageHeader
        title="Serapan Anggaran"
        description="Pantau rincian pagu, realisasi, dan sisa saldo anggaran."
        backHref="/dashboard/tahun-anggaran"
        backLabel="Kembali ke Tahun Anggaran"
        actions={
          <YearSelector tahunList={tahunList} currentTahun={selectedTahun} />
        }
      />

      <SummaryGrid columns={4}>
        <SummaryCard
          title="Total Pagu"
          value={formatCurrency(totalPagu.toString())}
          subtitle={`TA ${selectedTahun}`}
          icon={<FileText />}
          tone="slate"
        />
        <SummaryCard
          title="Realisasi"
          value={formatCurrency(totalRealisasi.toString())}
          subtitle={`TA ${selectedTahun}`}
          icon={<TrendingDown />}
          tone="rose"
        />
        <SummaryCard
          title="Sisa Saldo"
          value={formatCurrency(totalSisa.toString())}
          subtitle={`TA ${selectedTahun}`}
          icon={<Wallet />}
          tone="emerald"
        />
        <SummaryCard
          title="Persentase Serapan"
          value={`${percent.toFixed(1)}%`}
          subtitle={`TA ${selectedTahun}`}
          icon={<PieChart />}
          tone={percent < 50 ? "rose" : percent < 70 ? "amber" : "emerald"}
        />
      </SummaryGrid>

      <SerapanDetailView
        tahunList={tahunList}
        initialData={initialSerapanData}
        initialTahun={selectedTahun}
      />
    </PageShell>
  );
}
