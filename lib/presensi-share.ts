export interface PresensiShareParams {
  namaKegiatan: string;
  publicUrl: string;
  tanggalFormatted?: string | null;
  waktu?: string | null;
  tempat?: string | null;
  jamBuka?: string | null;
  jamTutup?: string | null;
  salam?: string;
}

export function getSalamFromWaktu(waktu?: string | null): string {
  const hourMatch = (waktu || "").match(/(\d{1,2})/);
  const hour = hourMatch ? parseInt(hourMatch[1], 10) : 9;
  if (hour >= 4 && hour < 11) return "Selamat pagi";
  if (hour >= 11 && hour < 15) return "Selamat siang";
  if (hour >= 15 && hour < 18) return "Selamat sore";
  return "Selamat malam";
}

export function formatPresensiShareMessage({
  namaKegiatan,
  publicUrl,
  tanggalFormatted,
  waktu,
  tempat,
  jamBuka,
  jamTutup,
  salam,
}: PresensiShareParams): string {
  const greeting = salam || getSalamFromWaktu(waktu);

  let text = `${greeting} Bapak/Ibu 🙏\n\nDengan hormat, kami sampaikan link Website Presensi Kehadiran untuk kegiatan:\n📌 *${namaKegiatan}*`;

  if (tanggalFormatted) {
    text += `\n📅 Hari, Tanggal: ${tanggalFormatted}`;
  }
  if (waktu) {
    text += `\n⏰ Waktu Pelaksanaan: ${waktu}`;
  }
  if (tempat) {
    text += `\n📍 Tempat: ${tempat}`;
  }
  if (jamBuka && jamTutup) {
    text += `\n⏳ Rentang Presensi: ${jamBuka} s/d ${jamTutup} WITA`;
  }

  text += `\n\nBagi Bapak/Ibu yang menerima undangan resmi, dapat mengikuti kegiatan dan mengisi presensi kehadiran melalui tautan berikut:\n\n${publicUrl}\n\nAtas perhatian dan partisipasinya kami ucapkan terima kasih 🙏`;

  return text;
}
