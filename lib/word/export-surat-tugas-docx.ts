import {
  AlignmentType,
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

export interface SuratTugasDocxPayload {
  nomor: string;
  tanggalSurat?: Date | string | null;
  kotaTandaTangan: string;
  untuk: string;
  tujuan: string;
  lamaText: string;
  tglBerangkat?: Date | string | null;
  tglKembali?: Date | string | null;
  alatAngkut: string;
  bebanAnggaran: string;
  roster: Array<{
    nama: string;
    nip?: string | null;
    pangkat?: string | null;
    golongan?: string | null;
    jabatan?: string | null;
  }>;
  signerNama: string;
  signerNip?: string;
  signerJabatan: string;
  signerPangkatGolongan?: string;
  fontSizePt?: number;
}

export async function downloadSuratTugasDocx(p: SuratTugasDocxPayload) {
  const halfPt = Math.round((p.fontSizePt || 11) * 2);
  const logoBuffer = await fetchLogoBuffer();

  const rosterRows: TableRow[] = [];
  p.roster.forEach((r, idx) => {
    const pangkatGol = [r.pangkat, r.golongan ? `(${r.golongan})` : ""].filter(Boolean).join(" ");
    const fields = [
      ["Nama", r.nama || "-"],
      ["Pangkat / Gol", pangkatGol || "-"],
      ["NIP", r.nip || "-"],
      ["Jabatan", r.jabatan || "-"],
    ];
    fields.forEach(([lbl, val], fIdx) => {
      rosterRows.push(
        new TableRow({
          children: [
            new TableCell({
              width: { size: 16, type: WidthType.PERCENTAGE },
              borders: NO_BORDER,
              children: [
                new Paragraph({
                  spacing: { after: 20 },
                  children: [
                    new TextRun({
                      text: idx === 0 && fIdx === 0 ? "Kepada" : "",
                      font: WORD_FONT,
                      size: halfPt,
                    }),
                  ],
                }),
              ],
            }),
            new TableCell({
              width: { size: 3, type: WidthType.PERCENTAGE },
              borders: NO_BORDER,
              children: [
                new Paragraph({
                  spacing: { after: 20 },
                  children: [
                    new TextRun({
                      text: idx === 0 && fIdx === 0 ? ":" : "",
                      font: WORD_FONT,
                      size: halfPt,
                    }),
                  ],
                }),
              ],
            }),
            new TableCell({
              width: { size: 6, type: WidthType.PERCENTAGE },
              borders: NO_BORDER,
              children: [
                new Paragraph({
                  spacing: { after: 20 },
                  children: [
                    new TextRun({
                      text: fIdx === 0 ? `${idx + 1}.` : "",
                      font: WORD_FONT,
                      size: halfPt,
                    }),
                  ],
                }),
              ],
            }),
            new TableCell({
              width: { size: 22, type: WidthType.PERCENTAGE },
              borders: NO_BORDER,
              children: [
                new Paragraph({
                  spacing: { after: 20 },
                  children: [new TextRun({ text: lbl, font: WORD_FONT, size: halfPt })],
                }),
              ],
            }),
            new TableCell({
              width: { size: 3, type: WidthType.PERCENTAGE },
              borders: NO_BORDER,
              children: [
                new Paragraph({
                  spacing: { after: 20 },
                  children: [new TextRun({ text: ":", font: WORD_FONT, size: halfPt })],
                }),
              ],
            }),
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              borders: NO_BORDER,
              children: [
                new Paragraph({
                  spacing: { after: fIdx === fields.length - 1 ? 80 : 20 },
                  children: [
                    new TextRun({
                      text: val,
                      bold: fIdx === 0,
                      font: WORD_FONT,
                      size: halfPt,
                    }),
                  ],
                }),
              ],
            }),
          ],
        })
      );
    });
  });

  const infoRow = (label: string, val: string) =>
    new TableRow({
      children: [
        new TableCell({
          width: { size: 16, type: WidthType.PERCENTAGE },
          borders: NO_BORDER,
          children: [
            new Paragraph({
              spacing: { after: 60 },
              children: [new TextRun({ text: label, font: WORD_FONT, size: halfPt })],
            }),
          ],
        }),
        new TableCell({
          width: { size: 3, type: WidthType.PERCENTAGE },
          borders: NO_BORDER,
          children: [
            new Paragraph({
              spacing: { after: 60 },
              children: [new TextRun({ text: ":", font: WORD_FONT, size: halfPt })],
            }),
          ],
        }),
        new TableCell({
          width: { size: 81, type: WidthType.PERCENTAGE },
          borders: NO_BORDER,
          children: [
            new Paragraph({
              alignment: AlignmentType.JUSTIFIED,
              spacing: { after: 60 },
              children: [new TextRun({ text: val || "-", font: WORD_FONT, size: halfPt })],
            }),
          ],
        }),
      ],
    });

  const tanggalPelaksanaan =
    p.tglBerangkat && p.tglKembali
      ? `${fmtDateId(p.tglBerangkat)} s.d. ${fmtDateId(p.tglKembali)}`
      : fmtDateId(p.tglBerangkat);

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
            spacing: { before: 200, after: 40 },
            children: [
              new TextRun({
                text: "SURAT TUGAS",
                bold: true,
                underline: {},
                font: WORD_FONT,
                size: halfPt + 2,
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 180 },
            children: [
              new TextRun({ text: `Nomor : ${p.nomor}`, font: WORD_FONT, size: halfPt }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 140 },
            children: [
              new TextRun({ text: "MEMERINTAHKAN :", bold: true, font: WORD_FONT, size: halfPt }),
            ],
          }),

          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: TABLE_NO_BORDERS,
            rows: rosterRows,
          }),

          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: TABLE_NO_BORDERS,
            rows: [
              infoRow("Untuk", p.untuk),
              infoRow("Tujuan", p.tujuan),
              infoRow("Lamanya", `${p.lamaText} (${tanggalPelaksanaan})`),
              infoRow("Alat Angkut", p.alatAngkut),
              infoRow("Beban Anggaran", p.bebanAnggaran),
            ],
          }),

          new Paragraph({
            spacing: { before: 140, after: 200 },
            alignment: AlignmentType.JUSTIFIED,
            children: [
              new TextRun({
                text: "Demikian Surat Tugas ini diberikan untuk dilaksanakan dengan penuh tanggung jawab dan melaporkan hasilnya.",
                font: WORD_FONT,
                size: halfPt,
              }),
            ],
          }),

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
                        spacing: { after: 20 },
                        children: [
                          new TextRun({
                            text: `Ditetapkan di ${p.kotaTandaTangan}`,
                            font: WORD_FONT,
                            size: halfPt,
                          }),
                        ],
                      }),
                      new Paragraph({
                        spacing: { after: 100 },
                        children: [
                          new TextRun({
                            text: `Pada tanggal ${fmtDateId(p.tanggalSurat)}`,
                            font: WORD_FONT,
                            size: halfPt,
                          }),
                        ],
                      }),
                      new Paragraph({
                        spacing: { after: 640 },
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
                      ...(p.signerPangkatGolongan
                        ? [
                            new Paragraph({
                              spacing: { after: 20 },
                              children: [
                                new TextRun({
                                  text: p.signerPangkatGolongan,
                                  font: WORD_FONT,
                                  size: halfPt,
                                }),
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

  const safeName = (p.untuk || "surat-tugas")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 45);
  await saveDocxBlob(doc, `Surat-Tugas-${safeName || "spj"}.docx`);
}
