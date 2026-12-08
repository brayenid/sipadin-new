"use server";

import { auth } from "@/lib/auth";

export type ExtractedAgendaItem = {
  namaKegiatan: string;
  tanggal: string; // YYYY-MM-DD
  waktu: string; // HH:mm
  tempat: string;
  kategori: string;
  pejabatHadir: string;
  selected: boolean;
};

function isPimpinanUtama(pejabat: string): boolean {
  const norm = pejabat.toUpperCase().trim();
  if (!norm) return false;
  return (
    /\bBUPATI\b/.test(norm) ||
    /\bWAKIL\s+BUPATI\b/.test(norm) ||
    /\bWABUP\b/.test(norm) ||
    /\bSEKDA\b/.test(norm) ||
    /\bSEKRETARIS\s+DAERAH\b/.test(norm)
  );
}

function normalizeTime(raw: string): string {
  if (!raw) return "09:00";
  const match = raw.match(/(\d{1,2})[:.](\d{2})/);
  if (match) {
    return `${match[1].padStart(2, "0")}:${match[2]}`;
  }
  return raw.trim() || "09:00";
}

function normalizeKategori(raw: string, namaKegiatan: string): string {
  const allowed = ["Rapat", "Apel", "Upacara", "Bimtek", "Sosialisasi", "Lainnya"];
  if (allowed.includes(raw)) return raw;
  const text = `${raw} ${namaKegiatan}`.toLowerCase();
  if (text.includes("apel")) return "Apel";
  if (text.includes("upacara")) return "Upacara";
  if (text.includes("bimtek") || text.includes("bimbingan teknis") || text.includes("pendampingan")) return "Bimtek";
  if (text.includes("sosialisasi") || text.includes("simposium") || text.includes("pengarahan")) return "Sosialisasi";
  if (text.includes("rapat") || text.includes("pembahasan") || text.includes("evaluasi")) return "Rapat";
  return "Lainnya";
}

function parseJsonSafe(rawText: string) {
  let clean = rawText.trim();
  if (clean.includes("```")) {
    const m = clean.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
    if (m?.[1]) clean = m[1].trim();
  }
  try {
    return JSON.parse(clean);
  } catch {
    const start = clean.indexOf("{");
    const end = clean.lastIndexOf("}");
    if (start !== -1 && end > start) {
      return JSON.parse(clean.slice(start, end + 1));
    }
    throw new Error("Format JSON dari AI tidak valid.");
  }
}

const buildPrompt = (defaultYear: number) => `
Anda adalah asisten ekstraksi data tabel jadwal kegiatan / Lembar Disposisi Pemerintah Daerah.
Ekstrak SEMUA baris kegiatan yang ada pada gambar tabel ini secara akurat.

ATURAN PENTING:
1. Perhatikan sel tanggal yang di-merge (digabung) untuk beberapa baris: pastikan SETIAP baris di bawah tanggal tersebut mendapatkan tanggal yang sama dalam format YYYY-MM-DD.
2. Jika tahun tidak tertulis di header tanggal, gunakan tahun yang muncul di nama kegiatan (misalnya 2026) atau gunakan tahun default ${defaultYear}.
3. Format jam menjadi HH:mm (contoh: "08.30" -> "08:30", "18.00" -> "18:00").
4. Ekstrak kolom "PEJABAT YANG HADIR" (atau kolom pejabat/disposisi) apa adanya (misalnya: "BUPATI", "WAKIL BUPATI", "SEKDA", "PLT. ASISTEN II", "KABAG TAPEM", dll).
5. Jangan lewatkan satu pun baris kegiatan yang terlihat di gambar.
6. Kategori pilih salah satu: "Rapat", "Apel", "Upacara", "Bimtek", "Sosialisasi", "Lainnya".

Kembalikan HANYA JSON valid dengan struktur:
{
  "items": [
    {
      "namaKegiatan": "string",
      "tanggal": "YYYY-MM-DD",
      "waktu": "HH:mm",
      "tempat": "string",
      "kategori": "Rapat|Apel|Upacara|Bimtek|Sosialisasi|Lainnya",
      "pejabatHadir": "string"
    }
  ]
}
`.trim();

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Retry otomatis saat kena rate limit (429) / server sibuk (503) dengan backoff
async function fetchWithRetry(url: string, init: RequestInit, maxRetries = 2) {
  let attempt = 0;
  while (true) {
    const res = await fetch(url, init);
    if ((res.status === 429 || res.status === 503) && attempt < maxRetries) {
      const retryAfter = Number(res.headers.get("retry-after"));
      const waitMs =
        Number.isFinite(retryAfter) && retryAfter > 0
          ? Math.min(retryAfter * 1000, 8000)
          : 1500 * 2 ** attempt;
      attempt++;
      await sleep(waitMs);
      continue;
    }
    return res;
  }
}

async function callGeminiVision(base64Data: string, mimeType: string, prompt: string) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) throw new Error("GEMINI_API_KEY tidak tersedia");

  const models = ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.0-flash"];
  let lastErr: unknown = null;

  for (const model of models) {
    try {
      const res = await fetchWithRetry(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { text: prompt },
                  {
                    inlineData: {
                      mimeType,
                      data: base64Data,
                    },
                  },
                ],
              },
            ],
            generationConfig: {
              responseMimeType: "application/json",
              temperature: 0.1,
            },
          }),
        }
      );

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Gemini (${model}) error ${res.status}: ${errText}`);
      }

      const json = await res.json();
      const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) throw new Error(`Respons kosong dari Gemini (${model})`);
      return parseJsonSafe(text);
    } catch (err) {
      lastErr = err;
    }
  }

  throw lastErr || new Error("Gagal menghubungi Gemini Vision");
}

async function callGroqVision(base64Data: string, mimeType: string, prompt: string) {
  const rawKey = process.env.GROQ_API_KEY?.trim() || "";
  const keys = rawKey.split(",").map((k) => k.trim()).filter(Boolean);
  if (keys.length === 0) throw new Error("GROQ_API_KEY tidak tersedia");

  let lastErr: unknown = null;
  for (const apiKey of keys) {
    try {
      const res = await fetchWithRetry("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "meta-llama/llama-4-scout-17b-16e-instruct",
          messages: [
            {
              role: "user",
              content: [
                { type: "text", text: prompt },
                {
                  type: "image_url",
                  image_url: {
                    url: `data:${mimeType};base64,${base64Data}`,
                  },
                },
              ],
            },
          ],
          response_format: { type: "json_object" },
          temperature: 0.1,
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Groq Vision error ${res.status}: ${errText}`);
      }

      const json = await res.json();
      const text = json.choices?.[0]?.message?.content;
      if (!text) throw new Error("Respons kosong dari Groq Vision");
      return parseJsonSafe(text);
    } catch (err) {
      lastErr = err;
    }
  }

  throw lastErr || new Error("Gagal menghubungi Groq Vision");
}

async function callDeepSeekText(ocrText: string, defaultYear: number) {
  const apiKey = process.env.DEEPSEEK_API_KEY?.trim();
  if (!apiKey) throw new Error("DEEPSEEK_API_KEY belum dikonfigurasi di file .env.");

  const prompt = `${buildPrompt(defaultYear)}

Berikut hasil OCR teks dari gambar tabel jadwal kegiatan:
---
${ocrText}
---`;

  const res = await fetchWithRetry("https://api.deepseek.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "deepseek-chat",
      messages: [
        {
          role: "system",
          content:
            "Anda adalah asisten ekstraksi data tabel Lembar Disposisi Pemerintah Daerah. Selalu kembalikan JSON valid sesuai skema.",
        },
        { role: "user", content: prompt },
      ],
      response_format: { type: "json_object" },
      temperature: 0.1,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`DeepSeek error ${res.status}: ${errText}`);
  }

  const json = await res.json();
  const text = json.choices?.[0]?.message?.content;
  if (!text) throw new Error("Respons kosong dari DeepSeek");
  return parseJsonSafe(text);
}

export async function extractAgendasFromOcrText(
  ocrText: string,
  defaultYear = new Date().getFullYear()
): Promise<ExtractedAgendaItem[]> {
  const session = await auth();
  if (!session) throw new Error("Unauthorized");

  if (!ocrText.trim()) {
    throw new Error("Teks pada gambar tidak terbaca. Pastikan gambar jelas dan tidak buram.");
  }

  const parsed = await callDeepSeekText(ocrText, defaultYear);
  if (!parsed || !Array.isArray(parsed.items)) {
    throw new Error("DeepSeek tidak menemukan daftar kegiatan pada gambar tersebut.");
  }

  const today = new Date().toISOString().split("T")[0];

  return parsed.items
    .filter((item: any) => item && typeof item.namaKegiatan === "string" && item.namaKegiatan.trim())
    .map((item: any) => {
      const namaKegiatan = String(item.namaKegiatan || "").trim();
      const rawDate = String(item.tanggal || "").trim();
      const tanggal = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : today;
      const waktu = normalizeTime(String(item.waktu || "09:00"));
      const tempat = String(item.tempat || "").trim();
      const kategori = normalizeKategori(String(item.kategori || ""), namaKegiatan);
      const pejabatHadir = String(item.pejabatHadir || "").trim();

      return {
        namaKegiatan,
        tanggal,
        waktu,
        tempat,
        kategori,
        pejabatHadir,
        selected: isPimpinanUtama(pejabatHadir),
      };
    });
}

export async function extractAgendasFromImage(
  base64Data: string,
  mimeType: string,
  defaultYear = new Date().getFullYear()
): Promise<ExtractedAgendaItem[]> {
  const session = await auth();
  if (!session) throw new Error("Unauthorized");

  if (!base64Data) {
    throw new Error("Data gambar tidak ditemukan.");
  }

  const prompt = buildPrompt(defaultYear);
  let parsed: { items?: any[] } | null = null;

  try {
    if (process.env.GEMINI_API_KEY) {
      try {
        parsed = await callGeminiVision(base64Data, mimeType, prompt);
      } catch (err) {
        if (!process.env.GROQ_API_KEY) throw err;
      }
    }

    if (!parsed && process.env.GROQ_API_KEY) {
      parsed = await callGroqVision(base64Data, mimeType, prompt);
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/\b429\b|quota|rate limit|RESOURCE_EXHAUSTED/i.test(msg)) {
      throw new Error("Batas penggunaan AI sedang penuh (429). Tunggu sekitar 1 menit lalu coba lagi.");
    }
    throw err;
  }

  if (!parsed || !Array.isArray(parsed.items)) {
    throw new Error("AI tidak menemukan daftar kegiatan pada gambar tersebut.");
  }

  const today = new Date().toISOString().split("T")[0];

  return parsed.items
    .filter((item) => item && typeof item.namaKegiatan === "string" && item.namaKegiatan.trim())
    .map((item) => {
      const namaKegiatan = String(item.namaKegiatan || "").trim();
      const rawDate = String(item.tanggal || "").trim();
      const tanggal = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : today;
      const waktu = normalizeTime(String(item.waktu || "09:00"));
      const tempat = String(item.tempat || "").trim();
      const kategori = normalizeKategori(String(item.kategori || ""), namaKegiatan);
      const pejabatHadir = String(item.pejabatHadir || "").trim();

      return {
        namaKegiatan,
        tanggal,
        waktu,
        tempat,
        kategori,
        pejabatHadir,
        selected: isPimpinanUtama(pejabatHadir),
      };
    });
}
