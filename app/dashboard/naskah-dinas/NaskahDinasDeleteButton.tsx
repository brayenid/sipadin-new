"use client";

import { useState } from "react";
import { Trash2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BaseModal } from "@/components/shared";
import { deleteNaskahDinas } from "@/app/actions/naskah-dinas";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

interface NaskahDinasDeleteButtonProps {
  id: string;
  redirectAfterDelete?: boolean;
}

export default function NaskahDinasDeleteButton({
  id,
  redirectAfterDelete = false,
}: NaskahDinasDeleteButtonProps) {
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const router = useRouter();

  const handleDelete = async () => {
    setLoading(true);
    try {
      await deleteNaskahDinas(id);
      toast.success("Dokumen berhasil dihapus");
      setOpen(false);
      if (redirectAfterDelete) {
        router.push("/dashboard/naskah-dinas");
      } else {
        router.refresh();
      }
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : "Gagal menghapus dokumen";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        className="shadow-none text-destructive hover:text-destructive hover:bg-destructive/5 border-destructive/20"
      >
        <Trash2 className="w-4 h-4" />
        Hapus
      </Button>

      <BaseModal
        open={open}
        onOpenChange={setOpen}
        title="Hapus Dokumen?"
        description="Tindakan ini tidak dapat dibatalkan. Dokumen tata naskah dinas ini akan dihapus secara permanen dari sistem."
        size="sm"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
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
        <p className="text-xs text-slate-500">
          Pastikan Anda sudah mengunduh salinan PDF jika dokumen ini masih diperlukan.
        </p>
      </BaseModal>
    </>
  );
}
