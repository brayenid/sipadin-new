"use client";

import { useState, useEffect } from "react";
import { Document, Page, Text, View, StyleSheet, pdf } from "@react-pdf/renderer";
import { formatWita } from "@/lib/date-utils";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FileDown, Loader2 } from "lucide-react";
import { getPerjadinForPdfExport } from "@/app/actions/spj";
import { toast } from "sonner";

type PerjadinRow = {
  id: string;
  namaPersonel: string;
  tglBerangkat: string | null;
  tglKembali: string | null;
};

const pdfStyles = StyleSheet.create({
  page: {
    padding: 32,
    fontSize: 10,
    fontFamily: "Helvetica",
    color: "#111111",
  },
  title: {
    fontSize: 12,
    fontFamily: "Helvetica-Bold",
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 9.5,
    color: "#444444",
    marginBottom: 14,
  },
  table: {
    width: "100%",
    borderStyle: "solid",
    borderWidth: 1,
    borderColor: "#222222",
    borderRightWidth: 0,
    borderBottomWidth: 0,
  },
  row: {
    flexDirection: "row",
  },
  headerRow: {
    flexDirection: "row",
    backgroundColor: "#F2F2F2",
  },
  cellNo: {
    width: "8%",
    borderStyle: "solid",
    borderWidth: 1,
    borderColor: "#222222",
    borderLeftWidth: 0,
    borderTopWidth: 0,
    padding: 6,
    textAlign: "center",
  },
  cellNama: {
    width: "44%",
    borderStyle: "solid",
    borderWidth: 1,
    borderColor: "#222222",
    borderLeftWidth: 0,
    borderTopWidth: 0,
    padding: 6,
  },
  cellTanggal: {
    width: "24%",
    borderStyle: "solid",
    borderWidth: 1,
    borderColor: "#222222",
    borderLeftWidth: 0,
    borderTopWidth: 0,
    padding: 6,
    textAlign: "center",
  },
  headerText: {
    fontFamily: "Helvetica-Bold",
    fontSize: 9.5,
  },
  bodyText: {
    fontSize: 9.5,
  },
});

function PerjadinPdfDocument({
  rows,
  startDate,
  endDate,
}: {
  rows: PerjadinRow[];
  startDate: string;
  endDate: string;
}) {
  const periodeLabel = `${formatWita(startDate, "dd MMMM yyyy")} s.d. ${formatWita(endDate, "dd MMMM yyyy")}`;

  return (
    <Document>
      <Page size="A4" style={pdfStyles.page}>
        <Text style={pdfStyles.title}>Daftar Kegiatan Perjalanan Dinas (Perjadin)</Text>
        <Text style={pdfStyles.subtitle}>
          Periode: {periodeLabel} ({rows.length} kegiatan)
        </Text>

        <View style={pdfStyles.table}>
          <View style={pdfStyles.headerRow} fixed>
            <View style={pdfStyles.cellNo}>
              <Text style={pdfStyles.headerText}>No</Text>
            </View>
            <View style={pdfStyles.cellNama}>
              <Text style={pdfStyles.headerText}>Nama Personel</Text>
            </View>
            <View style={pdfStyles.cellTanggal}>
              <Text style={pdfStyles.headerText}>Tanggal Berangkat</Text>
            </View>
            <View style={pdfStyles.cellTanggal}>
              <Text style={pdfStyles.headerText}>Tanggal Kembali</Text>
            </View>
          </View>

          {rows.map((item, idx) => (
            <View key={item.id} style={pdfStyles.row} wrap={false}>
              <View style={pdfStyles.cellNo}>
                <Text style={pdfStyles.bodyText}>{idx + 1}</Text>
              </View>
              <View style={pdfStyles.cellNama}>
                <Text style={pdfStyles.bodyText}>{item.namaPersonel}</Text>
              </View>
              <View style={pdfStyles.cellTanggal}>
                <Text style={pdfStyles.bodyText}>
                  {item.tglBerangkat ? formatWita(item.tglBerangkat, "dd MMM yyyy") : "-"}
                </Text>
              </View>
              <View style={pdfStyles.cellTanggal}>
                <Text style={pdfStyles.bodyText}>
                  {item.tglKembali ? formatWita(item.tglKembali, "dd MMM yyyy") : "-"}
                </Text>
              </View>
            </View>
          ))}
        </View>
      </Page>
    </Document>
  );
}

function getDefaultMonthRange() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth(); // 0-indexed
  const pad = (n: number) => String(n).padStart(2, "0");
  const lastDay = new Date(year, month + 1, 0).getDate();
  return {
    start: `${year}-${pad(month + 1)}-01`,
    end: `${year}-${pad(month + 1)}-${pad(lastDay)}`,
  };
}

export default function SpjExportPdfModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) {
      const def = getDefaultMonthRange();
      setStartDate(def.start);
      setEndDate(def.end);
    }
  }, [open]);

  const handleExportPdf = async () => {
    if (!startDate || !endDate) {
      toast.error("Harap isi tanggal mulai dan tanggal selesai.");
      return;
    }
    if (startDate > endDate) {
      toast.error("Tanggal mulai tidak boleh lebih besar dari tanggal selesai.");
      return;
    }

    setLoading(true);
    try {
      const rows = await getPerjadinForPdfExport(startDate, endDate);
      if (rows.length === 0) {
        toast.error("Tidak ada kegiatan Perjadin pada rentang tanggal tersebut.");
        return;
      }

      const blob = await pdf(
        <PerjadinPdfDocument rows={rows} startDate={startDate} endDate={endDate} />
      ).toBlob();

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Perjadin_${startDate}_sd_${endDate}.pdf`;
      a.click();
      URL.revokeObjectURL(url);

      toast.success(`Berhasil mengekspor ${rows.length} kegiatan Perjadin ke PDF.`);
      onOpenChange(false);
    } catch (err: any) {
      toast.error(err?.message || "Gagal mengekspor PDF Perjadin.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !loading && onOpenChange(v)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base">Export Cepat PDF Perjadin</DialogTitle>
          <DialogDescription className="text-xs">
            Mengekspor tabel sederhana khusus SPJ <strong>Perjadin</strong> (Nama Personel,
            Tanggal Berangkat, Tanggal Kembali). Kegiatan yang melintasi batas rentang tanggal
            (misal tgl 31–1) otomatis ikut masuk.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-3 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="pdf-start-date" className="text-xs">
              Dari Tanggal
            </Label>
            <Input
              id="pdf-start-date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="text-xs h-9"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pdf-end-date" className="text-xs">
              Sampai Tanggal
            </Label>
            <Input
              id="pdf-end-date"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="text-xs h-9"
            />
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={loading}
          >
            Batal
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleExportPdf}
            disabled={loading}
            className="gap-1.5"
          >
            {loading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Menyiapkan PDF...
              </>
            ) : (
              <>
                <FileDown className="w-3.5 h-3.5" />
                Export PDF
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
