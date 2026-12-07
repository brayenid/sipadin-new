import { getAuditPenggunaanAnggaran } from "@/app/actions/anggaran";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import AuditAnggaranView from "./AuditAnggaranView";

export const metadata = {
  title: "Audit Penggunaan Anggaran - SIPADIN",
};

export default async function AuditTahunAnggaranPage({
  params,
}: {
  params: Promise<{ tahun: string }>;
}) {
  const session = await auth();
  if (!session) redirect("/login");

  const { tahun } = await params;
  const data = await getAuditPenggunaanAnggaran(tahun);

  return (
    <div className="p-4 sm:p-8">
      <AuditAnggaranView data={data} />
    </div>
  );
}
