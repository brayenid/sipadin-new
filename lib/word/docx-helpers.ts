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

export const WORD_FONT = "Arial";

export const NO_BORDER = {
  top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
} as const;

export const THIN_BORDER = {
  top: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
  left: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
  right: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
} as const;

export const TABLE_NO_BORDERS = {
  ...NO_BORDER,
  insideHorizontal: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  insideVertical: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
} as const;

export const TABLE_THIN_BORDERS = {
  ...THIN_BORDER,
  insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
  insideVertical: { style: BorderStyle.SINGLE, size: 4, color: "000000" },
} as const;

export async function fetchLogoBuffer(): Promise<ArrayBuffer | null> {
  try {
    const res = await fetch("/logo.png");
    if (res.ok) return await res.arrayBuffer();
  } catch {
    // ignore
  }
  return null;
}

export function buildKopSuratTable(logoBuffer: ArrayBuffer | null): Table {
  const KOP_BOTTOM_BORDER = {
    top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    bottom: { style: BorderStyle.THIN_THICK_SMALL_GAP, size: 12, color: "000000" },
  } as const;

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      ...TABLE_NO_BORDERS,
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
                    font: WORD_FONT,
                    size: 26,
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
                    font: WORD_FONT,
                    size: 34,
                  }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { after: 20 },
                children: [
                  new TextRun({
                    text: "Jalan Kompleks Perkantoran Pemerintah Kabupaten Kutai Barat, Telepon (0542) 594754",
                    font: WORD_FONT,
                    size: 17,
                  }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { after: 80 },
                children: [
                  new TextRun({
                    text: "Kode Pos 75776 Fax (0542) 404384 Website: setda.kutaibaratkab.go.id",
                    font: WORD_FONT,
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
}

export function fmtDateId(d?: string | Date | null): string {
  if (!d) return "-";
  try {
    return new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    }).format(new Date(d));
  } catch {
    return String(d);
  }
}

export function fmtRupiahDocx(val: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(val || 0);
}

export async function saveDocxBlob(doc: Document, filename: string) {
  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".docx") ? filename : `${filename}.docx`;
  a.click();
  URL.revokeObjectURL(url);
}
