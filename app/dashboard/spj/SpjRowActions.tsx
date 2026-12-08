"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, Clock, Copy, Eye, EyeOff, Loader2, Trash2 } from "lucide-react";
import { ActionMenu, type DropdownActionItem } from "@/components/shared";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import SpjDuplicateModal, { type SpjDuplicateTarget } from "./SpjDuplicateModal";
import { deleteSpjTransaction, toggleSpjTerbayar } from "@/app/actions/spj";
import { setSpjHidden } from "@/app/actions/spj-visibility";

interface SpjRowActionsProps {
  spj: SpjDuplicateTarget;
  isSuperAdmin?: boolean;
  initialHidden?: boolean;
  initialTerbayar?: boolean;
}

export default function SpjRowActions({
  spj,
  isSuperAdmin = false,
  initialHidden = false,
  initialTerbayar = false,
}: SpjRowActionsProps) {
  const router = useRouter();
  const [duplicateOpen, setDuplicateOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [hidden, setHidden] = useState(initialHidden);
  const [terbayar, setTerbayar] = useState(initialTerbayar);
  const [pendingVisibility, startVisibility] = useTransition();
  const [pendingTerbayar, startTerbayar] = useTransition();

  useEffect(() => {
    setTerbayar(initialTerbayar);
  }, [initialTerbayar]);

  const handleToggleTerbayar = () => {
    const next = !terbayar;
    setTerbayar(next);
    startTerbayar(async () => {
      try {
        await toggleSpjTerbayar(spj.id, next);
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

  const handleToggleVisibility = () => {
    const next = !hidden;
    setHidden(next);
    startVisibility(async () => {
      try {
        await setSpjHidden(spj.id, next);
        toast.success(
          next
            ? "SPJ disembunyikan dari non Super Admin."
            : "SPJ ditampilkan kembali."
        );
      } catch {
        setHidden(!next);
        toast.error("Gagal mengubah visibilitas SPJ.");
      }
    });
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteSpjTransaction(spj.id);
      toast.success("SPJ berhasil dihapus.");
      router.refresh();
    } catch (err: any) {
      toast.error(err.message || "Gagal menghapus SPJ.");
    } finally {
      setDeleting(false);
      setDeleteOpen(false);
    }
  };

  const items: DropdownActionItem[] = [
    {
      label: terbayar ? "Tandai Belum Terbayar" : "Tandai Terbayar",
      icon: terbayar ? <Clock /> : <CheckCircle2 />,
      disabled: pendingTerbayar,
      onClick: handleToggleTerbayar,
    },
    {
      label: "Duplikat",
      icon: <Copy />,
      onClick: () => setDuplicateOpen(true),
    },
    ...(isSuperAdmin
      ? [
          {
            label: hidden ? "Tampilkan" : "Sembunyikan",
            icon: hidden ? <Eye /> : <EyeOff />,
            disabled: pendingVisibility,
            onClick: handleToggleVisibility,
          },
        ]
      : []),
    {
      label: "Hapus",
      icon: <Trash2 />,
      variant: "destructive",
      separatorBefore: true,
      onClick: () => setDeleteOpen(true),
    },
  ];

  return (
    <>
      <div className="inline-flex items-center justify-end gap-1 shrink-0">
        <Link
          href={`/dashboard/spj/${spj.id}`}
          aria-label="Detail SPJ"
          title="Detail SPJ"
          className="inline-flex items-center justify-center h-7 w-7 rounded-md border border-input bg-background hover:bg-accent hover:text-accent-foreground transition-colors shrink-0"
        >
          <Eye className="size-3.5" />
        </Link>
        <ActionMenu items={items} label="Aksi SPJ" />
      </div>

      {duplicateOpen && (
        <SpjDuplicateModal
          isOpen={duplicateOpen}
          onClose={() => setDuplicateOpen(false)}
          spj={spj}
        />
      )}

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus SPJ ini?</AlertDialogTitle>
            <AlertDialogDescription>
              Tindakan ini tidak dapat dibatalkan. SPJ akan dihapus secara permanen dan{" "}
              <strong>saldo pagu anggaran akan dikembalikan</strong> ke Sub-Kegiatan terkait.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleting}
              className="bg-destructive hover:bg-destructive/90 text-white shadow-none"
            >
              {deleting ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Trash2 className="size-3.5" />
              )}
              Hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
