"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, ExternalLink, Trash2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { ActionMenu, BaseModal } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { deleteNaskahDinas } from "@/app/actions/naskah-dinas";

interface NaskahDinasRowActionsProps {
  id: string;
  perihal?: string | null;
  tautanNaskahAsli?: string | null;
}

export default function NaskahDinasRowActions({
  id,
  perihal,
  tautanNaskahAsli,
}: NaskahDinasRowActionsProps) {
  const router = useRouter();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleDelete = async () => {
    setLoading(true);
    try {
      await deleteNaskahDinas(id);
      toast.success("Dokumen berhasil dihapus");
      setDeleteOpen(false);
      router.refresh();
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : "Gagal menghapus dokumen";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const items = [
    {
      label: "Lihat Detail",
      icon: <Eye className="w-3.5 h-3.5" />,
      href: `/dashboard/naskah-dinas/${id}`,
    },
    ...(tautanNaskahAsli
      ? [
          {
            label: "Tautan Asli",
            icon: <ExternalLink className="w-3.5 h-3.5" />,
            onClick: () => window.open(tautanNaskahAsli, "_blank", "noopener,noreferrer"),
          },
        ]
      : []),
    {
      label: "Hapus",
      icon: <Trash2 className="w-3.5 h-3.5" />,
      variant: "destructive" as const,
      separatorBefore: true,
      onClick: () => setDeleteOpen(true),
    },
  ];

  return (
    <>
      <ActionMenu items={items} />

      <BaseModal
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Hapus Dokumen?"
        description="Tindakan ini tidak dapat dibatalkan. Dokumen tata naskah dinas ini akan dihapus secara permanen."
        size="sm"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteOpen(false)}
              disabled={loading}
              className="shadow-none"
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleDelete}
              disabled={loading}
              className="shadow-none"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Trash2 className="w-4 h-4" />
              )}
              Hapus
            </Button>
          </>
        }
      >
        {perihal && (
          <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
            <span className="font-medium text-slate-900 line-clamp-2">{perihal}</span>
          </div>
        )}
      </BaseModal>
    </>
  );
}
