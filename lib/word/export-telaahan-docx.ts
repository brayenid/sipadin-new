import {
  AlignmentType,
  BorderStyle,
  Document,
  Paragraph,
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
  NO_BORDER,
  saveDocxBlob,
  TABLE_NO_BORDERS,
  WORD_FONT,
} from "./docx-helpers";

export interface TelaahanDocxPayload {
  nomor: string;
  tanggal?: Date | string | null;
  kepada: string;
  dari: string;
  sifat: string;
  lampiran: string;
  perihal: string;
  dasar: string;
  praAnggapan: string;
  fakta: string;
  analisis: string;
  kesimpulan: string;
  saran: string;
  signerNama: string;
  signerPangkat?: string;
  signerNip?: string;
  signerJabatan: string;
  fontSizePt?: number;
}

export async function downloadTelaahanDocx(p: TelaahanDocxPayload) {
  const halfPt = Math.round((p.fontSizePt || 11) * 2);
  const logoBuffer = await fetchLogoBuffer();

  const metaRow = (label: string, val: string, isLast = false) => {
    const border = isLast
      ? {
          ...NO_BORDER,
          bottom: { style: BorderStyle.SINGLE, size: 6, color: "000000" },
        }
      : NO_BORDER;
    return new TableRow({
      children: [
        new TableCell({
          width: { size: 18, type: WidthType.PERCENTAGE },
          borders: border,
          children: [
            new Paragraph({
              spacing: { after: isLast ? 100 : 40 },
              children: [new TextRun({ text: label, font: WORD_FONT, size: halfPt })],
            }),
          ],
        }),
        new TableCell({
          width: { size: 3, type: WidthType.PERCENTAGE },
          borders: border,
          children: [
            new Paragraph({
              spacing: { after: isLast ? 100 : 40 },
              children: [new TextRun({ text: ":", font: WORD_FONT, size: halfPt })],
            }),
          ],
        }),
        new TableCell({
          width: { size: 79, type: WidthType.PERCENTAGE },
          borders: border,
          children: [
            new Paragraph({
              spacing: { after: isLast ? 100 : 40 },
              children: [
                new TextRun({
                  text: val || "-",
                  bold: label === "Hal",
                  font: WORD_FONT,
                  size: halfPt,
                }),
              ],
            }),
          ],
        }),
      ],
    });
  };

  const sectionBlock = (roman: string, title: string, body: string) => {
    const lines = (body || "-").split("\n");
    return [
      new Paragraph({
        spacing: { before: 120, after: 40 },
        children: [
          new TextRun({ text: `${roman}. ${title}`, bold: true, font: WORD_FONT, size: halfPt }),
        ],
      }),
      ...lines.map(
        (line) =>
          new Paragraph({
            indent: { left: 360 },
            alignment: AlignmentType.JUSTIFIED,
            spacing: { after: 60 },
            children: [new TextRun({ text: line, font: WORD_FONT, size: halfPt })],
          })
      ),
    ];
  };

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 },
            margin: { top: 720, bottom: 720, left: 1080, right: 1080 },
          },
        },
        children: [
          buildKopSuratTable(logoBuffer),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 200, after: 160 },
            children: [
              new TextRun({ text: "TELAAHAN STAF", bold: true, font: WORD_FONT, size: halfPt + 2 }),
            ],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: TABLE_NO_BORDERS,
            rows: [
              metaRow("Kepada Yth", p.kepada),
              metaRow("Dari", p.dari),
              metaRow("Tanggal", fmtDateId(p.tanggal)),
              metaRow("Nomor", p.nomor),
              metaRow("Sifat", p.sifat),
              metaRow("Lampiran", p.lampiran),
              metaRow("Hal", p.perihal, true),
            ],
          }),
          ...sectionBlock("I", "Dasar / Persoalan", p.dasar),
          ...sectionBlock("II", "Praanggapan", p.praAnggapan),
          ...sectionBlock("III", "Fakta-Fakta yang Mempengaruhi", p.fakta),
          ...sectionBlock("IV", "Analisis", p.analisis),
          ...sectionBlock("V", "Kesimpulan", p.kesimpulan),
          ...sectionBlock("VI", "Saran / Tindakan", p.saran),

          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: TABLE_NO_BORDERS,
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    borders: NO_BORDER,
                    children: [new Paragraph("")],
                  }),
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    borders: NO_BORDER,
                    children: [
                      new Paragraph({
                        spacing: { before: 240, after: 640 },
                        children: [
                          new TextRun({ text: p.signerJabatan, font: WORD_FONT, size: halfPt }),
                        ],
                      }),
                      new Paragraph({
                        spacing: { after: 20 },
                        children: [
                          new TextRun({
                            text: p.signerNama,
                            bold: true,
                            font: WORD_FONT,
                            size: halfPt,
                          }),
                        ],
                      }),
                      ...(p.signerPangkat
                        ? [
                            new Paragraph({
                              spacing: { after: 20 },
                              children: [
                                new TextRun({ text: p.signerPangkat, font: WORD_FONT, size: halfPt }),
                              ],
                            }),
                          ]
                        : []),
                      new Paragraph({
                        children: [
                          new TextRun({
                            text: p.signerNip ? `NIP. ${p.signerNip}` : "",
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

  const safeName = (p.perihal || "telaahan")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 45);
  await saveDocxBlob(doc, `Telaahan-Staf-${safeName || "spj"}.docx`);
}
