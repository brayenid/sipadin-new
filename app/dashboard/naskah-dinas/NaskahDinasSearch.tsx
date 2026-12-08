"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useCallback, useState, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { CompactSelect } from "@/components/shared";
import { Search } from "lucide-react";

const JENIS_OPTIONS = [
  { value: "all", label: "Semua Jenis" },
  { value: "SURAT_UMUM", label: "Surat Umum" },
  { value: "SURAT_EDARAN_SEKDA", label: "Surat Edaran Sekda" },
  { value: "SURAT_EDARAN_BUPATI", label: "Surat Edaran Bupati" },
  { value: "SURAT_TUGAS", label: "Surat Tugas" },
  { value: "SURAT_PERINTAH", label: "Surat Perintah" },
  { value: "TELAAHAN_STAF", label: "Telaahan Staf" },
];

export default function NaskahDinasSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [query, setQuery] = useState(searchParams.get("q") || "");
  const [jenis, setJenis] = useState(searchParams.get("jenis") || "all");

  const createQueryString = useCallback(
    (name: string, value: string) => {
      const params = new URLSearchParams(searchParams.toString());
      if (value && value !== "all") {
        params.set(name, value);
      } else {
        params.delete(name);
      }
      params.delete("page");
      return params.toString();
    },
    [searchParams]
  );

  useEffect(() => {
    const currentQ = searchParams.get("q") || "";
    if (query === currentQ) return;

    const timer = setTimeout(() => {
      const newQuery = createQueryString("q", query);
      router.push(newQuery ? `${pathname}?${newQuery}` : pathname);
    }, 400);

    return () => clearTimeout(timer);
  }, [query, pathname, router, createQueryString, searchParams]);

  const handleJenisChange = (val: string) => {
    setJenis(val);
    const newQuery = createQueryString("jenis", val);
    router.push(newQuery ? `${pathname}?${newQuery}` : pathname);
  };

  return (
    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <Input
          type="text"
          placeholder="Cari perihal, nomor, atau agenda..."
          className="pl-9 h-9 bg-white"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <CompactSelect
        value={jenis}
        onChange={(e) => handleJenisChange(e.target.value)}
        options={JENIS_OPTIONS}
        className="w-full sm:w-52 bg-white"
        aria-label="Filter jenis naskah"
      />
    </div>
  );
}
