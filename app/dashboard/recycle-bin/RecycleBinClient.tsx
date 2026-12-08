"use client";

import { useState } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Trash2, RotateCcw, Loader2, FileText } from "lucide-react";
import { restoreSpjTransaction, permanentDeleteSpj } from "@/app/actions/spj";
import { restoreNaskahDinas, permanentDeleteNaskahDinas } from "@/app/actions/naskah-dinas";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/utils";
import { useRouter } from "next/navigation";
import {
  PageShell,
  PageHeader,
  CompactTabs,
  SectionCard,
  ActionMenu,
  BaseModal,
  EmptyState,
} from "@/components/shared";

type ConfirmAction =
  | { type: "restore-spj"; id: string; label: string }
  | { type: "delete-spj"; id: string; label: string }
  | { type: "restore-naskah"; id: string; label: string }
  | { type: "delete-naskah"; id: string; label: string };

export default function RecycleBinClient({
  deletedSpj,
  deletedNaskah,
}: {
  deletedSpj: any[];
  deletedNaskah: any[];
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("spj");
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);

  const handleConfirm = async () => {
    if (!confirmAction) return;
    setLoading(true);
    try {
      if (confirmAction.type === "restore-spj") {
        await restoreSpjTransaction(confirmAction.id);
        toast.success("SPJ berhasil dipulihkan dari Recycle Bin.");
      } else if (confirmAction.type === "delete-spj") {
        await permanentDeleteSpj(confirmAction.id);
        toast.success("SPJ berhasil dihapus secara permanen.");
      } else if (confirmAction.type === "restore-naskah") {
        await restoreNaskahDinas(confirmAction.id);
        toast.success("Naskah Dinas berhasil dipulihkan.");
      } else if (confirmAction.type === "delete-naskah") {
        await permanentDeleteNaskahDinas(confirmAction.id);
        toast.success("Naskah Dinas berhasil dihapus permanen.");
      }
      setConfirmAction(null);
      router.refresh();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan saat memproses.";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const isDeleteModal =
    confirmAction?.type === "delete-spj" || confirmAction?.type === "delete-naskah";

  return (
    <PageShell>
      <PageHeader
        title="Recycle Bin"
        description="Kelola data SPJ dan Naskah Dinas yang telah dihapus sementara."
      />

      <CompactTabs
        value={activeTab}
        onChange={setActiveTab}
        items={[
          { value: "spj", label: "Data SPJ", badge: deletedSpj.length },
          { value: "naskah", label: "Naskah Dinas", badge: deletedNaskah.length },
        ]}
      />

      {activeTab === "spj" ? (
        <SectionCard
          noPadding
          title="SPJ Terhapus"
          description="Memulihkan SPJ akan memotong kembali saldo pagu anggaran sesuai total pengeluaran."
        >
          {deletedSpj.length === 0 ? (
            <EmptyState
              icon={<Trash2 className="w-6 h-6" />}
              title="Tidak ada SPJ terhapus"
              description="Data SPJ yang dihapus sementara akan muncul di sini."
            />
          ) : (
            <div className="overflow-x-auto">
              <Table className="w-full sm:table-fixed">
                <TableHeader className="bg-slate-50/70">
                  <TableRow>
                    <TableHead className="w-40">Tanggal Dihapus</TableHead>
                    <TableHead>Jenis / Perihal</TableHead>
                    <TableHead className="w-40 text-right">Total Pengeluaran</TableHead>
                    <TableHead className="w-12 text-center">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {deletedSpj.map((spj) => (
                    <TableRow key={spj.id} className="hover:bg-slate-50/60">
                      <TableCell className="text-xs text-slate-600 tabular-nums align-top">
                        {new Date(spj.updatedAt).toLocaleString("id-ID", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </TableCell>
                      <TableCell className="align-top">
                        <span className="font-semibold text-slate-900 text-xs block">
                          {spj.jenisSpj}
                        </span>
                        <span
                          className="text-xs text-slate-500 line-clamp-2 mt-0.5"
                          title={spj.perihal || ""}
                        >
                          {spj.perihal || "-"}
                        </span>
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs font-medium text-slate-900 tabular-nums align-top">
                        {formatCurrency(spj.totalPengeluaran.toString())}
                      </TableCell>
                      <TableCell className="text-center align-top">
                        <ActionMenu
                          items={[
                            {
                              label: "Pulihkan",
                              icon: <RotateCcw className="w-3.5 h-3.5" />,
                              onClick: () =>
                                setConfirmAction({
                                  type: "restore-spj",
                                  id: spj.id,
                                  label: spj.perihal || spj.jenisSpj,
                                }),
                            },
                            {
                              label: "Hapus Permanen",
                              icon: <Trash2 className="w-3.5 h-3.5" />,
                              variant: "destructive",
                              separatorBefore: true,
                              onClick: () =>
                                setConfirmAction({
                                  type: "delete-spj",
                                  id: spj.id,
                                  label: spj.perihal || spj.jenisSpj,
                                }),
                            },
                          ]}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </SectionCard>
      ) : (
        <SectionCard
          noPadding
          title="Naskah Dinas Terhapus"
          description="Daftar Naskah Dinas yang dihapus sementara."
        >
          {deletedNaskah.length === 0 ? (
            <EmptyState
              icon={<FileText className="w-6 h-6" />}
              title="Tidak ada Naskah Dinas terhapus"
              description="Naskah dinas yang dihapus sementara akan muncul di sini."
            />
          ) : (
            <div className="overflow-x-auto">
              <Table className="w-full sm:table-fixed">
                <TableHeader className="bg-slate-50/70">
                  <TableRow>
                    <TableHead className="w-40">Tanggal Dihapus</TableHead>
                    <TableHead className="w-44">Jenis Naskah</TableHead>
                    <TableHead>Nomor / Perihal</TableHead>
                    <TableHead className="w-12 text-center">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {deletedNaskah.map((naskah) => (
                    <TableRow key={naskah.id} className="hover:bg-slate-50/60">
                      <TableCell className="text-xs text-slate-600 tabular-nums align-top">
                        {new Date(naskah.updatedAt).toLocaleString("id-ID", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </TableCell>
                      <TableCell className="text-xs font-semibold text-slate-800 align-top">
                        {naskah.jenisNaskah.replace(/_/g, " ")}
                      </TableCell>
                      <TableCell className="align-top">
                        <span className="text-xs font-medium text-slate-900 block truncate">
                          {naskah.nomorSurat || "-"}
                        </span>
                        <span
                          className="text-xs text-slate-500 line-clamp-2 mt-0.5"
                          title={naskah.perihal || ""}
                        >
                          {naskah.perihal || "-"}
                        </span>
                      </TableCell>
                      <TableCell className="text-center align-top">
                        <ActionMenu
                          items={[
                            {
                              label: "Pulihkan",
                              icon: <RotateCcw className="w-3.5 h-3.5" />,
                              onClick: () =>
                                setConfirmAction({
                                  type: "restore-naskah",
                                  id: naskah.id,
                                  label: naskah.perihal || naskah.nomorSurat || naskah.jenisNaskah,
                                }),
                            },
                            {
                              label: "Hapus Permanen",
                              icon: <Trash2 className="w-3.5 h-3.5" />,
                              variant: "destructive",
                              separatorBefore: true,
                              onClick: () =>
                                setConfirmAction({
                                  type: "delete-naskah",
                                  id: naskah.id,
                                  label: naskah.perihal || naskah.nomorSurat || naskah.jenisNaskah,
                                }),
                            },
                          ]}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </SectionCard>
      )}

      <BaseModal
        open={Boolean(confirmAction)}
        onOpenChange={(open) => {
          if (!open) setConfirmAction(null);
        }}
        title={
          confirmAction?.type === "restore-spj"
            ? "Pulihkan SPJ?"
            : confirmAction?.type === "delete-spj"
            ? "Hapus Permanen SPJ?"
            : confirmAction?.type === "restore-naskah"
            ? "Pulihkan Naskah Dinas?"
            : "Hapus Permanen Naskah Dinas?"
        }
        description={
          confirmAction?.type === "restore-spj"
            ? "SPJ akan dipulihkan dan saldo pagu anggaran akan dipotong kembali sesuai total pengeluaran."
            : confirmAction?.type === "restore-naskah"
            ? "Naskah Dinas ini akan dikembalikan ke daftar aktif dan dapat dikelola kembali."
            : "Tindakan ini tidak dapat dibatalkan. Data akan dihapus secara permanen dari sistem."
        }
        size="sm"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmAction(null)}
              disabled={loading}
              className="shadow-none"
            >
              Batal
            </Button>
            <Button
              type="button"
              variant={isDeleteModal ? "destructive" : "default"}
              onClick={handleConfirm}
              disabled={loading}
              className="shadow-none"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : isDeleteModal ? (
                <Trash2 className="w-4 h-4" />
              ) : (
                <RotateCcw className="w-4 h-4" />
              )}
              {isDeleteModal ? "Hapus Permanen" : "Pulihkan"}
            </Button>
          </>
        }
      >
        {confirmAction?.label && (
          <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
            <span className="font-medium text-slate-900 line-clamp-2">
              {confirmAction.label}
            </span>
          </div>
        )}
      </BaseModal>
    </PageShell>
  );
}
