"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Loader2, ArrowRight } from "lucide-react";
import { createNaskahDinas, getAgendaOptions } from "@/app/actions/naskah-dinas";
import { CreatableCombobox } from "@/components/ui/creatable-combobox";
import { SectionCard, CompactSelect } from "@/components/shared";
import { toast } from "sonner";

const JENIS_NASKAH_OPTIONS = [
  { value: "NOTULA", label: "Notula Rapat" },
  { value: "SURAT_UMUM", label: "Surat Umum (Kustom Fleksibel)" },
  { value: "SURAT_EDARAN_SEKDA", label: "Surat Edaran Sekda" },
  { value: "SURAT_EDARAN_BUPATI", label: "Surat Edaran Bupati" },
  { value: "SURAT_TUGAS", label: "Surat Tugas" },
  { value: "SURAT_PERINTAH", label: "Surat Perintah" },
  { value: "TELAAHAN_STAF", label: "Telaahan Staf" },
];

export default function NaskahDinasWizard() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [agendaOptions, setAgendaOptions] = useState<{ value: string; label: string }[]>([]);
  const [formData, setFormData] = useState({
    jenisNaskah: "SURAT_TUGAS",
    tanggal: new Date().toISOString().split("T")[0],
    perihal: "",
    agenda: "",
  });

  useEffect(() => {
    getAgendaOptions().then((list) => {
      setAgendaOptions(list.map((a) => ({ value: a, label: a })));
    });
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const result = await createNaskahDinas(formData);
      toast.success("Naskah Dinas berhasil dibuat");
      router.push(`/dashboard/naskah-dinas/${result.id}`);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : "Terjadi kesalahan";
      toast.error(msg);
      setLoading(false);
    }
  };

  return (
    <SectionCard
      title="Informasi Dasar Naskah"
      description="Isi detail awal dokumen. Anda akan melengkapi isi naskah di halaman berikutnya."
      noPadding
    >
      <form onSubmit={handleSubmit}>
        <div className="p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-700">Jenis Naskah</Label>
              <CompactSelect
                value={formData.jenisNaskah}
                onChange={(e) =>
                  setFormData({ ...formData, jenisNaskah: e.target.value || "SURAT_TUGAS" })
                }
                options={JENIS_NASKAH_OPTIONS}
                className="w-full"
                aria-label="Jenis Naskah"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-700">Tanggal Pembuatan</Label>
              <Input
                type="date"
                name="tanggal"
                value={formData.tanggal}
                onChange={handleChange}
                required
                className="h-9"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-medium text-slate-700">Agenda Kegiatan</Label>
              <span className="text-[11px] text-slate-400">Opsional</span>
            </div>
            <CreatableCombobox
              options={agendaOptions}
              value={formData.agenda}
              onChange={(val) => setFormData({ ...formData, agenda: val })}
              placeholder="Pilih agenda yang ada atau ketik nama agenda baru..."
              emptyText="Ketik untuk menambahkan agenda baru."
            />
            <p className="text-[11px] text-slate-500">
              Kelompokkan beberapa berkas naskah dinas ke dalam satu rangkaian agenda kegiatan.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-700">Perihal / Keterangan Dasar</Label>
            <Textarea
              name="perihal"
              value={formData.perihal}
              onChange={handleChange}
              placeholder="Contoh: Mengikuti Bimbingan Teknis..."
              rows={3}
              className="text-sm resize-none"
            />
          </div>
        </div>

        <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 px-4 sm:px-5 py-3.5 bg-slate-50/70 border-t border-slate-100">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.back()}
            className="w-full sm:w-auto shadow-none"
          >
            Batal
          </Button>
          <Button type="submit" disabled={loading} className="w-full sm:w-auto shadow-none">
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            Lanjutkan
            <ArrowRight className="w-4 h-4" />
          </Button>
        </div>
      </form>
    </SectionCard>
  );
}
