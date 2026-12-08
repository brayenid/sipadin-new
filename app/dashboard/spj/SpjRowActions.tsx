"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Copy, Eye, EyeOff, Loader2, Trash2 } from "lucide-react";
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
import { deleteSpjTransaction } from "@/app/actions/spj";
import { setSpjHidden } from "@/app/actions/spj-visibility";

interface SpjRowActionsProps {
  spj: SpjDuplicateTarget;
  isSuperAdmin?: boolean;
  initialHidden?: boolean;
}

export default function SpjRowActions({
  spj,
  isSuperAdmin = false,
  initialHidden = false,
}: SpjRowActionsProps) {
  const router = useRouter();
  const [duplicateOpen, setDuplicateOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [hidden, setHidden] = useState(initialHidden);
  const [pendingVisibility, startVisibility] = useTransition();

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
      label: "Detail",
      icon: <Eye />,
      onClick: () => router.push(`/dashboard/spj/${spj.id}`),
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
      <ActionMenu items={items} label="Aksi SPJ" />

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
