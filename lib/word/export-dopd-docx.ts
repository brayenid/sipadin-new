import {
  AlignmentType,
  Document,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import {
  buildKopSuratTable,
  fetchLogoBuffer,
  fmtDateId,
  fmtRupiahDocx,
  NO_BORDER,
  saveDocxBlob,
  TABLE_NO_BORDERS,
  TABLE_THIN_BORDERS,
  THIN_BORDER,
  WORD_FONT,
} from "./docx-helpers";

export interface DopdDocxPayload {
  judul: string;
  pejabatLabel: string;
  tingkatLabel: string;
  kotaTandaTangan: string;
  tanggal?: Date | string | null;
  roster: Array<{
    id: string;
    nama: string;
    nip?: string | null;
    jabatan?: string | null;
    pangkat?: string | null;
    golongan?: string | null;
  }>;
  items: Array<{
    rosterItemId: string | null;
    kategori: string;
    uraian: string;
    hargaSatuan: number;
    total: number;
    factors: Array<{ label: string; qty: number }>;
  }>;
  kpaNama: string;
  kpaNip?: string;
  kpaJabatan: string;
  bppNama: string;
  bppNip?: string;
  bppJabatan: string;
  fontSizePt?: number;
}

export async function downloadDopdDocx(p: DopdDocxPayload) {
  const halfPt = Math.round((p.fontSizePt || 9.5) * 2);
  const logoBuffer = await fetchLogoBuffer();

  const headerCell = (text: string, widthPct: number) =>
    new TableCell({
      width: { size: widthPct, type: WidthType.PERCENTAGE },
      borders: THIN_BORDER,
      shading: { type: ShadingType.CLEAR, color: "auto", fill: "F1F5F9" },
      margins: { top: 80, bottom: 80, left: 80, right: 80 },
      children: [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [new TextRun({ text, bold: true, font: WORD_FONT, size: halfPt })],
        }),
      ],
    });

  const dataRows: TableRow[] = [];
  let grandTotal = 0;

  p.roster.forEach((r, idx) => {
    const personItems = p.items.filter((it) => it.rosterItemId === r.id);
    const personTotal = personItems.reduce((acc, it) => acc + (it.total || 0), 0);
    grandTotal += personTotal;

    const pangkatGol = [r.pangkat, r.golongan ? `(${r.golongan})` : ""].filter(Boolean).join(" ");
    const rincianParagraphs: Paragraph[] =
      personItems.length > 0
        ? personItems.map((it) => {
            const factorStr = it.factors.map((f) => `${f.qty} ${f.label}`).join(" x ");
            return new Paragraph({
              spacing: { after: 30 },
              children: [
                new TextRun({
                  text: `• ${it.uraian} (${factorStr ? `${factorStr} x ` : ""}${fmtRupiahDocx(it.hargaSatuan)})`,
                  font: WORD_FONT,
                  size: halfPt,
                }),
              ],
            });
          })
        : [
            new Paragraph({
              children: [new TextRun({ text: "-", font: WORD_FONT, size: halfPt })],
            }),
          ];

    const jumlahParagraphs: Paragraph[] =
      personItems.length > 0
        ? personItems.map(
            (it) =>
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                spacing: { after: 30 },
                children: [
                  new TextRun({
                    text: fmtRupiahDocx(it.total),
                    font: WORD_FONT,
                    size: halfPt,
                  }),
                ],
              })
          )
        : [
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              children: [new TextRun({ text: fmtRupiahDocx(0), font: WORD_FONT, size: halfPt })],
            }),
          ];

    dataRows.push(
      new TableRow({
        children: [
          new TableCell({
            width: { size: 5, type: WidthType.PERCENTAGE },
            borders: THIN_BORDER,
            margins: { top: 60, bottom: 60, left: 60, right: 60 },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [new TextRun({ text: String(idx + 1), font: WORD_FONT, size: halfPt })],
              }),
            ],
          }),
          new TableCell({
            width: { size: 28, type: WidthType.PERCENTAGE },
            borders: THIN_BORDER,
            margins: { top: 60, bottom: 60, left: 80, right: 80 },
            children: [
              new Paragraph({
                spacing: { after: 20 },
                children: [new TextRun({ text: r.nama, bold: true, font: WORD_FONT, size: halfPt })],
              }),
              ...(r.nip
                ? [
                    new Paragraph({
                      spacing: { after: 20 },
                      children: [new TextRun({ text: `NIP. ${r.nip}`, font: WORD_FONT, size: halfPt - 1 })],
                    }),
                  ]
                : []),
              ...(pangkatGol
                ? [
                    new Paragraph({
                      spacing: { after: 20 },
                      children: [new TextRun({ text: pangkatGol, font: WORD_FONT, size: halfPt - 1 })],
                    }),
                  ]
                : []),
              ...(r.jabatan
                ? [
                    new Paragraph({
                      children: [new TextRun({ text: r.jabatan, font: WORD_FONT, size: halfPt - 1 })],
                    }),
                  ]
                : []),
            ],
          }),
          new TableCell({
            width: { size: 39, type: WidthType.PERCENTAGE },
            borders: THIN_BORDER,
            margins: { top: 60, bottom: 60, left: 80, right: 80 },
            children: rincianParagraphs,
          }),
          new TableCell({
            width: { size: 16, type: WidthType.PERCENTAGE },
            borders: THIN_BORDER,
            margins: { top: 60, bottom: 60, left: 80, right: 80 },
            children: [
              ...jumlahParagraphs,
              ...(personItems.length > 1
                ? [
                    new Paragraph({
                      alignment: AlignmentType.RIGHT,
                      spacing: { before: 40 },
                      children: [
                        new TextRun({
                          text: `Sub: ${fmtRupiahDocx(personTotal)}`,
                          bold: true,
                          font: WORD_FONT,
                          size: halfPt,
                        }),
                      ],
                    }),
                  ]
                : []),
            ],
          }),
          new TableCell({
            width: { size: 12, type: WidthType.PERCENTAGE },
            borders: THIN_BORDER,
            margins: { top: 60, bottom: 60, left: 60, right: 60 },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [new TextRun({ text: "", font: WORD_FONT, size: halfPt })],
              }),
            ],
          }),
        ],
      })
    );
  });

  // Baris JUMLAH TOTAL
  dataRows.push(
    new TableRow({
      children: [
        new TableCell({
          columnSpan: 3,
          borders: THIN_BORDER,
          shading: { type: ShadingType.CLEAR, color: "auto", fill: "F8FAFC" },
          margins: { top: 80, bottom: 80, left: 80, right: 80 },
          children: [
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              children: [new TextRun({ text: "JUMLAH TOTAL", bold: true, font: WORD_FONT, size: halfPt })],
            }),
          ],
        }),
        new TableCell({
          borders: THIN_BORDER,
          shading: { type: ShadingType.CLEAR, color: "auto", fill: "F8FAFC" },
          margins: { top: 80, bottom: 80, left: 80, right: 80 },
          children: [
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              children: [
                new TextRun({
                  text: fmtRupiahDocx(grandTotal),
                  bold: true,
                  font: WORD_FONT,
                  size: halfPt,
                }),
              ],
            }),
          ],
        }),
        new TableCell({
          borders: THIN_BORDER,
          shading: { type: ShadingType.CLEAR, color: "auto", fill: "F8FAFC" },
          children: [new Paragraph("")],
        }),
      ],
    })
  );

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 },
            margin: { top: 640, bottom: 640, left: 720, right: 720 },
          },
        },
        children: [
          buildKopSuratTable(logoBuffer),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 180, after: 40 },
            children: [
              new TextRun({ text: p.judul, bold: true, font: WORD_FONT, size: halfPt + 3 }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 160 },
            children: [
              new TextRun({
                text: `${p.tingkatLabel} • Pejabat yang Memberi Perintah: ${p.pejabatLabel}`,
                font: WORD_FONT,
                size: halfPt,
              }),
            ],
          }),

          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: TABLE_THIN_BORDERS,
            rows: [
              new TableRow({
                tableHeader: true,
                children: [
                  headerCell("No", 5),
                  headerCell("Nama / NIP / Pangkat / Jabatan", 28),
                  headerCell("Rincian Biaya Perjalanan Dinas", 39),
                  headerCell("Jumlah (Rp)", 16),
                  headerCell("Tanda Tangan", 12),
                ],
              }),
              ...dataRows,
            ],
          }),

          // Dual Signer Block (KPA kiri, BPP kanan)
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: TABLE_NO_BORDERS,
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    borders: NO_BORDER,
                    children: [
                      new Paragraph({
                        spacing: { before: 240, after: 20 },
                        children: [new TextRun({ text: "Mengetahui / Menyetujui,", font: WORD_FONT, size: halfPt })],
                      }),
                      new Paragraph({
                        spacing: { after: 600 },
                        children: [new TextRun({ text: p.kpaJabatan, font: WORD_FONT, size: halfPt })],
                      }),
                      new Paragraph({
                        spacing: { after: 20 },
                        children: [new TextRun({ text: p.kpaNama, bold: true, font: WORD_FONT, size: halfPt })],
                      }),
                      new Paragraph({
                        children: [
                          new TextRun({
                            text: p.kpaNip ? `NIP. ${p.kpaNip}` : "",
                            font: WORD_FONT,
                            size: halfPt,
                          }),
                        ],
                      }),
                    ],
                  }),
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    borders: NO_BORDER,
                    children: [
                      new Paragraph({
                        spacing: { before: 240, after: 20 },
                        children: [
                          new TextRun({
                            text: `${p.kotaTandaTangan}, ${fmtDateId(p.tanggal)}`,
                            font: WORD_FONT,
                            size: halfPt,
                          }),
                        ],
                      }),
                      new Paragraph({
                        spacing: { after: 600 },
                        children: [new TextRun({ text: p.bppJabatan, font: WORD_FONT, size: halfPt })],
                      }),
                      new Paragraph({
                        spacing: { after: 20 },
                        children: [new TextRun({ text: p.bppNama, bold: true, font: WORD_FONT, size: halfPt })],
                      }),
                      new Paragraph({
                        children: [
                          new TextRun({
                            text: p.bppNip ? `NIP. ${p.bppNip}` : "",
                            font: WORD_FONT,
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

  await saveDocxBlob(doc, `DOPD-${p.judul.toLowerCase().includes("pengajuan") ? "Pengajuan" : "Riil"}.docx`);
}
