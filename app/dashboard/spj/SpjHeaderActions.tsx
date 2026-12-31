"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, FileText, BarChart2, Download, FileDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownButton } from "@/components/shared";
import VisumCepatModal from "./VisumCepatModal";
import SpjExportModal from "./SpjExportModal";
import SpjExportPdfModal from "./SpjExportPdfModal";

interface SpjHeaderActionsProps {
  pegawaiList: Array<{
    id: string;
    nama: string;
    nip?: string | null;
    jabatan?: string | null;
    pangkat?: string | null;
    golongan?: string | null;
    instansi?: string | null;
  }>;
}

export default function SpjHeaderActions({ pegawaiList }: SpjHeaderActionsProps) {
  const router = useRouter();
  const [visumOpen, setVisumOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportPdfOpen, setExportPdfOpen] = useState(false);

  return (
    <>
      <div className="hidden lg:flex items-center gap-2">
        <DropdownButton
          label="Lainnya"
          variant="outline"
          size="sm"
          items={[
            {
              label: "Visum Cepat",
              icon: <FileText />,
              onClick: () => setVisumOpen(true),
            },
            {
              label: "Rekap Perjadin",
              icon: <BarChart2 />,
              onClick: () => router.push("/dashboard/rekap-perjadin"),
            },
            {
              label: "Export Excel",
              icon: <Download />,
              onClick: () => setExportOpen(true),
              separatorBefore: true,
            },
            {
              label: "Export PDF Perjadin",
              icon: <FileDown />,
              onClick: () => setExportPdfOpen(true),
            },
          ]}
        />

        <Link href="/dashboard/spj/buat">
          <Button size="sm">
            <Plus className="size-3.5" />
            Buat SPJ
          </Button>
        </Link>
      </div>

      {/* Controlled Modals */}
      <VisumCepatModal
        pegawaiList={pegawaiList}
        open={visumOpen}
        onOpenChange={setVisumOpen}
        hideTrigger
      />
      <SpjExportModal
        open={exportOpen}
        onOpenChange={setExportOpen}
        customTrigger={<button type="button" className="hidden" aria-hidden="true" tabIndex={-1} />}
      />
      <SpjExportPdfModal
        open={exportPdfOpen}
        onOpenChange={setExportPdfOpen}
      />
    </>
  );
}
