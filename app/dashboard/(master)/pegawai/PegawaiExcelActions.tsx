"use client";

import { useState } from "react";
import * as XLSX from "xlsx";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Download, Upload, FileSpreadsheet, Loader2, AlertCircle, Plus, SlidersHorizontal } from "lucide-react";
import { importPegawaiExcel } from "@/app/actions/pegawai";
import { DropdownButton, BaseModal } from "@/components/shared";
import { toast } from "sonner";

type Pegawai = {
  id: string;
  nip: string | null;
  nama: string;
  pangkat: string | null;
  golongan: string | null;
  jabatan: string;
  instansi: string | null;
  eselon: string | null;
};

export default function PegawaiExcelActions({
  data,
  onAddRow,
}: {
  data: Pegawai[];
  onAddRow?: () => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number; batch: number; totalBatches: number } | null>(null);

  // EXPORT EXCEL
  const handleExport = () => {
    if (data.length === 0) {
      toast.error("Tidak ada data untuk diexport");
      return;
    }

    const exportData = data.map((item) => ({
      NIP: item.nip || "",
      "Nama Lengkap": item.nama,
      Pangkat: item.pangkat || "",
      Golongan: item.golongan || "",
      Jabatan: item.jabatan,
      Instansi: item.instansi || "",
      Eselon: item.eselon || "",
    }));

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Data Pegawai");

    // Tweak column width
    worksheet["!cols"] = [
      { wch: 20 }, // NIP
      { wch: 30 }, // Nama
      { wch: 15 }, // Pangkat
      { wch: 15 }, // Golongan
      { wch: 35 }, // Jabatan
      { wch: 35 }, // Instansi
      { wch: 10 }, // Eselon
    ];

    XLSX.writeFile(workbook, `Data_Pegawai_${new Date().toISOString().split("T")[0]}.xlsx`);
  };

  // DOWNLOAD TEMPLATE
  const handleDownloadTemplate = () => {
    const templateData = [
      {
        NIP: "198001012005011001",
        "Nama Lengkap": "Budi Santoso, S.Kom",
        Pangkat: "Penata",
        Golongan: "III/c",
        Jabatan: "Pranata Komputer Ahli Muda",
        Instansi: "Dinas Komunikasi dan Informatika",
        Eselon: "",
      },
      {
        NIP: "198502022010012002",
        "Nama Lengkap": "Siti Rahma, S.E.",
        Pangkat: "Penata Muda Tk. I",
        Golongan: "III/b",
        Jabatan: "Bendahara Pengeluaran",
        Instansi: "Sekretariat Daerah",
        Eselon: "",
      },
      {
        NIP: "",
        "Nama Lengkap": "Ahmad Yani",
        Pangkat: "",
        Golongan: "",
        Jabatan: "Tenaga Teknis (Non-ASN)",
        Instansi: "Bagian Umum",
        Eselon: "",
      }
    ];

    const worksheet = XLSX.utils.json_to_sheet(templateData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Template");

    worksheet["!cols"] = [
      { wch: 22 }, // NIP
      { wch: 30 }, // Nama Lengkap
      { wch: 20 }, // Pangkat
      { wch: 12 }, // Golongan
      { wch: 35 }, // Jabatan
      { wch: 35 }, // Instansi
      { wch: 10 }, // Eselon
    ];

    XLSX.writeFile(workbook, "Template_Import_Pegawai.xlsx");
  };

  // IMPORT EXCEL DENGAN CHUNKING BATCHING (Mendukung hingga ribuan data)
  const handleImport = async () => {
    if (!file) {
      toast.error("Pilih file excel terlebih dahulu");
      return;
    }

    setLoading(true);
    setProgress(null);
    try {
      const dataBuffer = await file.arrayBuffer();
      const workbook = XLSX.read(dataBuffer, { type: "array" });
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      
      const jsonData = XLSX.utils.sheet_to_json(worksheet) as any[];

      if (jsonData.length === 0) {
        throw new Error("File excel kosong");
      }

      const formattedData = jsonData.map((row) => ({
        nip: row["NIP"]?.toString().trim() || null,
        nama: row["Nama Lengkap"]?.toString().trim() || "",
        pangkat: row["Pangkat"]?.toString().trim() || null,
        golongan: row["Golongan"]?.toString().trim() || null,
        jabatan: row["Jabatan"]?.toString().trim() || "",
        instansi: row["Instansi"]?.toString().trim() || null,
        eselon: row["Eselon"]?.toString().trim() || null,
      })).filter(item => item.nama && item.jabatan); // Hapus baris yang kosong

      if (formattedData.length === 0) {
        throw new Error("Tidak ada data valid yang bisa diimport. Pastikan kolom Nama Lengkap dan Jabatan terisi.");
      }

      const CHUNK_SIZE = 500;
      const totalBatches = Math.ceil(formattedData.length / CHUNK_SIZE);
      let totalInserted = 0;
      let totalUpdated = 0;
      let totalSkipped = 0;

      for (let i = 0; i < formattedData.length; i += CHUNK_SIZE) {
        const chunk = formattedData.slice(i, i + CHUNK_SIZE);
        const batchNum = Math.floor(i / CHUNK_SIZE) + 1;
        const currentCount = Math.min(i + CHUNK_SIZE, formattedData.length);

        setProgress({
          current: currentCount,
          total: formattedData.length,
          batch: batchNum,
          totalBatches,
        });

        const result = await importPegawaiExcel(chunk);
        totalInserted += result.inserted;
        totalUpdated += result.updated;
        totalSkipped += result.skipped;
      }
      
      setIsOpen(false);
      setFile(null);
      setProgress(null);
      
      toast.success(
        `Import Selesai! ${totalInserted.toLocaleString("id-ID")} data baru, ${totalUpdated.toLocaleString("id-ID")} diperbarui (konflik NIP), ${totalSkipped.toLocaleString("id-ID")} dilewati.`, 
        { duration: 7000 }
      );
      
    } catch (err: any) {
      toast.error(err.message || "Gagal mengimport data");
    } finally {
      setLoading(false);
      setProgress(null);
    }
  };

  const dropdownItems = [
    ...(onAddRow
      ? [
          {
            label: "Tambah Baris",
            icon: <Plus className="w-3.5 h-3.5" />,
            onClick: onAddRow,
          },
        ]
      : []),
    {
      label: "Import Excel",
      icon: <Upload className="w-3.5 h-3.5" />,
      onClick: () => setIsOpen(true),
      separatorBefore: Boolean(onAddRow),
    },
    {
      label: "Export Excel",
      icon: <FileSpreadsheet className="w-3.5 h-3.5" />,
      onClick: handleExport,
    },
    {
      label: "Unduh Template",
      icon: <Download className="w-3.5 h-3.5" />,
      onClick: handleDownloadTemplate,
    },
  ];

  return (
    <>
      <DropdownButton
        label="Opsi"
        icon={<SlidersHorizontal className="w-4 h-4" />}
        items={dropdownItems}
        variant="outline"
      />

      <BaseModal
        open={isOpen}
        onOpenChange={setIsOpen}
        title="Import Data Pegawai"
        description="Pastikan format file Excel Anda sesuai dengan template yang disediakan."
        size="md"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsOpen(false)}
              disabled={loading}
              className="shadow-none"
            >
              Batal
            </Button>
            <Button
              type="button"
              onClick={handleImport}
              disabled={!file || loading}
              className="shadow-none"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {loading ? "Mengimpor..." : "Mulai Import"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="rounded-lg bg-slate-50 p-3.5 text-xs text-slate-600 flex items-start gap-2.5">
            <AlertCircle className="h-4 w-4 text-primary shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-slate-900">Resolusi Konflik NIP</p>
              <p className="mt-0.5 leading-relaxed">
                Jika <strong>NIP</strong> sudah ada di sistem, data lama akan{" "}
                <strong>diperbarui</strong> dengan data dari file Excel ini.
              </p>
            </div>
          </div>

          <div className="p-4 rounded-lg bg-slate-50 flex flex-col items-center justify-center gap-2 text-center">
            <FileSpreadsheet className="w-7 h-7 text-slate-500" />
            <p className="text-xs text-slate-600">
              Belum punya formatnya? Unduh template Excel terlebih dahulu.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDownloadTemplate}
              className="shadow-none"
            >
              <Download className="w-3.5 h-3.5" />
              Unduh Template
            </Button>
          </div>

          <div className="space-y-1.5">
            <Input
              type="file"
              accept=".xlsx, .xls"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              disabled={loading}
            />
          </div>

          {progress && (
            <div className="p-3 bg-slate-50 rounded-lg space-y-2">
              <div className="flex justify-between text-xs font-semibold text-slate-900">
                <span>
                  Batch {progress.batch} dari {progress.totalBatches}...
                </span>
                <span className="tabular-nums">
                  {Math.round((progress.current / progress.total) * 100)}%
                </span>
              </div>
              <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary transition-all duration-300 rounded-full"
                  style={{ width: `${(progress.current / progress.total) * 100}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-500 text-center tabular-nums">
                Memproses {progress.current.toLocaleString("id-ID")} dari{" "}
                {progress.total.toLocaleString("id-ID")} data
              </p>
            </div>
          )}
        </div>
      </BaseModal>
    </>
  );
}
