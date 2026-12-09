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
  TABLE_THIN_BORDERS,
  THIN_BORDER,
  WORD_FONT,
} from "./docx-helpers";

export interface SpdDocxPayload {
  noSpd: string;
  tglSpd?: Date | string | null;
  kotaTandaTangan: string;
  ppkLabel: string;
  pegawaiNama: string;
  pegawaiNip: string;
  pegawaiPangkatGol: string;
  pegawaiJabatan: string;
  tingkatBiaya: string;
  maksudDinas: string;
  alatAngkut: string;
  tempatBerangkat: string;
  tempatTujuan: string;
  lamaText: string;
  tglBerangkat?: Date | string | null;
  tglKembali?: Date | string | null;
  pengikut: Array<{ nama: string; nip?: string | null; keterangan?: string | null }>;
  instansiPembebanan: string;
  akunPembebanan: string;
  keteranganLain: string;
  signerNama: string;
  signerNip?: string;
  signerJabatan: string;
  fontSizePt?: number;
}

export async function downloadSpdDocx(p: SpdDocxPayload) {
  const halfPt = Math.round((p.fontSizePt || 10) * 2);
  const logoBuffer = await fetchLogoBuffer();

  const spdRow = (no: string, labelLines: string[], valueLines: string[]) =>
    new TableRow({
      children: [
        new TableCell({
          width: { size: 6, type: WidthType.PERCENTAGE },
          borders: THIN_BORDER,
          margins: { top: 60, bottom: 60, left: 80, right: 60 },
          children: [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [new TextRun({ text: no, font: WORD_FONT, size: halfPt })],
            }),
          ],
        }),
        new TableCell({
          width: { size: 42, type: WidthType.PERCENTAGE },
          borders: THIN_BORDER,
          margins: { top: 60, bottom: 60, left: 100, right: 80 },
          children: labelLines.map(
            (l) =>
              new Paragraph({
                spacing: { after: 30 },
                children: [new TextRun({ text: l, font: WORD_FONT, size: halfPt })],
              })
          ),
        }),
        new TableCell({
          width: { size: 52, type: WidthType.PERCENTAGE },
          borders: THIN_BORDER,
          margins: { top: 60, bottom: 60, left: 100, right: 80 },
          children: valueLines.map(
            (v, idx) =>
              new Paragraph({
                spacing: { after: 30 },
                children: [
                  new TextRun({
                    text: v || "-",
                    bold: no === "2" && idx === 0,
                    font: WORD_FONT,
                    size: halfPt,
                  }),
                ],
              })
          ),
        }),
      ],
    });

  const pengikutLines =
    p.pengikut.length > 0
      ? p.pengikut.map(
          (pg, i) => `${i + 1}. ${pg.nama}${pg.nip ? ` (NIP. ${pg.nip})` : ""}`
        )
      : ["-"];

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 },
            margin: { top: 640, bottom: 640, left: 840, right: 840 },
          },
        },
        children: [
          buildKopSuratTable(logoBuffer),

          // Lembar Ke / Kode No / Nomor (kanan atas)
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: TABLE_NO_BORDERS,
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 55, type: WidthType.PERCENTAGE },
                    borders: NO_BORDER,
                    children: [new Paragraph("")],
                  }),
                  new TableCell({
                    width: { size: 45, type: WidthType.PERCENTAGE },
                    borders: NO_BORDER,
                    children: [
                      new Paragraph({
                        spacing: { before: 100, after: 20 },
                        children: [
                          new TextRun({ text: "Lembar ke    : 1", font: WORD_FONT, size: halfPt }),
                        ],
                      }),
                      new Paragraph({
                        spacing: { after: 20 },
                        children: [
                          new TextRun({ text: "Kode No      : -", font: WORD_FONT, size: halfPt }),
                        ],
                      }),
                      new Paragraph({
                        spacing: { after: 80 },
                        children: [
                          new TextRun({
                            text: `Nomor        : ${p.noSpd}`,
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

          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 60, after: 140 },
            children: [
              new TextRun({
                text: "SURAT PERJALANAN DINAS (SPD)",
                bold: true,
                underline: {},
                font: WORD_FONT,
                size: halfPt + 2,
              }),
            ],
          }),

          // Tabel SPD 10 Baris Presisi
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: TABLE_THIN_BORDERS,
            rows: [
              spdRow("1", ["Pejabat Pembuat Komitmen / Pejabat yang Memberi Perintah"], [p.ppkLabel]),
              spdRow("2", ["Nama / NIP Pegawai yang Melaksanakan Perjalanan Dinas"], [
                p.pegawaiNama,
                p.pegawaiNip ? `NIP. ${p.pegawaiNip}` : "-",
              ]),
              spdRow(
                "3",
                ["a. Pangkat dan Golongan", "b. Jabatan / Instansi", "c. Tingkat Biaya Perjalanan Dinas"],
                [`a. ${p.pegawaiPangkatGol || "-"}`, `b. ${p.pegawaiJabatan || "-"}`, `c. ${p.tingkatBiaya || "-"}`]
              ),
              spdRow("4", ["Maksud Perjalanan Dinas"], [p.maksudDinas]),
              spdRow("5", ["Alat Angkut yang Dipergunakan"], [p.alatAngkut]),
              spdRow(
                "6",
                ["a. Tempat Berangkat", "b. Tempat Tujuan"],
                [`a. ${p.tempatBerangkat}`, `b. ${p.tempatTujuan}`]
              ),
              spdRow(
                "7",
                [
                  "a. Lamanya Perjalanan Dinas",
                  "b. Tanggal Berangkat",
                  "c. Tanggal Harus Kembali",
                ],
                [
                  `a. ${p.lamaText}`,
                  `b. ${fmtDateId(p.tglBerangkat)}`,
                  `c. ${fmtDateId(p.tglKembali)}`,
                ]
              ),
              spdRow("8", ["Pengikut : Nama / NIP"], pengikutLines),
              spdRow(
                "9",
                ["Pembebanan Anggaran", "a. Instansi", "b. Akun"],
                ["", `a. ${p.instansiPembebanan}`, `b. ${p.akunPembebanan || "-"}`]
              ),
              spdRow("10", ["Keterangan Lain-lain"], [p.keteranganLain || "-"]),
            ],
          }),

          // Tanda Tangan
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: TABLE_NO_BORDERS,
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
                        spacing: { before: 200, after: 20 },
                        children: [
                          new TextRun({
                            text: `Dikeluarkan di : ${p.kotaTandaTangan}`,
                            font: WORD_FONT,
                            size: halfPt,
                          }),
                        ],
                      }),
                      new Paragraph({
                        spacing: { after: 100 },
                        children: [
                          new TextRun({
                            text: `Pada tanggal   : ${fmtDateId(p.tglSpd)}`,
                            font: WORD_FONT,
                            size: halfPt,
                          }),
                        ],
                      }),
                      new Paragraph({
                        spacing: { after: 600 },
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

  const safeName = (p.pegawaiNama || "spd")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  await saveDocxBlob(doc, `SPD-${safeName || "spj"}.docx`);
}
