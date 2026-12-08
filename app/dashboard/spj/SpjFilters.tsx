"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, useEffect, useTransition } from "react";
import { useDebounce } from "use-debounce";
import { FilterToolbar } from "@/components/shared";

export default function SpjFilters() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [debouncedSearch] = useDebounce(search, 400);
  const [jenis, setJenis] = useState(searchParams.get("jenis") || "");

  useEffect(() => {
    const currentSearch = searchParams.get("search") || "";
    const currentJenis = searchParams.get("jenis") || "";

    if (debouncedSearch === currentSearch && jenis === currentJenis) {
      return;
    }

    startTransition(() => {
      const params = new URLSearchParams(searchParams.toString());

      if (debouncedSearch) {
        params.set("search", debouncedSearch);
      } else {
        params.delete("search");
      }

      if (jenis) {
        params.set("jenis", jenis);
      } else {
        params.delete("jenis");
      }

      params.set("page", "1");
      router.push(`/dashboard/spj?${params.toString()}`);
    });
  }, [debouncedSearch, jenis, router, searchParams]);

  const activeFilterCount = jenis ? 1 : 0;

  return (
    <FilterToolbar
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Cari perihal, sumber dana, vendor..."
      activeFilterCount={activeFilterCount}
      onResetFilters={() => setJenis("")}
      filters={
        <select
          value={jenis}
          onChange={(e) => setJenis(e.target.value)}
          aria-label="Filter Jenis SPJ"
          className="flex h-9 w-full md:w-48 rounded-lg border border-input bg-card px-3 py-1.5 text-[13px] text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 focus-visible:border-ring transition-colors"
        >
          <option value="">Semua Jenis SPJ</option>
          <option value="PERJADIN">Perjalanan Dinas</option>
          <option value="MAKAN_MINUM">Makan/Minum &amp; ATK</option>
          <option value="HONORARIUM">Honorarium</option>
        </select>
      }
      endContent={
        isPending ? (
          <span className="text-xs text-muted-foreground animate-pulse">
            Memuat...
          </span>
        ) : undefined
      }
    />
  );
}
