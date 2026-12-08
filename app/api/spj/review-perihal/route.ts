import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";

export interface PerihalReviewResponse {
  isGood: boolean;
  issues: string[];
  suggestions: string[];
  cached?: boolean;
}

// ==========================================
// In-memory Cache (15 menit) & Rate Limiter
// ==========================================
const CACHE_TTL_MS = 15 * 60 * 1000;
const MAX_CACHE_ENTRIES = 300;
const reviewCache = new Map<string, { data: PerihalReviewResponse; expiresAt: number }>();

const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 menit
const RATE_LIMIT_MAX_REQUESTS = 15; // maks 15 cek / menit / user
const userRateMap = new Map<string, number[]>();

function checkRateLimit(userId: string): boolean {
  const now = Date.now();
  const timestamps = (userRateMap.get(userId) || []).filter(
    (t) => now - t < RATE_LIMIT_WINDOW_MS
  );
  if (timestamps.length >= RATE_LIMIT_MAX_REQUESTS) {
    userRateMap.set(userId, timestamps);
    return false;
  }
  timestamps.push(now);
  userRateMap.set(userId, timestamps);
  return true;
}

function getCachedReview(key: string): PerihalReviewResponse | null {
  const entry = reviewCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    reviewCache.delete(key);
    return null;
  }
  return entry.data;
}

function setCachedReview(key: string, data: PerihalReviewResponse) {
  if (reviewCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = reviewCache.keys().next().value;
    if (oldestKey) reviewCache.delete(oldestKey);
  }
  reviewCache.set(key, { data, expiresAt: Date.now() + CACHE_TTL_MS });
}

function getGroqApiKeys(): string[] {
  const raw = [
    process.env.GROQ_API_KEYS || "",
    process.env.GROQ_API_KEY || "",
  ]
    .join(",")
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);
  return Array.from(new Set(raw));
}

const SYSTEM_PROMPT = `Anda adalah editor naskah dinas pemerintahan Indonesia (PUEBI/EYD V).
Tugas Anda: menilai singkat apakah sebuah "Perihal / Judul SPJ" sudah baik atau perlu perbaikan.

Prinsip penilaian:
1. Tidak terlalu panjang/bulky, namun boleh agak panjang selama relevan dan padat informasi.
2. Kalimat efektif (tidak bertele-tele). TETAP gunakan kata kerja aktif di awal seperti "Melaksanakan", "Melakukan", "Menghadiri", "Mengikuti", "Mendampingi", dsb. — JANGAN anggap penggunaan kata kerja tersebut sebagai pleonasme.
3. Diksi sesuai konteks administrasi/naskah dinas pemerintahan.
4. Tidak ada typo / salah ketik.
5. Penggunaan huruf kapital dan kecil sesuai PUEBI/EYD (kata tugas seperti "di, ke, dari, dalam, pada, dan, yang, untuk, rangka" huruf kecil kecuali di awal kalimat; singkatan resmi seperti SPJ, OPD, FGD, Bimtek, Rakor, Pemkab ditulis benar).

Aturan output:
- Balas HANYA JSON valid tanpa markdown fence, dengan struktur:
  {"isGood": boolean, "issues": string[], "suggestions": string[]}
- Jika perihal sudah memenuhi seluruh prinsip (atau hanya perbedaan gaya sangat minor), set "isGood": true, "issues": [], "suggestions": [].
- Jika ada yang perlu diperbaiki, set "isGood": false, isi "issues" dengan 1-3 poin singkat (maks 8 kata per poin) tentang kriteria yang belum terpenuhi, dan isi "suggestions" dengan TEPAT 2 saran judul perbaikan yang diawali kata kerja aktif (seperti Melaksanakan/Melakukan/Menghadiri/Mengikuti/dll.), ringkas, efektif, dan sesuai PUEBI.`;

async function callOpenAICompatible(
  apiUrl: string,
  apiKey: string,
  model: string,
  userContent: string
): Promise<string | null> {
  const res = await fetch(apiUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      max_tokens: 320,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: userContent },
      ],
    }),
    signal: AbortSignal.timeout(12000),
  });

  if (!res.ok) return null;
  const json = await res.json();
  return json?.choices?.[0]?.message?.content || null;
}

async function runReviewLLM(perihal: string, jenisSpj?: string): Promise<PerihalReviewResponse> {
  const userContent = jenisSpj
    ? `Jenis SPJ: ${jenisSpj}\nPerihal: "${perihal}"`
    : `Perihal: "${perihal}"`;

  let rawText: string | null = null;

  // 1. Groq (utama - cepat & hemat)
  const groqKeys = getGroqApiKeys();
  for (const key of groqKeys) {
    for (const model of ["llama-3.1-8b-instant", "llama-3.3-70b-versatile"]) {
      try {
        rawText = await callOpenAICompatible(
          "https://api.groq.com/openai/v1/chat/completions",
          key,
          model,
          userContent
        );
        if (rawText) break;
      } catch {
        // lanjut ke model/key berikutnya
      }
    }
    if (rawText) break;
  }

  // 2. Fallback DeepSeek
  if (!rawText && process.env.DEEPSEEK_API_KEY?.trim()) {
    try {
      rawText = await callOpenAICompatible(
        "https://api.deepseek.com/v1/chat/completions",
        process.env.DEEPSEEK_API_KEY.trim(),
        "deepseek-chat",
        userContent
      );
    } catch {
      // ignore
    }
  }

  if (!rawText) {
    throw new Error("Layanan pengecekan AI sedang tidak tersedia.");
  }

  // Parse JSON (strip fence jika ada)
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const parsed = JSON.parse(cleaned);
  const isGood = Boolean(parsed?.isGood);
  const issues = Array.isArray(parsed?.issues)
    ? parsed.issues.map((x: any) => String(x).trim()).filter(Boolean).slice(0, 3)
    : [];
  const suggestions = Array.isArray(parsed?.suggestions)
    ? parsed.suggestions.map((x: any) => String(x).trim()).filter(Boolean).slice(0, 2)
    : [];

  return {
    isGood: isGood || (issues.length === 0 && suggestions.length === 0),
    issues: isGood ? [] : issues,
    suggestions: isGood ? [] : suggestions,
  };
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const perihal = typeof body?.perihal === "string" ? body.perihal.trim() : "";
    const jenisSpj = typeof body?.jenisSpj === "string" ? body.jenisSpj.trim() : undefined;

    if (perihal.length < 8) {
      return NextResponse.json(
        { error: "Perihal terlalu singkat untuk diperiksa (minimal 8 karakter)." },
        { status: 400 }
      );
    }

    if (perihal.length > 350) {
      return NextResponse.json(
        {
          isGood: false,
          issues: ["Perihal terlalu panjang (lebih dari 350 karakter)."],
          suggestions: [],
        } satisfies PerihalReviewResponse
      );
    }

    const cacheKey = `${jenisSpj || "ALL"}::${perihal}`;
    const cached = getCachedReview(cacheKey);
    if (cached) {
      return NextResponse.json({ ...cached, cached: true });
    }

    if (!checkRateLimit(session.user.id)) {
      return NextResponse.json(
        { error: "Terlalu banyak permintaan pengecekan. Coba lagi sebentar." },
        { status: 429 }
      );
    }

    const result = await runReviewLLM(perihal, jenisSpj);
    setCachedReview(cacheKey, result);

    return NextResponse.json(result);
  } catch (err: any) {
    console.error("[review-perihal] Error:", err);
    return NextResponse.json(
      { error: err?.message || "Gagal memeriksa perihal." },
      { status: 500 }
    );
  }
}
