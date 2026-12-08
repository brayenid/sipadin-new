"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { UserRole } from "@prisma/client";
import { createAkun, updateAkun, deleteAkun } from "@/app/actions/akun";
import {
  Loader2,
  Plus,
  Trash2,
  Edit,
  ShieldAlert,
  Eye,
  EyeOff,
  Search,
  Users,
} from "lucide-react";
import MobileBottomNav from "@/components/dashboard/MobileBottomNav";
import {
  SectionCard,
  ActionMenu,
  BaseModal,
  CompactSelect,
  PaginationBar,
  EmptyState,
} from "@/components/shared";

type Akun = {
  id: string;
  name: string;
  username: string;
  role: UserRole;
  createdAt: Date;
};

const ROLE_OPTIONS = [
  { value: "TIM_KERJA", label: "Tim Kerja" },
  { value: "SUPER_ADMIN", label: "Super Admin" },
];

export default function AkunList({ initialData }: { initialData: Akun[] }) {
  const [data] = useState<Akun[]>(initialData);
  const [loading, setLoading] = useState(false);

  const [isOpen, setIsOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Akun | null>(null);

  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    username: "",
    passwordRaw: "",
    role: "TIM_KERJA" as UserRole,
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 12;

  const handleOpenCreate = () => {
    setIsEditMode(false);
    setCurrentId(null);
    setShowPassword(false);
    setFormData({ name: "", username: "", passwordRaw: "", role: "TIM_KERJA" });
    setErrorMsg(null);
    setIsOpen(true);
  };

  const handleOpenEdit = (akun: Akun) => {
    setIsEditMode(true);
    setCurrentId(akun.id);
    setShowPassword(false);
    setFormData({
      name: akun.name,
      username: akun.username,
      passwordRaw: "",
      role: akun.role,
    });
    setErrorMsg(null);
    setIsOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);

    try {
      if (isEditMode && currentId) {
        await updateAkun(currentId, { ...formData });
      } else {
        if (!formData.passwordRaw) {
          throw new Error("Password wajib diisi untuk pengguna baru.");
        }
        await createAkun({ ...formData });
      }
      setIsOpen(false);
      window.location.reload();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Gagal menyimpan data.";
      setErrorMsg(msg);
      setLoading(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setLoading(true);
    try {
      await deleteAkun(deleteTarget.id);
      window.location.reload();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Gagal menghapus data.";
      toast.error(msg);
      setLoading(false);
      setDeleteTarget(null);
    }
  };

  const filteredData = data.filter(
    (akun) =>
      akun.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      akun.username.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const totalPages = Math.max(1, Math.ceil(filteredData.length / itemsPerPage));
  const paginatedData = filteredData.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  return (
    <div className="space-y-4 pb-24 lg:pb-0">
      <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-2.5">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <Input
            placeholder="Cari nama atau username..."
            className="pl-9 h-9 bg-white"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
          />
        </div>

        <Button
          type="button"
          onClick={handleOpenCreate}
          className="hidden lg:inline-flex shadow-none"
        >
          <Plus className="w-4 h-4" />
          Tambah Akun
        </Button>
      </div>

      <SectionCard noPadding>
        {filteredData.length === 0 ? (
          <EmptyState
            icon={<Users className="w-6 h-6" />}
            title="Tidak ada akun ditemukan"
            description={
              searchQuery
                ? "Coba ubah kata kunci pencarian Anda."
                : "Tambahkan akun pengguna baru untuk mulai mengelola akses."
            }
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <Table className="w-full sm:table-fixed">
                <TableHeader className="bg-slate-50/70">
                  <TableRow>
                    <TableHead className="w-12 text-center">No</TableHead>
                    <TableHead>Nama Lengkap</TableHead>
                    <TableHead className="w-44">Username</TableHead>
                    <TableHead className="w-36">Peran</TableHead>
                    <TableHead className="w-12 text-center">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedData.map((akun, idx) => (
                    <TableRow key={akun.id} className="hover:bg-slate-50/60">
                      <TableCell className="text-center text-xs text-slate-500 tabular-nums">
                        {(currentPage - 1) * itemsPerPage + idx + 1}
                      </TableCell>
                      <TableCell>
                        <span
                          className="font-medium text-slate-900 block truncate"
                          title={akun.name}
                        >
                          {akun.name}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className="text-xs font-mono text-slate-600">
                          @{akun.username}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={
                            akun.role === "SUPER_ADMIN"
                              ? "bg-indigo-50 text-indigo-700 border-indigo-200/80 text-[11px] font-medium"
                              : "bg-slate-50 text-slate-700 border-slate-200/80 text-[11px] font-medium"
                          }
                        >
                          {akun.role === "SUPER_ADMIN" ? "Super Admin" : "Tim Kerja"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-center">
                        <ActionMenu
                          items={[
                            {
                              label: "Edit",
                              icon: <Edit className="w-3.5 h-3.5" />,
                              onClick: () => handleOpenEdit(akun),
                            },
                            {
                              label: "Hapus",
                              icon: <Trash2 className="w-3.5 h-3.5" />,
                              variant: "destructive",
                              separatorBefore: true,
                              onClick: () => setDeleteTarget(akun),
                            },
                          ]}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {filteredData.length > itemsPerPage && (
              <div className="border-t border-slate-100 px-4 py-3">
                <PaginationBar
                  currentPage={currentPage}
                  totalPages={totalPages}
                  totalItems={filteredData.length}
                  pageSize={itemsPerPage}
                  onPageChange={setCurrentPage}
                />
              </div>
            )}
          </>
        )}
      </SectionCard>

      {/* Modal Tambah / Edit Akun */}
      <BaseModal
        open={isOpen}
        onOpenChange={setIsOpen}
        title={isEditMode ? "Edit Akun" : "Tambah Akun Baru"}
        description={
          isEditMode
            ? "Perbarui informasi pengguna atau ubah password."
            : "Isi data pengguna baru untuk mengakses aplikasi."
        }
        size="sm"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMsg && (
            <div className="p-3 bg-rose-50 text-rose-700 text-xs rounded-lg flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 mt-0.5 shrink-0" />
              <p>{errorMsg}</p>
            </div>
          )}

          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-700">Nama Lengkap</Label>
            <Input
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="Misal: Budi Santoso"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-700">Username</Label>
            <Input
              required
              value={formData.username}
              onChange={(e) => setFormData({ ...formData, username: e.target.value })}
              placeholder="Misal: budi.s"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-700">
              {isEditMode ? "Password Baru (opsional)" : "Password"}
            </Label>
            <div className="relative">
              <Input
                type={showPassword ? "text" : "password"}
                required={!isEditMode}
                value={formData.passwordRaw}
                onChange={(e) => setFormData({ ...formData, passwordRaw: e.target.value })}
                placeholder={isEditMode ? "Kosongkan jika tidak diubah" : "Masukkan password"}
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-700">Peran (Role)</Label>
            <CompactSelect
              value={formData.role}
              onChange={(e) => setFormData({ ...formData, role: e.target.value as UserRole })}
              options={ROLE_OPTIONS}
              className="w-full"
              aria-label="Peran"
            />
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsOpen(false)}
              disabled={loading}
              className="shadow-none"
            >
              Batal
            </Button>
            <Button type="submit" disabled={loading} className="shadow-none">
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {isEditMode ? "Simpan" : "Buat Akun"}
            </Button>
          </div>
        </form>
      </BaseModal>

      {/* Modal Konfirmasi Hapus */}
      <BaseModal
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Hapus Akun?"
        description="Pengguna ini akan kehilangan akses login ke aplikasi."
        size="sm"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteTarget(null)}
              disabled={loading}
              className="shadow-none"
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={confirmDelete}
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
        {deleteTarget && (
          <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
            <p className="font-semibold text-slate-900">{deleteTarget.name}</p>
            <p className="font-mono text-slate-500 mt-0.5">@{deleteTarget.username}</p>
          </div>
        )}
      </BaseModal>

      <MobileBottomNav
        primaryAction={
          <Button
            type="button"
            onClick={handleOpenCreate}
            className="w-full h-10 font-semibold text-xs shadow-none"
          >
            <Plus className="w-4 h-4" />
            Tambah Akun
          </Button>
        }
      />
    </div>
  );
}
