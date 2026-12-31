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
  rosterNames: string[];
  tglBerangkat: string | null;
  tglKembali: string | null;
};

type PdfPreset = "PER_KEGIATAN" | "PER_PERSONEL" | "MATRIKS_KALENDER";

const pdfStyles = StyleSheet.create({
  page: {
    padding: 28,
    fontSize: 9.5,
    fontFamily: "Helvetica",
    color: "#111111",
  },
  title: {
    fontSize: 12,
    fontFamily: "Helvetica-Bold",
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 9,
    color: "#444444",
    marginBottom: 12,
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
  cell: {
    borderStyle: "solid",
    borderWidth: 1,
    borderColor: "#222222",
    borderLeftWidth: 0,
    borderTopWidth: 0,
    padding: 5,
  },
  headerText: {
    fontFamily: "Helvetica-Bold",
    fontSize: 9,
  },
  bodyText: {
    fontSize: 9,
  },
  matrixCell: {
    borderStyle: "solid",
    borderWidth: 1,
    borderColor: "#222222",
    borderLeftWidth: 0,
    borderTopWidth: 0,
    paddingVertical: 3.5,
    paddingHorizontal: 1,
    textAlign: "center",
  },
  matrixText: {
    fontSize: 7,
  },
  matrixHeaderText: {
    fontFamily: "Helvetica-Bold",
    fontSize: 7,
  },
});

function toYmd(dateStr: string) {
  return dateStr.slice(0, 10);
}

function getDateDaysBetween(startYmd: string, endYmd: string): string[] {
  const days: string[] = [];
  const cur = new Date(`${startYmd}T00:00:00Z`);
  const end = new Date(`${endYmd}T00:00:00Z`);
  while (cur <= end && days.length < 35) {
    days.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return days;
}

function buildPersonelSummary(rows: PerjadinRow[], startDate: string, endDate: string) {
  const map = new Map<
    string,
    { nama: string; ranges: string[]; dlDates: Set<string> }
  >();

  for (const row of rows) {
    if (!row.tglBerangkat || !row.tglKembali) continue;
    const bYmd = toYmd(row.tglBerangkat);
    const kYmd = toYmd(row.tglKembali);
    const rangeLabel =
      bYmd === kYmd
        ? formatWita(row.tglBerangkat, "dd MMM")
        : `${formatWita(row.tglBerangkat, "dd MMM")}–${formatWita(row.tglKembali, "dd MMM")}`;

    // Clamp to [startDate, endDate] for counting DL days within selected period
    const clampedStart = bYmd < startDate ? startDate : bYmd;
    const clampedEnd = kYmd > endDate ? endDate : kYmd;
    const activeDays = clampedStart <= clampedEnd ? getDateDaysBetween(clampedStart, clampedEnd) : [];

    const names = row.rosterNames.length > 0 ? row.rosterNames : ["-"];
    for (const rawName of names) {
      const key = rawName.toLowerCase();
      if (!map.has(key)) {
        map.set(key, { nama: rawName, ranges: [], dlDates: new Set() });
      }
      const entry = map.get(key)!;
      entry.ranges.push(rangeLabel);
      for (const d of activeDays) entry.dlDates.add(d);
    }
  }

  return Array.from(map.values()).sort((a, b) => a.nama.localeCompare(b.nama));
}

function PerjadinPdfDocument({
  rows,
  startDate,
  endDate,
  preset,
}: {
  rows: PerjadinRow[];
  startDate: string;
  endDate: string;
  preset: PdfPreset;
}) {
  const periodeLabel = `${formatWita(startDate, "dd MMMM yyyy")} s.d. ${formatWita(endDate, "dd MMMM yyyy")}`;

  if (preset === "PER_PERSONEL") {
    const summary = buildPersonelSummary(rows, startDate, endDate);
    return (
      <Document>
        <Page size="A4" style={pdfStyles.page}>
          <Text style={pdfStyles.title}>Rekap Perjadin Per Personel (Operator Presensi)</Text>
          <Text style={pdfStyles.subtitle}>
            Periode: {periodeLabel} ({summary.length} personel)
          </Text>

          <View style={pdfStyles.table}>
            <View style={pdfStyles.headerRow} fixed>
              <View style={[pdfStyles.cell, { width: "8%", textAlign: "center" }]}>
                <Text style={pdfStyles.headerText}>No</Text>
              </View>
              <View style={[pdfStyles.cell, { width: "26%" }]}>
                <Text style={pdfStyles.headerText}>Nama Personel</Text>
              </View>
              <View style={[pdfStyles.cell, { width: "52%" }]}>
                <Text style={pdfStyles.headerText}>Tanggal Dinas Luar (DL)</Text>
              </View>
              <View style={[pdfStyles.cell, { width: "14%", textAlign: "center" }]}>
                <Text style={pdfStyles.headerText}>Total Hari</Text>
              </View>
            </View>

            {summary.map((item, idx) => (
              <View key={item.nama + idx} style={pdfStyles.row} wrap={false}>
                <View style={[pdfStyles.cell, { width: "8%", textAlign: "center" }]}>
                  <Text style={pdfStyles.bodyText}>{idx + 1}</Text>
                </View>
                <View style={[pdfStyles.cell, { width: "26%" }]}>
                  <Text style={pdfStyles.bodyText}>{item.nama}</Text>
                </View>
                <View style={[pdfStyles.cell, { width: "52%" }]}>
                  <Text style={pdfStyles.bodyText}>{item.ranges.join(", ")}</Text>
                </View>
                <View style={[pdfStyles.cell, { width: "14%", textAlign: "center" }]}>
                  <Text style={pdfStyles.bodyText}>{item.dlDates.size} hari</Text>
                </View>
              </View>
            ))}
          </View>
        </Page>
      </Document>
    );
  }

  if (preset === "MATRIKS_KALENDER") {
    const summary = buildPersonelSummary(rows, startDate, endDate);
    const days = getDateDaysBetween(startDate, endDate);
    const dayColWidth = `${(76 / Math.max(days.length, 1)).toFixed(3)}%`;

    return (
      <Document>
        <Page size="A4" orientation="landscape" style={pdfStyles.page}>
          <Text style={pdfStyles.title}>Matriks Dinas Luar (DL) Perjadin</Text>
          <Text style={pdfStyles.subtitle}>
            Periode: {periodeLabel} ({summary.length} personel) — Tanda &quot;DL&quot; menunjukkan
            personel sedang melaksanakan Perjadin.
          </Text>

          <View style={pdfStyles.table}>
            <View style={pdfStyles.headerRow} fixed>
              <View style={[pdfStyles.matrixCell, { width: "4%" }]}>
                <Text style={pdfStyles.matrixHeaderText}>No</Text>
              </View>
              <View style={[pdfStyles.matrixCell, { width: "14%", textAlign: "left", paddingLeft: 4 }]}>
                <Text style={pdfStyles.matrixHeaderText}>Nama Personel</Text>
              </View>
              {days.map((d) => (
                <View key={d} style={[pdfStyles.matrixCell, { width: dayColWidth }]}>
                  <Text style={pdfStyles.matrixHeaderText}>{d.slice(8, 10)}</Text>
                </View>
              ))}
              <View style={[pdfStyles.matrixCell, { width: "6%" }]}>
                <Text style={pdfStyles.matrixHeaderText}>Total</Text>
              </View>
            </View>

            {summary.map((item, idx) => (
              <View key={item.nama + idx} style={pdfStyles.row} wrap={false}>
                <View style={[pdfStyles.matrixCell, { width: "4%" }]}>
                  <Text style={pdfStyles.matrixText}>{idx + 1}</Text>
                </View>
                <View style={[pdfStyles.matrixCell, { width: "14%", textAlign: "left", paddingLeft: 4 }]}>
                  <Text style={pdfStyles.matrixText}>{item.nama}</Text>
                </View>
                {days.map((d) => (
                  <View key={d} style={[pdfStyles.matrixCell, { width: dayColWidth }]}>
                    <Text style={pdfStyles.matrixText}>{item.dlDates.has(d) ? "DL" : ""}</Text>
                  </View>
                ))}
                <View style={[pdfStyles.matrixCell, { width: "6%" }]}>
                  <Text style={pdfStyles.matrixText}>{item.dlDates.size}</Text>
                </View>
              </View>
            ))}
          </View>
        </Page>
      </Document>
    );
  }

  // Default: PER_KEGIATAN
  return (
    <Document>
      <Page size="A4" style={pdfStyles.page}>
        <Text style={pdfStyles.title}>Daftar Kegiatan Perjalanan Dinas (Perjadin)</Text>
        <Text style={pdfStyles.subtitle}>
          Periode: {periodeLabel} ({rows.length} kegiatan)
        </Text>

        <View style={pdfStyles.table}>
          <View style={pdfStyles.headerRow} fixed>
            <View style={[pdfStyles.cell, { width: "8%", textAlign: "center" }]}>
              <Text style={pdfStyles.headerText}>No</Text>
            </View>
            <View style={[pdfStyles.cell, { width: "44%" }]}>
              <Text style={pdfStyles.headerText}>Nama Personel</Text>
            </View>
            <View style={[pdfStyles.cell, { width: "24%", textAlign: "center" }]}>
              <Text style={pdfStyles.headerText}>Tanggal Berangkat</Text>
            </View>
            <View style={[pdfStyles.cell, { width: "24%", textAlign: "center" }]}>
              <Text style={pdfStyles.headerText}>Tanggal Kembali</Text>
            </View>
          </View>

          {rows.map((item, idx) => (
            <View key={item.id} style={pdfStyles.row} wrap={false}>
              <View style={[pdfStyles.cell, { width: "8%", textAlign: "center" }]}>
                <Text style={pdfStyles.bodyText}>{idx + 1}</Text>
              </View>
              <View style={[pdfStyles.cell, { width: "44%" }]}>
                <Text style={pdfStyles.bodyText}>{item.namaPersonel}</Text>
              </View>
              <View style={[pdfStyles.cell, { width: "24%", textAlign: "center" }]}>
                <Text style={pdfStyles.bodyText}>
                  {item.tglBerangkat ? formatWita(item.tglBerangkat, "dd MMM yyyy") : "-"}
                </Text>
              </View>
              <View style={[pdfStyles.cell, { width: "24%", textAlign: "center" }]}>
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
  const month = now.getMonth();
  const pad = (n: number) => String(n).padStart(2, "0");
  const lastDay = new Date(year, month + 1, 0).getDate();
  return {
    start: `${year}-${pad(month + 1)}-01`,
    end: `${year}-${pad(month + 1)}-${pad(lastDay)}`,
  };
}

const PRESET_OPTIONS: { value: PdfPreset; title: string; desc: string }[] = [
  {
    value: "PER_KEGIATAN",
    title: "Per Kegiatan (Default)",
    desc: "Tabel kronologis: Nama Personel, Tanggal Berangkat, Tanggal Kembali.",
  },
  {
    value: "PER_PERSONEL",
    title: "Rekap Per Personel (Operator Presensi)",
    desc: "1 baris per personel (A–Z) berisi semua tanggal DL & total hari.",
  },
  {
    value: "MATRIKS_KALENDER",
    title: "Matriks Kalender 1–31 (Landscape)",
    desc: "Format lembar absen bulanan (kolom tanggal 01–31 dengan tanda DL).",
  },
];

export default function SpjExportPdfModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [preset, setPreset] = useState<PdfPreset>("PER_KEGIATAN");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) {
      const def = getDefaultMonthRange();
      setStartDate(def.start);
      setEndDate(def.end);
      setPreset("PER_KEGIATAN");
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
        <PerjadinPdfDocument
          rows={rows}
          startDate={startDate}
          endDate={endDate}
          preset={preset}
        />
      ).toBlob();

      const suffix =
        preset === "PER_PERSONEL"
          ? "PerPersonel"
          : preset === "MATRIKS_KALENDER"
          ? "MatriksDL"
          : "PerKegiatan";

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Perjadin_${suffix}_${startDate}_sd_${endDate}.pdf`;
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
            Mengekspor tabel sederhana khusus SPJ <strong>Perjadin</strong>. Kegiatan yang
            melintasi batas rentang tanggal (misal tgl 31–1) otomatis ikut masuk.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-1">
          <div className="grid grid-cols-2 gap-3">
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

          <div className="space-y-2">
            <Label className="text-xs">Preset Tampilan PDF</Label>
            <div className="space-y-1.5">
              {PRESET_OPTIONS.map((opt) => {
                const active = preset === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setPreset(opt.value)}
                    className={`w-full text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? "border-primary bg-primary/5"
                        : "border-border hover:bg-muted/50"
                    }`}
                  >
                    <div className="text-xs font-semibold text-foreground">{opt.title}</div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">{opt.desc}</div>
                  </button>
                );
              })}
            </div>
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
