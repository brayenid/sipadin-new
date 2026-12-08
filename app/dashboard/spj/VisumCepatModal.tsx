"use client";

import React, { useState, useMemo } from "react";
import dynamic from "next/dynamic";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Combobox } from "@/components/ui/combobox";
import { BaseModal } from "@/components/shared";
import { FileText, Loader2, Printer, MapPin, UserCheck, LayoutGrid } from "lucide-react";
import VisumPdf from "@/pdf/templates/VisumPdf";

const PDFViewer = dynamic(
  () => import("@react-pdf/renderer").then((mod) => mod.PDFViewer),
  {
    ssr: false,
    loading: () => (
      <div className="flex flex-col items-center justify-center h-full w-full bg-slate-50 text-slate-500 gap-2">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
        <span className="text-xs font-medium">Memuat pratinjau visum...</span>
      </div>
    ),
  }
);

interface VisumCepatModalProps {
  pegawaiList: Array<{
    id: string;
    nama: string;
    nip?: string | null;
    jabatan?: string | null;
    pangkat?: string | null;
    golongan?: string | null;
    instansi?: string | null;
  }>;
  customTrigger?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
}

export default function VisumCepatModal({
  pegawaiList,
  customTrigger,
  open: controlledOpen,
  onOpenChange: setControlledOpen,
  hideTrigger = false,
}: VisumCepatModalProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const open = controlledOpen !== undefined ? controlledOpen : uncontrolledOpen;
  const setOpen = setControlledOpen || setUncontrolledOpen;

  // Cari default Sekretaris Daerah jika ada di daftar pegawai
  const defaultSigner = useMemo(() => {
    return (
      pegawaiList.find((p) =>
        (p.jabatan || "").toLowerCase().includes("sekretaris daerah") ||
        (p.jabatan || "").toLowerCase().includes("sekda")
      ) || pegawaiList[0] || null
    );
  }, [pegawaiList]);

  const [tempatBerangkat, setTempatBerangkat] = useState("Sendawar");
  const [tempatTujuan, setTempatTujuan] = useState("");
  const [stageCount, setStageCount] = useState<number>(3);
  const [selectedPegawaiId, setSelectedPegawaiId] = useState<string>("");

  const effectivePegawaiId = selectedPegawaiId || defaultSigner?.id || "";

  const selectedPegawai = useMemo(() => {
    return pegawaiList.find((p) => p.id === effectivePegawaiId) || null;
  }, [pegawaiList, effectivePegawaiId]);

  const pegawaiOptions = useMemo(() => {
    return pegawaiList.map((p) => ({
      value: p.id,
      label: `${p.nama} - ${p.jabatan || "Pegawai"}`,
    }));
  }, [pegawaiList]);

  // Siapkan data dokumen VisumPdf
  const visumSpjData = useMemo(() => {
    return {
      tempatBerangkat: tempatBerangkat || "Sendawar",
      // Jika tujuan kosong, string kosong akan dirender sebagai titik-titik di VisumPdf
      tempatTujuan: tempatTujuan.trim(),
    };
  }, [tempatBerangkat, tempatTujuan]);

  const signerData = useMemo(() => {
    if (!selectedPegawai) return null;
    return {
      nama: selectedPegawai.nama,
      nip: selectedPegawai.nip || null,
      jabatan: selectedPegawai.jabatan || null,
      jabatanTampil: selectedPegawai.jabatan || null,
    };
  }, [selectedPegawai]);

  return (
    <>
      {!hideTrigger && (
        customTrigger ? (
          <span onClick={() => setOpen(true)} className="inline-flex">
            {customTrigger}
          </span>
        ) : (
          <Button variant="outline" size="sm" type="button" onClick={() => setOpen(true)}>
            <FileText className="size-3.5 text-primary" />
            Visum Cepat
          </Button>
        )
      )}

      <BaseModal
        open={open}
        onOpenChange={setOpen}
        title="Cetak Visum Cepat"
        description="Pratinjau langsung & cetak lembar visum tanpa membuat transaksi SPJ."
        size="full"
        noPadding
        disableMobileDrawer
        bodyClassName="flex flex-col lg:flex-row min-h-0 overflow-y-auto lg:overflow-hidden bg-muted/30"
      >
        {/* Panel Kiri: Konfigurasi Cetak */}
        <div className="w-full lg:w-[340px] bg-card border-b lg:border-b-0 lg:border-r border-border/60 flex flex-col p-3 lg:p-4 space-y-2.5 lg:space-y-4 lg:overflow-y-auto shrink-0">
          {/* Lokasi Berangkat & Tujuan */}
          <div className="grid grid-cols-2 lg:grid-cols-1 gap-2.5 lg:gap-4">
            <div className="space-y-1">
              <Label className="text-[11px] lg:text-xs font-medium text-foreground flex items-center gap-1">
                <MapPin className="size-3 text-muted-foreground shrink-0" />
                <span className="truncate">Berangkat</span>
              </Label>
              <Input
                value={tempatBerangkat}
                onChange={(e) => setTempatBerangkat(e.target.value)}
                placeholder="Sendawar"
                className="h-8 lg:h-9 text-xs lg:text-sm"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-[11px] lg:text-xs font-medium text-foreground flex items-center gap-1">
                <MapPin className="size-3 text-primary shrink-0" />
                <span className="truncate">Tujuan (Opsional)</span>
              </Label>
              <Input
                value={tempatTujuan}
                onChange={(e) => setTempatTujuan(e.target.value)}
                placeholder="Kosong = titik-titik"
                className="h-8 lg:h-9 text-xs lg:text-sm"
              />
              <p className="hidden lg:block text-[11px] text-muted-foreground leading-snug">
                {tempatTujuan.trim()
                  ? "Tujuan akan tercetak di lembar visum."
                  : "Dikosongkan: mencetak titik-titik untuk ditulis manual."}
              </p>
            </div>
          </div>

          {/* Pejabat Penandatangan */}
          <div className="space-y-1">
            <Label className="text-[11px] lg:text-xs font-medium text-foreground flex items-center gap-1">
              <UserCheck className="size-3 text-emerald-600 shrink-0" />
              Pejabat Penandatangan
            </Label>
            <Combobox
              options={pegawaiOptions}
              value={effectivePegawaiId}
              onChange={setSelectedPegawaiId}
              placeholder="Pilih Pejabat Penandatangan..."
              emptyText="Pegawai internal tidak ditemukan."
            />
            {selectedPegawai && (
              <div className="hidden lg:block p-2.5 rounded-lg bg-muted/40 border border-border/50 text-[11px] space-y-0.5">
                <div className="font-semibold text-foreground">{selectedPegawai.nama}</div>
                <div className="text-muted-foreground tabular-nums">NIP: {selectedPegawai.nip || "-"}</div>
                <div className="text-muted-foreground text-[10px]">{selectedPegawai.jabatan || "-"}</div>
              </div>
            )}
          </div>

          {/* Jumlah Kolom Kotak Visum */}
          <div className="flex items-center justify-between lg:flex-col lg:items-start gap-2">
            <Label className="text-[11px] lg:text-xs font-medium text-foreground flex items-center gap-1">
              <LayoutGrid className="size-3 text-muted-foreground shrink-0" />
              Jumlah Kotak Visum
            </Label>
            <div className="flex items-center gap-2">
              <Input
                type="number"
                min={1}
                max={6}
                value={stageCount}
                onChange={(e) => setStageCount(Math.min(6, Math.max(1, Number(e.target.value) || 1)))}
                className="w-16 lg:w-20 h-8 lg:h-9 text-xs lg:text-sm text-center tabular-nums"
              />
              <span className="text-[11px] lg:text-xs text-muted-foreground">kotak (Bawaan: 3)</span>
            </div>
            <p className="hidden lg:block text-[11px] text-muted-foreground">
              Jumlah tempat persinggahan yang distempel pada lembar cetak.
            </p>
          </div>

          <div className="hidden lg:flex pt-3 border-t border-border/60 items-center gap-2 text-[11px] text-muted-foreground">
            <Printer className="size-3.5 shrink-0" />
            <span>Gunakan menu cetak atau unduh langsung di area pratinjau.</span>
          </div>
        </div>

        {/* Panel Kanan: PDF Live Preview */}
        <div className="h-[460px] lg:h-full lg:flex-1 shrink-0 lg:shrink bg-slate-700 flex flex-col relative overflow-hidden">
          {open && (
            <PDFViewer
              key={`${tempatBerangkat}-${tempatTujuan}-${stageCount}-${effectivePegawaiId}`}
              width="100%"
              height="100%"
              className="border-none w-full h-full flex-1"
            >
              <VisumPdf
                spj={visumSpjData}
                stageCount={stageCount}
                signer={signerData}
              />
            </PDFViewer>
          )}
        </div>
      </BaseModal>
    </>
  );
}
