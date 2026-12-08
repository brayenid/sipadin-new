"use client";

import { useState, useEffect } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { BaseModal, CompactSelect, StatusBadge, EmptyState } from "@/components/shared";
import { addPesertaBulkToAgenda } from "@/app/actions/absensi";
import { Loader2, Search, Users } from "lucide-react";

type PegawaiMaster = {
  id: string;
  nip: string | null;
  nama: string;
  jabatan: string;
  instansi: string;
  eselon: string | null;
  wajibAbsenOpd: boolean;
};

export default function ModalTambahPeserta({
  isOpen,
  onClose,
  agendaId,
  allPegawai,
  existingPegawaiIds,
  onSuccess,
}: {
  isOpen: boolean;
  onClose: () => void;
  agendaId: string;
  allPegawai: PegawaiMaster[];
  existingPegawaiIds: string[];
  onSuccess: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [filterEselonGroup, setFilterEselonGroup] = useState<string>("ALL");
  const [displayLimit, setDisplayLimit] = useState(60);

  useEffect(() => {
    setDisplayLimit(60);
  }, [search, filterEselonGroup, isOpen]);

  const availablePegawai = allPegawai.filter(
    (p) => !existingPegawaiIds.includes(p.id)
  );

  const filteredPegawai = availablePegawai.filter((p) => {
    const matchSearch =
      p.nama.toLowerCase().includes(search.toLowerCase()) ||
      p.jabatan.toLowerCase().includes(search.toLowerCase()) ||
      p.instansi.toLowerCase().includes(search.toLowerCase());

    if (!matchSearch) return false;

    const eselonLower = p.eselon ? p.eselon.toLowerCase() : "";
    if (filterEselonGroup === "I") return eselonLower.startsWith("i.") || eselonLower === "i";
    if (filterEselonGroup === "II") return eselonLower.startsWith("ii.") || eselonLower === "ii";
    if (filterEselonGroup === "III") return eselonLower.startsWith("iii.") || eselonLower === "iii";
    if (filterEselonGroup === "IV") return eselonLower.startsWith("iv.") || eselonLower === "iv";
    if (filterEselonGroup === "OTHER") {
      return !p.eselon || eselonLower === "non_eselon" || eselonLower === "lainnya";
    }
    return true;
  });

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
    if (scrollHeight - scrollTop - clientHeight < 200) {
      setDisplayLimit((prev) => Math.min(prev + 50, filteredPegawai.length));
    }
  };

  const visiblePegawai = filteredPegawai.slice(0, displayLimit);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    if (selectedIds.length === filteredPegawai.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredPegawai.map((p) => p.id));
    }
  };

  const handleSubmit = async () => {
    if (selectedIds.length === 0) {
      toast.error("Pilih minimal satu pegawai");
      return;
    }

    setLoading(true);
    try {
      await addPesertaBulkToAgenda(agendaId, selectedIds);
      toast.success(`${selectedIds.length} pegawai berhasil ditambahkan`);
      setSelectedIds([]);
      setSearch("");
      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error(err.message || "Gagal menambahkan peserta");
    } finally {
      setLoading(false);
    }
  };

  return (
    <BaseModal
      open={isOpen}
      onOpenChange={(open) => !open && !loading && onClose()}
      title="Tambah Pegawai"
      description="Centang pegawai yang ingin ditambahkan ke dalam daftar kehadiran agenda."
      size="md"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={loading}
          >
            Batal
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleSubmit}
            disabled={loading || selectedIds.length === 0}
          >
            {loading && <Loader2 className="size-3.5 animate-spin" />}
            Tambah {selectedIds.length > 0 ? `(${selectedIds.length})` : ""}
          </Button>
        </>
      }
    >
      <div className="flex flex-col space-y-3">
        {/* Pencarian & Filter Eselon (Unified h-9) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div className="sm:col-span-2 relative">
            <Search className="size-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            <Input
              placeholder="Cari nama, jabatan, atau instansi..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 text-xs h-9"
            />
          </div>

          <CompactSelect
            aria-label="Filter Eselon"
            value={filterEselonGroup}
            onChange={(e) => {
              setFilterEselonGroup(e.target.value);
              setSelectedIds([]);
            }}
            options={[
              { value: "ALL", label: "Semua Eselon" },
              { value: "I", label: "Eselon I" },
              { value: "II", label: "Eselon II" },
              { value: "III", label: "Eselon III" },
              { value: "IV", label: "Eselon IV" },
              { value: "OTHER", label: "Lainnya / Staf" },
            ]}
          />
        </div>

        {/* Pilih Semua */}
        {filteredPegawai.length > 0 && (
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2">
              <Checkbox
                id="select-all-peserta"
                checked={
                  filteredPegawai.length > 0 &&
                  selectedIds.length === filteredPegawai.length
                }
                onCheckedChange={handleSelectAll}
              />
              <Label
                htmlFor="select-all-peserta"
                className="text-xs font-medium text-foreground cursor-pointer tabular-nums"
              >
                Pilih Semua ({filteredPegawai.length})
              </Label>
            </div>
            <span className="text-xs font-semibold text-primary tabular-nums">
              {selectedIds.length} Terpilih
            </span>
          </div>
        )}

        {/* List Pegawai */}
        <div
          onScroll={handleScroll}
          className="max-h-[45dvh] overflow-y-auto border border-border/60 rounded-lg divide-y divide-border/50 bg-muted/20"
        >
          {filteredPegawai.length === 0 ? (
            <EmptyState
              icon={<Users />}
              title={
                availablePegawai.length === 0
                  ? "Semua pegawai sudah terdaftar"
                  : "Tidak ditemukan"
              }
              description={
                availablePegawai.length === 0
                  ? "Seluruh pegawai master sudah masuk ke agenda ini."
                  : "Coba ubah kata kunci pencarian atau filter eselon."
              }
              className="py-8"
            />
          ) : (
            <>
              {visiblePegawai.map((p) => {
                const isSelected = selectedIds.includes(p.id);
                return (
                  <div
                    key={p.id}
                    onClick={() => toggleSelect(p.id)}
                    className={`p-2.5 text-xs flex items-start gap-2.5 transition-colors cursor-pointer ${
                      isSelected ? "bg-primary/8" : "hover:bg-muted/50"
                    }`}
                  >
                    <Checkbox
                      checked={isSelected}
                      onCheckedChange={() => toggleSelect(p.id)}
                      className="mt-0.5"
                      onClick={(e) => e.stopPropagation()}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-semibold text-foreground">
                          {p.nama}
                        </span>
                        {p.eselon && (
                          <StatusBadge tone="neutral" className="text-[10px] py-0">
                            Eselon {p.eselon}
                          </StatusBadge>
                        )}
                      </div>
                      <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                        {p.jabatan} {p.instansi ? `• ${p.instansi}` : ""}
                      </p>
                    </div>
                  </div>
                );
              })}

              {displayLimit < filteredPegawai.length && (
                <div className="p-2.5 text-center text-[11px] text-muted-foreground">
                  Scroll untuk memuat lebih banyak...
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </BaseModal>
  );
}
