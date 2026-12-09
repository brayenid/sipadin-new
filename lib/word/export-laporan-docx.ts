import {
  AlignmentType,
  BorderStyle,
  Document,
  ImageRun,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";

export interface LaporanDocxPayload {
  perihal: string;
  dasarLaporan: string;
  waktu: string;
  lokasi: string;
  tujuan: string;
  hasilMode: "POINTS" | "NARRATIVE" | string;
  hasilPembuka?: string;
  hasilPoin?: string[];
  hasilNarasi?: string | null;
  signerNama?: string;
  signerNip?: string;
  signerJabatan?: string;
  fontSizePt?: number;
}

const NO_BORDER = {
  top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
} as const;

export async function downloadLaporanDocx(payload: LaporanDocxPayload) {
  const halfPt = Math.round((payload.fontSizePt || 11) * 2);
  const font = "Arial";

  // Ambil logo Kutai Barat dari /logo.png (opsional jika tersedia)
  let logoBuffer: ArrayBuffer | null = null;
  try {
    const res = await fetch("/logo.png");
    if (res.ok) {
      logoBuffer = await res.arrayBuffer();
    }
  } catch {
    logoBuffer = null;
  }

  const KOP_BOTTOM_BORDER = {
    top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    bottom: { style: BorderStyle.THIN_THICK_SMALL_GAP, size: 12, color: "000000" },
  } as const;

  // Kop Surat resmi
  const kopTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      insideHorizontal: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      insideVertical: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      bottom: { style: BorderStyle.THIN_THICK_SMALL_GAP, size: 12, color: "000000" },
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 11, type: WidthType.PERCENTAGE },
            borders: KOP_BOTTOM_BORDER,
            children: [
              new Paragraph({
                alignment: AlignmentType.LEFT,
                children: logoBuffer
                  ? [
                      new ImageRun({
                        data: logoBuffer,
                        transformation: { width: 58, height: 68 },
                        type: "png",
                      }),
                    ]
                  : [],
              }),
            ],
          }),
          new TableCell({
            width: { size: 89, type: WidthType.PERCENTAGE },
            borders: KOP_BOTTOM_BORDER,
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { after: 20 },
                children: [
                  new TextRun({
                    text: "PEMERINTAH KABUPATEN KUTAI BARAT",
                    bold: true,
                    font,
                    size: 26, // 13pt
                  }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { after: 40 },
                children: [
                  new TextRun({
                    text: "SEKRETARIAT DAERAH",
                    bold: true,
                    font,
                    size: 34, // 17pt
                  }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { after: 20 },
                children: [
                  new TextRun({
                    text: "Jalan Kompleks Perkantoran Pemerintah Kabupaten Kutai Barat, Telepon (0542) 594754",
                    font,
                    size: 17, // 8.5pt
                  }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { after: 80 },
                children: [
                  new TextRun({
                    text: "Kode Pos 75776 Fax (0542) 404384 Website: setda.kutaibaratkab.go.id",
                    font,
                    size: 17,
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  const makeRow = (label: string, val: string) =>
    new TableRow({
      children: [
        new TableCell({
          width: { size: 32, type: WidthType.PERCENTAGE },
          borders: NO_BORDER,
          children: [
            new Paragraph({
              indent: { left: 280 },
              spacing: { after: 40 },
              children: [new TextRun({ text: label, font, size: halfPt })],
            }),
          ],
        }),
        new TableCell({
          width: { size: 3, type: WidthType.PERCENTAGE },
          borders: NO_BORDER,
          children: [
            new Paragraph({
              spacing: { after: 40 },
              children: [new TextRun({ text: ":", font, size: halfPt })],
            }),
          ],
        }),
        new TableCell({
          width: { size: 65, type: WidthType.PERCENTAGE },
          borders: NO_BORDER,
          children: [
            new Paragraph({
              spacing: { after: 40 },
              children: [new TextRun({ text: val || "-", font, size: halfPt })],
            }),
          ],
        }),
      ],
    });

  const hasilParagraphs: Paragraph[] = [];
  if (payload.hasilPembuka?.trim()) {
    hasilParagraphs.push(
      new Paragraph({
        indent: { left: 280 },
        alignment: AlignmentType.JUSTIFIED,
        spacing: { after: 80 },
        children: [new TextRun({ text: payload.hasilPembuka.trim(), font, size: halfPt })],
      })
    );
  }

  const cleanPoints = (payload.hasilPoin || []).map((p) => p.trim()).filter(Boolean);
  if (payload.hasilMode === "POINTS" && cleanPoints.length > 0) {
    cleanPoints.forEach((poin, idx) => {
      hasilParagraphs.push(
        new Paragraph({
          indent: { left: 500, hanging: 220 },
          alignment: AlignmentType.JUSTIFIED,
          spacing: { after: 60 },
          children: [
            new TextRun({ text: `${idx + 1}. ${poin}`, font, size: halfPt }),
          ],
        })
      );
    });
  } else {
    const narasiText = (payload.hasilNarasi || "").trim() || "-";
    narasiText.split("\n").forEach((line) => {
      hasilParagraphs.push(
        new Paragraph({
          indent: { left: 280 },
          alignment: AlignmentType.JUSTIFIED,
          spacing: { after: 80 },
          children: [new TextRun({ text: line, font, size: halfPt })],
        })
      );
    });
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 }, // A4 in twips
            margin: { top: 720, bottom: 720, left: 1080, right: 1080 },
          },
        },
        children: [
          kopTable,
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 240, after: 40 },
            children: [new TextRun({ text: "LAPORAN", bold: true, font, size: halfPt + 2 })],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 200 },
            children: [
              new TextRun({
                text: (payload.perihal || "-").toUpperCase(),
                font,
                size: halfPt,
              }),
            ],
          }),

          // A. Pendahuluan
          new Paragraph({
            spacing: { before: 80, after: 60 },
            children: [new TextRun({ text: "A. Pendahuluan", bold: true, font, size: halfPt })],
          }),
          new Paragraph({
            indent: { left: 280 },
            spacing: { after: 40 },
            children: [
              new TextRun({ text: "1. Umum / Latar Belakang", bold: true, font, size: halfPt }),
            ],
          }),
          new Paragraph({
            indent: { left: 500 },
            alignment: AlignmentType.JUSTIFIED,
            spacing: { after: 100 },
            children: [
              new TextRun({
                text: `Dalam rangka pelaksanaan tugas dan fungsi kedinasan, telah dilaksanakan perjalanan dinas untuk ${payload.perihal || "-"}.`,
                font,
                size: halfPt,
              }),
            ],
          }),
          new Paragraph({
            indent: { left: 280 },
            spacing: { after: 40 },
            children: [
              new TextRun({ text: "2. Landasan Hukum", bold: true, font, size: halfPt }),
            ],
          }),
          new Paragraph({
            indent: { left: 500 },
            alignment: AlignmentType.JUSTIFIED,
            spacing: { after: 100 },
            children: [new TextRun({ text: payload.dasarLaporan || "-", font, size: halfPt })],
          }),
          new Paragraph({
            indent: { left: 280 },
            spacing: { after: 40 },
            children: [
              new TextRun({ text: "3. Maksud dan Tujuan", bold: true, font, size: halfPt }),
            ],
          }),
          new Paragraph({
            indent: { left: 500 },
            alignment: AlignmentType.JUSTIFIED,
            spacing: { after: 140 },
            children: [
              new TextRun({
                text: `Maksud dan tujuan dilaksanakannya kegiatan ini adalah untuk ${payload.perihal || "-"} dengan tujuan ke ${payload.tujuan || "-"}.`,
                font,
                size: halfPt,
              }),
            ],
          }),

          // B. Kegiatan yang Dilaksanakan
          new Paragraph({
            spacing: { before: 60, after: 80 },
            children: [
              new TextRun({ text: "B. Kegiatan yang Dilaksanakan", bold: true, font, size: halfPt }),
            ],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: {
              ...NO_BORDER,
              insideHorizontal: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
              insideVertical: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
            },
            rows: [
              makeRow("1. Waktu Pelaksanaan", payload.waktu),
              makeRow("2. Tempat / Lokasi", payload.lokasi),
              makeRow("3. Kota / Daerah Tujuan", payload.tujuan),
              makeRow("4. Uraian Kegiatan", payload.perihal),
            ],
          }),

          // C. Hasil yang Dicapai
          new Paragraph({
            spacing: { before: 140, after: 80 },
            children: [
              new TextRun({ text: "C. Hasil yang Dicapai", bold: true, font, size: halfPt }),
            ],
          }),
          ...hasilParagraphs,

          // D. Penutup
          new Paragraph({
            spacing: { before: 140, after: 60 },
            children: [new TextRun({ text: "D. Penutup", bold: true, font, size: halfPt })],
          }),
          new Paragraph({
            indent: { left: 280 },
            alignment: AlignmentType.JUSTIFIED,
            spacing: { after: 280 },
            children: [
              new TextRun({
                text: "Demikian laporan perjalanan dinas ini dibuat untuk dapat dipergunakan sebagaimana mestinya.",
                font,
                size: halfPt,
              }),
            ],
          }),

          // Tanda Tangan
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: {
              ...NO_BORDER,
              insideHorizontal: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
              insideVertical: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
            },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 52, type: WidthType.PERCENTAGE },
                    borders: NO_BORDER,
                    children: [new Paragraph("")],
                  }),
                  new TableCell({
                    width: { size: 48, type: WidthType.PERCENTAGE },
                    borders: NO_BORDER,
                    children: [
                      new Paragraph({
                        spacing: { after: 640 },
                        children: [
                          new TextRun({
                            text: payload.signerJabatan || "",
                            font,
                            size: halfPt,
                          }),
                        ],
                      }),
                      new Paragraph({
                        spacing: { after: 20 },
                        children: [
                          new TextRun({
                            text: payload.signerNama || "",
                            bold: true,
                            font,
                            size: halfPt,
                          }),
                        ],
                      }),
                      new Paragraph({
                        children: [
                          new TextRun({
                            text: payload.signerNip ? `NIP. ${payload.signerNip}` : "",
                            font,
                            size: halfPt,
                          }),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const safeName = (payload.perihal || "laporan")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 50);
  a.href = url;
  a.download = `Laporan-${safeName || "spj"}.docx`;
  a.click();
  URL.revokeObjectURL(url);
}
