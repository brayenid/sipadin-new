import { getVendors } from "@/app/actions/vendor";
import { auth } from "@/lib/auth";
import VendorList from "./VendorList";
import { PageShell, PageHeader } from "@/components/shared";

export const metadata = {
  title: "Master Vendor - SIPADIN",
};

export default async function VendorPage() {
  const session = await auth();
  const isSuperAdmin = session?.user?.role === "SUPER_ADMIN";
  const data = await getVendors();

  return (
    <PageShell>
      <PageHeader
        title="Master Vendor"
        description="Kelola data vendor, rumah makan, atau katering untuk SPJ Makan Minum."
      />

      <VendorList initialData={data} isSuperAdmin={isSuperAdmin} />
    </PageShell>
  );
}
