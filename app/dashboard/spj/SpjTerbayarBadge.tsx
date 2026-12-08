"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, Clock, Loader2, Wallet } from "lucide-react";
import { StatusBadge } from "@/components/shared";
import { toggleSpjTerbayar } from "@/app/actions/spj";

interface SpjTerbayarBadgeProps {
  spjId: string;
  initialTerbayar: boolean;
  totalDiterima?: number;
  compact?: boolean;
}

export default function SpjTerbayarBadge({
  spjId,
  initialTerbayar,
  totalDiterima = 0,
  compact = false,
}: SpjTerbayarBadgeProps) {
  const router = useRouter();
  const [terbayar, setTerbayar] = useState(initialTerbayar);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setTerbayar(initialTerbayar);
  }, [initialTerbayar]);

  const handleToggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isPending) return;

    const next = !terbayar;
    setTerbayar(next);
    startTransition(async () => {
      try {
        await toggleSpjTerbayar(spjId, next);
        toast.success(
          next ? "Status SPJ diubah menjadi Terbayar." : "Status SPJ diubah menjadi Belum Terbayar."
        );
        router.refresh();
      } catch (err: any) {
        setTerbayar(!next);
        toast.error(err?.message || "Gagal mengubah status pembayaran.");
      }
    });
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      disabled={isPending}
      title={terbayar ? "Klik untuk ubah menjadi Belum Terbayar" : "Klik untuk ubah menjadi Terbayar"}
      className="inline-flex cursor-pointer disabled:opacity-60 transition-opacity hover:opacity-80 focus:outline-none"
    >
      {terbayar ? (
        <StatusBadge
          tone="success"
          icon={isPending ? <Loader2 className="animate-spin" /> : <CheckCircle2 />}
          className="text-[10px] py-0"
        >
          Terbayar
        </StatusBadge>
      ) : totalDiterima > 0 ? (
        <StatusBadge
          tone="info"
          icon={isPending ? <Loader2 className="animate-spin" /> : <Wallet />}
          className="text-[10px] py-0"
        >
          Uang Muka
        </StatusBadge>
      ) : (
        <StatusBadge
          tone="warning"
          icon={isPending ? <Loader2 className="animate-spin" /> : <Clock />}
          className="text-[10px] py-0"
        >
          {compact ? "Pending" : "Belum Terbayar"}
        </StatusBadge>
      )}
    </button>
  );
}
