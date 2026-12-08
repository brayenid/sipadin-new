"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Loader2, Sparkles } from "lucide-react";

interface ReviewResult {
  isGood: boolean;
  issues: string[];
  suggestions: string[];
}

interface PerihalReviewHintProps {
  value: string;
  jenisSpj?: string;
  onApplySuggestion: (suggestion: string) => void;
  /** Naikkan angka ini pada onBlur input agar pengecekan otomatis berjalan saat unfocus jika ada perubahan */
  blurSignal: number;
}

const MIN_CHARS = 8;
const BLUR_DEBOUNCE_MS = 250;
const MAX_CHECKS_PER_SESSION = 12;

export default function PerihalReviewHint({
  value,
  jenisSpj,
  onApplySuggestion,
  blurSignal,
}: PerihalReviewHintProps) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ReviewResult | null>(null);
  const [dismissed, setDismissed] = useState(false);

  // Baseline awal: mencegah auto-cek saat modal Edit SPJ baru dibuka
  const lastCheckedRef = useRef<string>(value.trim());
  const hasUserEditedRef = useRef<boolean>(false);
  const checkCountRef = useRef<number>(0);
  const abortRef = useRef<AbortController | null>(null);
  const lastBlurSignalRef = useRef<number>(blurSignal);
  const initialValueRef = useRef<string>(value.trim());

  const runCheck = async (text: string, opts?: { force?: boolean }) => {
    const trimmed = text.trim();
    if (trimmed.length < MIN_CHARS) return;
    if (!opts?.force && trimmed === lastCheckedRef.current) return;
    if (checkCountRef.current >= MAX_CHECKS_PER_SESSION) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setDismissed(false);

    try {
      const res = await fetch("/api/spj/review-perihal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ perihal: trimmed, jenisSpj }),
        signal: controller.signal,
      });

      if (!res.ok) {
        setLoading(false);
        return;
      }

      const data: ReviewResult = await res.json();
      lastCheckedRef.current = trimmed;
      checkCountRef.current += 1;
      setResult(data);
    } catch (err: any) {
      if (err?.name !== "AbortError") {
        // Gagal diam-diam karena bersifat rekomendatif
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  };

  // Tandai jika user benar-benar mengubah teks
  useEffect(() => {
    const trimmed = value.trim();
    if (trimmed !== initialValueRef.current) {
      hasUserEditedRef.current = true;
    }
    if (trimmed.length < MIN_CHARS) {
      setResult(null);
    }
  }, [value]);

  // Auto-cek HANYA saat unfocus (blurSignal berubah) DAN ada perubahan teks
  useEffect(() => {
    if (blurSignal === lastBlurSignalRef.current) return;
    lastBlurSignalRef.current = blurSignal;

    const trimmed = value.trim();
    if (!hasUserEditedRef.current) return;
    if (trimmed.length < MIN_CHARS) return;
    if (trimmed === lastCheckedRef.current) return;

    const timer = setTimeout(() => {
      runCheck(trimmed);
    }, BLUR_DEBOUNCE_MS);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blurSignal]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const trimmed = value.trim();
  const canCheck = trimmed.length >= MIN_CHARS && checkCountRef.current < MAX_CHECKS_PER_SESSION;
  const isUpToDate = result !== null && trimmed === lastCheckedRef.current && !dismissed;

  return (
    <div className="space-y-1.5 pt-0.5">
      {loading ? (
        <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <Loader2 className="size-3 animate-spin text-indigo-500" />
          <span>Memeriksa kaidah perihal...</span>
        </div>
      ) : (
        canCheck && !isUpToDate && (
          <button
            type="button"
            onClick={() => runCheck(trimmed, { force: true })}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:text-indigo-800 hover:underline cursor-pointer"
          >
            <Sparkles className="size-3 shrink-0" />
            <span>Cek kaidah perihal</span>
          </button>
        )
      )}

      {!loading && !dismissed && result && (
        result.isGood ? (
          <div className="flex items-center gap-1.5 text-[11px] text-emerald-700">
            <CheckCircle2 className="size-3.5 shrink-0" />
            <span>Perihal sudah baik, efektif, dan sesuai PUEBI.</span>
          </div>
        ) : (
          <div className="rounded-lg border border-amber-200/80 bg-amber-50/60 px-3 py-2 text-[11px] space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 font-semibold text-amber-900">
                <Sparkles className="size-3 text-amber-600 shrink-0" />
                Saran Perbaikan Perihal
              </span>
              <button
                type="button"
                onClick={() => setDismissed(true)}
                className="text-[10px] text-amber-700/80 hover:text-amber-900 hover:underline cursor-pointer"
              >
                Tutup
              </button>
            </div>

            {result.issues.length > 0 && (
              <ul className="list-disc pl-4 space-y-0.5 text-amber-900/90">
                {result.issues.map((issue, idx) => (
                  <li key={idx}>{issue}</li>
                ))}
              </ul>
            )}

            {result.suggestions.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <p className="text-[11px] font-medium text-amber-900/90">
                  Atau gunakan saran berikut:
                </p>
                {result.suggestions.slice(0, 2).map((suggestion, idx) => (
                  <div
                    key={idx}
                    className="flex items-start justify-between gap-2 rounded-md bg-white/90 px-2.5 py-1.5 border border-amber-200/60"
                  >
                    <span className="text-slate-800 leading-snug">{suggestion}</span>
                    <button
                      type="button"
                      onClick={() => {
                        lastCheckedRef.current = suggestion.trim();
                        onApplySuggestion(suggestion);
                        setResult({ isGood: true, issues: [], suggestions: [] });
                      }}
                      className="text-indigo-600 hover:text-indigo-800 hover:underline font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Gunakan saran
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )
      )}
    </div>
  );
}
