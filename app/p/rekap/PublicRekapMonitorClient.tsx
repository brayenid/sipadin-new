"use client";

import React, { useState, useMemo, useEffect, useCallback, useRef } from "react";
import dynamic from "next/dynamic";
import {
  buildGrafisData,
  type GrafisInput,
} from "@/app/dashboard/presensi/rekap/grafis/buildGrafisData";
import { getPublicRekapMonitorData } from "@/app/actions/absensi";
import type { MonitorGpsPoint, MonitorGpsVenue } from "./MonitorGpsMap";

const MonitorGpsMap = dynamic(() => import("./MonitorGpsMap"), {
  ssr: false,
  loading: () => (
    <section className="bg-white dark:bg-zinc-900 rounded-lg border border-slate-300 dark:border-zinc-800 shadow-2xs p-6 text-center text-xs font-semibold text-slate-500 dark:text-zinc-400">
      Memuat peta sebaran titik GPS...
    </section>
  ),
});
import {
  RotateCcw,
  Maximize2,
  Minimize2,
  Search,
  Sun,
  Moon,
  Monitor,
  X,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ChevronDown,
  ChevronUp,
  MapPin,
  Clock,
  SlidersHorizontal,
  Copy,
  Check,
} from "lucide-react";
import { formatWita } from "@/lib/date-utils";

export interface KegiatanPesertaItem {
  id: string;
  nama: string;
  nip?: string | null;
  jabatan: string;
  instansi: string;
  eselon?: string | null;
  status: string;
  keterangan?: string | null;
  namaPerwakilan?: string | null;
  jabatanPerwakilan?: string | null;
  waktuInput?: Date | string | null;
  lokasiText?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  distanceMeters?: number | null;
  isInsideRadius?: boolean | null;
  isNonUndangan: boolean;
}

export interface KegiatanSessionItem {
  id: string;
  agendaId: string;
  namaKegiatan: string;
  tanggal: Date | string;
  waktu?: string | null;
  tempat?: string | null;
  kategori?: string | null;
  targetLatitude?: number | null;
  targetLongitude?: number | null;
  radiusMeter?: number | null;
  isRecurring: boolean;
  isCancelledSession?: boolean;
  cancelReason?: string | null;
  peserta: KegiatanPesertaItem[];
}

export type MonitorRekapData = GrafisInput & {
  kegiatanList?: KegiatanSessionItem[];
};

interface PublicRekapMonitorClientProps {
  token: string;
  initialConfig: {
    title?: string | null;
    teamName: string;
    startDate: string;
    endDate: string;
    kategoriAgenda: string;
    selectedUnits: string[];
    onlyInvited: boolean;
    createdAt: Date | string;
  };
  initialRekapData: MonitorRekapData;
}

type ThemeMode = "light" | "dark" | "system";
type SortDir = "asc" | "desc";
type OpdShortcut = "NONE" | "TERAJIN" | "JARANG" | "NOL";
type PegawaiShortcut = "NONE" | "TERAJIN" | "JARANG" | "TIDAK_PERNAH";

type OpdSortKey =
  | "instansi"
  | "hadir"
  | "mewakili"
  | "izin"
  | "tidakHadir"
  | "hadirLuarRadius"
  | "totalHadir";

type PegawaiSortKey =
  | "nama"
  | "instansi"
  | "eselon"
  | "hadir"
  | "mewakili"
  | "hadirTotal"
  | "tidakHadir"
  | "hadirLuarRadius";

type KegiatanSortKey =
  | "tanggal"
  | "namaKegiatan"
  | "hadir"
  | "mewakili"
  | "izin"
  | "tidakHadir"
  | "luarTitik"
  | "totalHadir";

type PesertaSortKey = "nama" | "instansi" | "eselon" | "status" | "waktuInput";

function SortHeaderButton({
  label,
  active,
  dir,
  align = "left",
  onClick,
}: {
  label: string;
  active: boolean;
  dir: SortDir;
  align?: "left" | "center" | "right";
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1 font-bold uppercase tracking-wider hover:text-slate-950 dark:hover:text-white transition-colors select-none ${
        align === "right"
          ? "justify-end w-full"
          : align === "center"
          ? "justify-center w-full"
          : "justify-start"
      } ${active ? "text-slate-950 dark:text-white" : "text-slate-700 dark:text-zinc-300"}`}
    >
      <span>{label}</span>
      {active ? (
        dir === "asc" ? (
          <ArrowUp className="w-3 h-3 shrink-0" />
        ) : (
          <ArrowDown className="w-3 h-3 shrink-0" />
        )
      ) : (
        <ArrowUpDown className="w-3 h-3 shrink-0 opacity-45" />
      )}
    </button>
  );
}

const ALL_MONTH_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];

export default function PublicRekapMonitorClient({
  token,
  initialConfig,
  initialRekapData,
}: PublicRekapMonitorClientProps) {
  const [rekapData, setRekapData] = useState<MonitorRekapData>(initialRekapData);
  const [config, setConfig] = useState(initialConfig);
  const [lastRefreshed, setLastRefreshed] = useState<Date | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Default Auto-Refresh: OFF (false)
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Theme State: default "light", supports "light" | "dark" | "system"
  const [themeMode, setThemeMode] = useState<ThemeMode>("light");
  const [resolvedDark, setResolvedDark] = useState(false);

  const STORAGE_KEY = `sipadin_monitor_pref_v2_${token}`;
  const THEME_KEY = `sipadin_monitor_theme`;

  // Filter Checkbox OPD
  const [opdFilters, setOpdFilters] = useState({
    hasHadirOnly: false,
    zeroOnly: false,
    hasAlpaOnly: false,
    hasLuarTitikOnly: false,
  });

  // Filter Checkbox Jabatan / Individu
  const [pegawaiFilters, setPegawaiFilters] = useState({
    alpaOnly: false,
    luarTitikOnly: false,
    eselon2: true,
    eselon3: true,
    nonEselon: true,
  });

  // Filter Checkbox Daftar Kegiatan
  const [kegiatanFilters, setKegiatanFilters] = useState({
    adaAlpa: false,
    belowAverage: false,
    adaLuarTitik: false,
    expandAll: false,
  });

  // Filter Status Peserta di dalam rincian kegiatan
  const [pesertaStatusFilter, setPesertaStatusFilter] = useState<
    "ALL" | "HADIR" | "MEWAKILI" | "IZIN" | "TIDAK_HADIR"
  >("ALL");

  // Sort States untuk setiap tabel data
  const [opdSort, setOpdSort] = useState<{ key: OpdSortKey; dir: SortDir }>({
    key: "totalHadir",
    dir: "desc",
  });
  const [pegawaiSort, setPegawaiSort] = useState<{ key: PegawaiSortKey; dir: SortDir }>({
    key: "hadirTotal",
    dir: "desc",
  });
  const [kegiatanSort, setKegiatanSort] = useState<{ key: KegiatanSortKey; dir: SortDir }>({
    key: "tanggal",
    dir: "desc",
  });
  const [pesertaSort, setPesertaSort] = useState<{ key: PesertaSortKey; dir: SortDir }>({
    key: "status",
    dir: "asc",
  });

  // Shortcut Filter States
  const [opdShortcut, setOpdShortcut] = useState<OpdShortcut>("NONE");
  const [pegawaiShortcut, setPegawaiShortcut] = useState<PegawaiShortcut>("NONE");
  const [openFilterMenu, setOpenFilterMenu] = useState<"opd" | "pegawai" | "kegiatan" | null>(null);

  const [opdSearch, setOpdSearch] = useState("");
  const [pegawaiSearch, setPegawaiSearch] = useState("");
  const [kegiatanSearch, setKegiatanSearch] = useState("");
  const [expandedKegiatanIds, setExpandedKegiatanIds] = useState<Record<string, boolean>>({});

  // Batas render awal tabel agar DOM tetap ringan saat data banyak
  const [opdLimit, setOpdLimit] = useState(30);
  const [pegawaiLimit, setPegawaiLimit] = useState(30);
  const [kegiatanLimit, setKegiatanLimit] = useState(20);

  // Lazy-mount peta GPS saat masuk viewport
  const [shouldRenderMap, setShouldRenderMap] = useState(false);
  const mapContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (shouldRenderMap) return;
    const el = mapContainerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setShouldRenderMap(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldRenderMap(true);
          observer.disconnect();
        }
      },
      { rootMargin: "200px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [shouldRenderMap]);

  // Tutup dropdown filter saat klik di luar
  useEffect(() => {
    if (!openFilterMenu) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && target.closest("[data-filter-dropdown]")) return;
      setOpenFilterMenu(null);
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [openFilterMenu]);

  const persistPreferences = useCallback(
    (patch: Record<string, any>) => {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        const prev = raw ? JSON.parse(raw) : {};
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...prev, ...patch }));
      } catch {}
    },
    [STORAGE_KEY]
  );

  // Load Theme & Filter State dari localStorage saat mount
  useEffect(() => {
    setLastRefreshed(new Date());
    try {
      const savedTheme = localStorage.getItem(THEME_KEY) as ThemeMode | null;
      if (savedTheme === "light" || savedTheme === "dark" || savedTheme === "system") {
        setThemeMode(savedTheme);
      }

      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.opdFilters) setOpdFilters(parsed.opdFilters);
        if (parsed.pegawaiFilters) setPegawaiFilters(parsed.pegawaiFilters);
        if (parsed.kegiatanFilters) setKegiatanFilters(parsed.kegiatanFilters);
        if (parsed.opdShortcut) setOpdShortcut(parsed.opdShortcut);
        if (parsed.pegawaiShortcut) setPegawaiShortcut(parsed.pegawaiShortcut);
        if (parsed.opdSort) setOpdSort(parsed.opdSort);
        if (parsed.pegawaiSort) setPegawaiSort(parsed.pegawaiSort);
        if (parsed.kegiatanSort) setKegiatanSort(parsed.kegiatanSort);
        if (parsed.pesertaSort) setPesertaSort(parsed.pesertaSort);
        if (typeof parsed.autoRefresh === "boolean") setAutoRefresh(parsed.autoRefresh);
      }
    } catch {}
  }, [STORAGE_KEY, THEME_KEY]);

  // Sinkronisasi resolvedDark untuk mode "light" | "dark" | "system"
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const applyTheme = () => {
      const isDark = themeMode === "dark" || (themeMode === "system" && media.matches);
      setResolvedDark(isDark);
    };
    applyTheme();
    media.addEventListener("change", applyTheme);
    return () => media.removeEventListener("change", applyTheme);
  }, [themeMode]);

  const handleSetTheme = (mode: ThemeMode) => {
    setThemeMode(mode);
    try {
      localStorage.setItem(THEME_KEY, mode);
    } catch {}
  };

  const toggleAutoRefresh = () => {
    setAutoRefresh((prev) => {
      const next = !prev;
      persistPreferences({ autoRefresh: next });
      return next;
    });
  };

  const updateOpdFilter = (key: keyof typeof opdFilters, val: boolean) => {
    setOpdFilters((prev) => {
      const next = { ...prev, [key]: val };
      persistPreferences({ opdFilters: next });
      return next;
    });
  };

  const updatePegawaiFilter = (key: keyof typeof pegawaiFilters, val: boolean) => {
    setPegawaiFilters((prev) => {
      const next = { ...prev, [key]: val };
      persistPreferences({ pegawaiFilters: next });
      return next;
    });
  };

  const updateKegiatanFilter = (key: keyof typeof kegiatanFilters, val: boolean) => {
    setKegiatanFilters((prev) => {
      const next = { ...prev, [key]: val };
      persistPreferences({ kegiatanFilters: next });
      return next;
    });
  };

  const handleToggleOpdSort = (key: OpdSortKey) => {
    setOpdSort((prev) => {
      const next: { key: OpdSortKey; dir: SortDir } =
        prev.key === key
          ? { key, dir: prev.dir === "asc" ? "desc" : "asc" }
          : { key, dir: key === "instansi" ? "asc" : "desc" };
      persistPreferences({ opdSort: next });
      return next;
    });
  };

  const handleTogglePegawaiSort = (key: PegawaiSortKey) => {
    setPegawaiSort((prev) => {
      const next: { key: PegawaiSortKey; dir: SortDir } =
        prev.key === key
          ? { key, dir: prev.dir === "asc" ? "desc" : "asc" }
          : { key, dir: key === "nama" || key === "instansi" || key === "eselon" ? "asc" : "desc" };
      persistPreferences({ pegawaiSort: next });
      return next;
    });
  };

  const handleToggleKegiatanSort = (key: KegiatanSortKey) => {
    setKegiatanSort((prev) => {
      const next: { key: KegiatanSortKey; dir: SortDir } =
        prev.key === key
          ? { key, dir: prev.dir === "asc" ? "desc" : "asc" }
          : { key, dir: key === "namaKegiatan" ? "asc" : "desc" };
      persistPreferences({ kegiatanSort: next });
      return next;
    });
  };

  const handleTogglePesertaSort = (key: PesertaSortKey) => {
    setPesertaSort((prev) => {
      const next: { key: PesertaSortKey; dir: SortDir } =
        prev.key === key
          ? { key, dir: prev.dir === "asc" ? "desc" : "asc" }
          : { key, dir: key === "waktuInput" ? "desc" : "asc" };
      persistPreferences({ pesertaSort: next });
      return next;
    });
  };

  const toggleOpdShortcut = (val: Exclude<OpdShortcut, "NONE">) => {
    setOpdShortcut((prev) => {
      const next: OpdShortcut = prev === val ? "NONE" : val;
      persistPreferences({ opdShortcut: next });
      return next;
    });
  };

  const togglePegawaiShortcut = (val: Exclude<PegawaiShortcut, "NONE">) => {
    setPegawaiShortcut((prev) => {
      const next: PegawaiShortcut = prev === val ? "NONE" : val;
      persistPreferences({ pegawaiShortcut: next });
      return next;
    });
  };

  const resetAllFilters = () => {
    const defaultOpd = {
      hasHadirOnly: false,
      zeroOnly: false,
      hasAlpaOnly: false,
      hasLuarTitikOnly: false,
    };
    const defaultPeg = {
      alpaOnly: false,
      luarTitikOnly: false,
      eselon2: true,
      eselon3: true,
      nonEselon: true,
    };
    const defaultKeg = {
      adaAlpa: false,
      belowAverage: false,
      adaLuarTitik: false,
      expandAll: false,
    };
    setOpdFilters(defaultOpd);
    setPegawaiFilters(defaultPeg);
    setKegiatanFilters(defaultKeg);
    setOpdShortcut("NONE");
    setPegawaiShortcut("NONE");
    setPesertaStatusFilter("ALL");
    setOpdSearch("");
    setPegawaiSearch("");
    setKegiatanSearch("");
    persistPreferences({
      opdFilters: defaultOpd,
      pegawaiFilters: defaultPeg,
      kegiatanFilters: defaultKeg,
      opdShortcut: "NONE",
      pegawaiShortcut: "NONE",
    });
  };

  const grafis = useMemo(() => {
    return buildGrafisData(rekapData, {
      onlyInvited: config.onlyInvited,
      selectedUnits:
        config.selectedUnits && config.selectedUnits.length > 0 ? config.selectedUnits : null,
    });
  }, [rekapData, config]);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const res = await getPublicRekapMonitorData(token);
      setRekapData(res.rekapData);
      setConfig(res.config);
      setLastRefreshed(new Date());
    } catch (err) {
      console.error("Gagal memperbarui data monitor:", err);
    } finally {
      setIsRefreshing(false);
    }
  }, [token]);

  // Auto-refresh interval tiap 20 detik jika diaktifkan
  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      handleRefresh();
    }, 20000);
    return () => clearInterval(interval);
  }, [autoRefresh, handleRefresh]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement
        .requestFullscreen()
        .then(() => setIsFullscreen(true))
        .catch(() => {});
    } else {
      document
        .exitFullscreen()
        .then(() => setIsFullscreen(false))
        .catch(() => {});
    }
  };

  // Base daftar kegiatan terfilter unit & onlyInvited untuk perhitungan metrik headcount
  const baseKegiatanList = useMemo(() => {
    const rawList = rekapData.kegiatanList || [];
    const unitSet =
      config.selectedUnits && config.selectedUnits.length > 0
        ? new Set(config.selectedUnits)
        : null;

    return rawList
      .map((keg) => {
        let peserta = keg.peserta || [];
        if (unitSet) {
          peserta = peserta.filter((p) => unitSet.has(p.instansi));
        }
        if (config.onlyInvited) {
          peserta = peserta.filter((p) => !p.isNonUndangan);
        }

        let hadir = 0;
        let mewakili = 0;
        let izin = 0;
        let tidakHadir = 0;
        let luarTitik = 0;

        for (const p of peserta) {
          if (p.status === "HADIR") {
            hadir += 1;
            if (p.isInsideRadius === false) luarTitik += 1;
          } else if (p.status === "MEWAKILI") {
            mewakili += 1;
          } else if (p.status === "IZIN") {
            izin += 1;
          } else {
            tidakHadir += 1;
          }
        }

        const totalHadir = hadir + mewakili;

        return {
          ...keg,
          peserta,
          hadir,
          mewakili,
          izin,
          tidakHadir,
          luarTitik,
          totalHadir,
        };
      })
      .filter((keg) => !unitSet || keg.peserta.length > 0);
  }, [rekapData.kegiatanList, config.selectedUnits, config.onlyInvited]);

  // Statistik "Berapa orang yang hadir tiap acara" & "Umumnya berapa yang hadir" (berbasis Median & IQR)
  const attendancePerEventStats = useMemo(() => {
    const counts = baseKegiatanList.map((k) => k.totalHadir).sort((a, b) => a - b);
    const totalEvents = counts.length;
    if (totalEvents === 0) {
      return {
        avgHadir: 0,
        medianHadir: 0,
        q1Hadir: 0,
        q3Hadir: 0,
        minHadir: 0,
        maxHadir: 0,
      };
    }

    const getPercentile = (sorted: number[], p: number) => {
      if (sorted.length === 1) return sorted[0];
      const idx = (sorted.length - 1) * p;
      const lo = Math.floor(idx);
      const hi = Math.ceil(idx);
      if (lo === hi) return sorted[lo];
      return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
    };

    const sum = counts.reduce((acc, v) => acc + v, 0);
    const avgHadir = Math.round((sum / totalEvents) * 10) / 10;
    const medianHadir = Math.round(getPercentile(counts, 0.5) * 10) / 10;
    const q1Hadir = Math.round(getPercentile(counts, 0.25));
    const q3Hadir = Math.round(getPercentile(counts, 0.75));

    return {
      avgHadir,
      medianHadir,
      q1Hadir,
      q3Hadir,
      minHadir: counts[0],
      maxHadir: counts[totalEvents - 1],
    };
  }, [baseKegiatanList]);

  // Hitung metrik KPI OPD Aktif Hadir & Belum Hadir
  const opdAttendanceStats = useMemo(() => {
    const unitSet =
      config.selectedUnits && config.selectedUnits.length > 0
        ? new Set(config.selectedUnits)
        : null;

    const opds = (rekapData.opdSummary || []).filter(
      (o) => !unitSet || unitSet.has(o.instansi)
    );

    const opdAktifCount = opds.filter((o) => o.hadir + o.mewakili > 0).length;
    const opdZeroCount = opds.filter((o) => o.hadir + o.mewakili === 0).length;

    return {
      opdAktifCount,
      opdZeroCount,
    };
  }, [rekapData, config.selectedUnits]);

  // Matriks 12 Bulan Utuh (Jan - Des): Median Hadir per Acara tiap bulan
  const fullYearMonths = useMemo(() => {
    const yearStr = config.startDate ? config.startDate.slice(0, 4) : String(new Date().getFullYear());
    const map = new Map<string, number[]>();

    for (const keg of baseKegiatanList) {
      const d = new Date(keg.tanggal);
      if (Number.isNaN(d.getTime())) continue;
      const mKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const arr = map.get(mKey) || [];
      arr.push(keg.totalHadir);
      map.set(mKey, arr);
    }

    return ALL_MONTH_SHORT.map((label, idx) => {
      const mKey = `${yearStr}-${String(idx + 1).padStart(2, "0")}`;
      const counts = (map.get(mKey) || []).sort((a, b) => a - b);
      const jumlahAcara = counts.length;
      const totalHadir = counts.reduce((acc, v) => acc + v, 0);
      const avgHadir = jumlahAcara > 0 ? Math.round(totalHadir / jumlahAcara) : 0;
      const mid = Math.floor(jumlahAcara / 2);
      const medianHadir =
        jumlahAcara === 0
          ? 0
          : jumlahAcara % 2 === 0
          ? Math.round((counts[mid - 1] + counts[mid]) / 2)
          : counts[mid];

      return {
        key: mKey,
        label,
        medianHadir,
        avgHadir,
        totalHadir,
        jumlahAcara,
      };
    });
  }, [baseKegiatanList, config.startDate]);

  // Filter Tabel OPD
  const filteredOpdList = useMemo(() => {
    let list = [...(rekapData.opdSummary || [])];
    if (config.selectedUnits && config.selectedUnits.length > 0) {
      const set = new Set(config.selectedUnits);
      list = list.filter((o) => set.has(o.instansi));
    }
    if (opdSearch.trim()) {
      const q = opdSearch.toLowerCase();
      list = list.filter((o) => o.instansi.toLowerCase().includes(q));
    }

    if (opdFilters.hasHadirOnly) {
      list = list.filter((o) => o.hadir + o.mewakili > 0);
    }
    if (opdFilters.zeroOnly) {
      list = list.filter((o) => o.hadir + o.mewakili === 0);
    }
    if (opdFilters.hasAlpaOnly) {
      list = list.filter((o) => o.tidakHadir > 0);
    }
    if (opdFilters.hasLuarTitikOnly) {
      list = list.filter((o) => (o.hadirLuarRadius || 0) > 0);
    }

    if (opdShortcut === "TERAJIN") {
      list = list.filter((o) => o.hadir + o.mewakili > 0);
    } else if (opdShortcut === "JARANG") {
      list = list.filter((o) => o.hadir + o.mewakili > 0);
    } else if (opdShortcut === "NOL") {
      list = list.filter((o) => o.hadir + o.mewakili === 0);
    }

    list.sort((a, b) => {
      const aTotalHadir = a.hadir + a.mewakili;
      const bTotalHadir = b.hadir + b.mewakili;

      if (opdShortcut === "TERAJIN") {
        return (
          bTotalHadir - aTotalHadir ||
          b.hadir - a.hadir ||
          a.tidakHadir - b.tidakHadir ||
          a.instansi.localeCompare(b.instansi, "id")
        );
      }
      if (opdShortcut === "JARANG") {
        return (
          aTotalHadir - bTotalHadir ||
          b.tidakHadir - a.tidakHadir ||
          a.instansi.localeCompare(b.instansi, "id")
        );
      }
      if (opdShortcut === "NOL") {
        return b.tidakHadir - a.tidakHadir || a.instansi.localeCompare(b.instansi, "id");
      }

      const m = opdSort.dir === "asc" ? 1 : -1;
      switch (opdSort.key) {
        case "instansi":
          return m * a.instansi.localeCompare(b.instansi, "id");
        case "hadir":
          return m * (a.hadir - b.hadir);
        case "mewakili":
          return m * (a.mewakili - b.mewakili);
        case "izin":
          return m * (a.izin - b.izin);
        case "tidakHadir":
          return m * (a.tidakHadir - b.tidakHadir);
        case "hadirLuarRadius":
          return m * ((a.hadirLuarRadius || 0) - (b.hadirLuarRadius || 0));
        case "totalHadir":
        default:
          return m * (aTotalHadir - bTotalHadir) || b.hadir - a.hadir;
      }
    });
    return list;
  }, [rekapData.opdSummary, config.selectedUnits, opdSearch, opdFilters, opdShortcut, opdSort]);

  // Filter Tabel Pegawai & Jabatan
  const filteredPegawaiList = useMemo(() => {
    let list = [...(rekapData.pegawaiSummary || [])];
    if (config.selectedUnits && config.selectedUnits.length > 0) {
      const set = new Set(config.selectedUnits);
      list = list.filter((p) => set.has(p.instansi));
    }

    if (pegawaiSearch.trim()) {
      const q = pegawaiSearch.toLowerCase();
      list = list.filter(
        (p) =>
          p.nama.toLowerCase().includes(q) ||
          p.instansi.toLowerCase().includes(q) ||
          (p.jabatan && p.jabatan.toLowerCase().includes(q))
      );
    }

    list = list.filter((p) => {
      const e = (p.eselon || "").toUpperCase();
      const isEselon2 = e.includes("II");
      const isEselon3 = e.includes("III");
      const isNon = !isEselon2 && !isEselon3;

      if (isEselon2 && !pegawaiFilters.eselon2) return false;
      if (isEselon3 && !pegawaiFilters.eselon3) return false;
      if (isNon && !pegawaiFilters.nonEselon) return false;
      return true;
    });

    if (pegawaiFilters.alpaOnly) {
      list = list.filter((p) => (p.tidakHadir || 0) > 0);
    }
    if (pegawaiFilters.luarTitikOnly) {
      list = list.filter((p) => (p.hadirLuarRadius || 0) > 0);
    }

    if (pegawaiShortcut === "TERAJIN") {
      list = list.filter((p) => p.hadir + p.mewakili > 0);
    } else if (pegawaiShortcut === "JARANG") {
      list = list.filter((p) => p.hadir + p.mewakili > 0);
    } else if (pegawaiShortcut === "TIDAK_PERNAH") {
      list = list.filter((p) => p.hadir + p.mewakili === 0);
    }

    list.sort((a, b) => {
      const aHadir = a.hadir + a.mewakili;
      const bHadir = b.hadir + b.mewakili;

      if (pegawaiShortcut === "TERAJIN") {
        return (
          bHadir - aHadir ||
          b.hadir - a.hadir ||
          (a.tidakHadir || 0) - (b.tidakHadir || 0) ||
          a.nama.localeCompare(b.nama, "id")
        );
      }
      if (pegawaiShortcut === "JARANG") {
        return (
          aHadir - bHadir ||
          (b.tidakHadir || 0) - (a.tidakHadir || 0) ||
          a.nama.localeCompare(b.nama, "id")
        );
      }
      if (pegawaiShortcut === "TIDAK_PERNAH") {
        return (
          (b.tidakHadir || 0) - (a.tidakHadir || 0) ||
          a.nama.localeCompare(b.nama, "id")
        );
      }

      const m = pegawaiSort.dir === "asc" ? 1 : -1;
      switch (pegawaiSort.key) {
        case "nama":
          return m * a.nama.localeCompare(b.nama, "id");
        case "instansi":
          return m * a.instansi.localeCompare(b.instansi, "id");
        case "eselon":
          return m * (a.eselon || "ZZZ").localeCompare(b.eselon || "ZZZ", "id");
        case "hadir":
          return m * (a.hadir - b.hadir);
        case "mewakili":
          return m * (a.mewakili - b.mewakili);
        case "hadirLuarRadius":
          return m * ((a.hadirLuarRadius || 0) - (b.hadirLuarRadius || 0));
        case "tidakHadir":
          return m * ((a.tidakHadir || 0) - (b.tidakHadir || 0));
        case "hadirTotal":
        default:
          return m * (aHadir - bHadir) || b.hadir - a.hadir;
      }
    });
    return list;
  }, [
    rekapData.pegawaiSummary,
    config.selectedUnits,
    pegawaiSearch,
    pegawaiFilters,
    pegawaiShortcut,
    pegawaiSort,
  ]);

  // Pengolahan & Filter Daftar Kegiatan Beserta Kehadiran Lengkap
  const filteredKegiatanList = useMemo(() => {
    let enriched = [...baseKegiatanList];

    if (kegiatanSearch.trim()) {
      const q = kegiatanSearch.toLowerCase();
      enriched = enriched.filter(
        (k) =>
          k.namaKegiatan.toLowerCase().includes(q) ||
          (k.tempat && k.tempat.toLowerCase().includes(q)) ||
          k.peserta.some(
            (p) =>
              p.nama.toLowerCase().includes(q) ||
              p.instansi.toLowerCase().includes(q) ||
              p.jabatan.toLowerCase().includes(q)
          )
      );
    }

    if (kegiatanFilters.adaAlpa) {
      enriched = enriched.filter((k) => k.tidakHadir > 0);
    }
    if (kegiatanFilters.belowAverage) {
      enriched = enriched.filter((k) => k.totalHadir < attendancePerEventStats.medianHadir);
    }
    if (kegiatanFilters.adaLuarTitik) {
      enriched = enriched.filter((k) => k.luarTitik > 0);
    }

    enriched.sort((a, b) => {
      const m = kegiatanSort.dir === "asc" ? 1 : -1;
      switch (kegiatanSort.key) {
        case "namaKegiatan":
          return m * a.namaKegiatan.localeCompare(b.namaKegiatan, "id");
        case "hadir":
          return m * (a.hadir - b.hadir);
        case "mewakili":
          return m * (a.mewakili - b.mewakili);
        case "izin":
          return m * (a.izin - b.izin);
        case "tidakHadir":
          return m * (a.tidakHadir - b.tidakHadir);
        case "luarTitik":
          return m * (a.luarTitik - b.luarTitik);
        case "totalHadir":
          return m * (a.totalHadir - b.totalHadir);
        case "tanggal":
        default:
          return m * (new Date(a.tanggal).getTime() - new Date(b.tanggal).getTime());
      }
    });

    return enriched;
  }, [
    baseKegiatanList,
    attendancePerEventStats.medianHadir,
    kegiatanSearch,
    kegiatanFilters,
    kegiatanSort,
  ]);

  const sortPesertaList = useCallback(
    (list: KegiatanPesertaItem[]) => {
      const statusRank: Record<string, number> = {
        TIDAK_HADIR: 0,
        IZIN: 1,
        MEWAKILI: 2,
        HADIR: 3,
      };
      let filtered =
        pesertaStatusFilter === "ALL"
          ? [...list]
          : list.filter((p) => p.status === pesertaStatusFilter);

      if (kegiatanSearch.trim()) {
        const q = kegiatanSearch.toLowerCase();
        // Jika query cocok nama/OPD peserta, prioritaskan tampilkan yang relevan atau tampilkan semua jika query hanya cocok nama kegiatan
        const anyParticipantMatch = filtered.some(
          (p) =>
            p.nama.toLowerCase().includes(q) ||
            p.instansi.toLowerCase().includes(q) ||
            p.jabatan.toLowerCase().includes(q)
        );
        if (anyParticipantMatch) {
          filtered = filtered.filter(
            (p) =>
              p.nama.toLowerCase().includes(q) ||
              p.instansi.toLowerCase().includes(q) ||
              p.jabatan.toLowerCase().includes(q)
          );
        }
      }

      filtered.sort((a, b) => {
        const m = pesertaSort.dir === "asc" ? 1 : -1;
        switch (pesertaSort.key) {
          case "nama":
            return m * a.nama.localeCompare(b.nama, "id");
          case "instansi":
            return m * a.instansi.localeCompare(b.instansi, "id");
          case "eselon":
            return m * (a.eselon || "ZZZ").localeCompare(b.eselon || "ZZZ", "id");
          case "waktuInput": {
            const ta = a.waktuInput ? new Date(a.waktuInput).getTime() : 0;
            const tb = b.waktuInput ? new Date(b.waktuInput).getTime() : 0;
            return m * (ta - tb);
          }
          case "status":
          default:
            return (
              m * ((statusRank[a.status] ?? 9) - (statusRank[b.status] ?? 9)) ||
              a.instansi.localeCompare(b.instansi, "id") ||
              a.nama.localeCompare(b.nama, "id")
            );
        }
      });
      return filtered;
    },
    [pesertaSort, pesertaStatusFilter, kegiatanSearch]
  );

  const toggleKegiatanExpand = (id: string) => {
    setExpandedKegiatanIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Ekstrak titik GPS presensi & titik venue untuk peta Leaflet (hanya saat peta sudah akan ditampilkan)
  const gpsMapData = useMemo(() => {
    if (!shouldRenderMap) return { points: [] as MonitorGpsPoint[], venues: [] as MonitorGpsVenue[] };
    const unitSet =
      config.selectedUnits && config.selectedUnits.length > 0
        ? new Set(config.selectedUnits)
        : null;

    const points: MonitorGpsPoint[] = [];
    const venues: MonitorGpsVenue[] = [];

    for (const keg of rekapData.kegiatanList || []) {
      if (typeof keg.targetLatitude === "number" && typeof keg.targetLongitude === "number") {
        venues.push({
          kegiatanId: keg.id,
          namaKegiatan: keg.namaKegiatan,
          tanggal: keg.tanggal,
          tempat: keg.tempat,
          latitude: keg.targetLatitude,
          longitude: keg.targetLongitude,
          radiusMeter: keg.radiusMeter || 50,
        });
      }

      for (const p of keg.peserta || []) {
        if (unitSet && !unitSet.has(p.instansi)) continue;
        if (config.onlyInvited && p.isNonUndangan) continue;
        if (typeof p.latitude !== "number" || typeof p.longitude !== "number") continue;

        points.push({
          id: `${keg.id}_${p.id}`,
          kegiatanId: keg.id,
          namaKegiatan: keg.namaKegiatan,
          tanggal: keg.tanggal,
          tempat: keg.tempat,
          nama: p.nama,
          jabatan: p.jabatan,
          instansi: p.instansi,
          eselon: p.eselon,
          status: p.status,
          waktuInput: p.waktuInput,
          latitude: p.latitude,
          longitude: p.longitude,
          distanceMeters: p.distanceMeters,
          isInsideRadius: p.isInsideRadius,
        });
      }
    }

    // Urutkan agar titik di luar radius muncul paling atas di daftar peta
    points.sort((a, b) => {
      const aOut = a.isInsideRadius === false ? 0 : 1;
      const bOut = b.isInsideRadius === false ? 0 : 1;
      if (aOut !== bOut) return aOut - bOut;
      const ta = a.waktuInput ? new Date(a.waktuInput).getTime() : 0;
      const tb = b.waktuInput ? new Date(b.waktuInput).getTime() : 0;
      return tb - ta;
    });

    return { points, venues };
  }, [shouldRenderMap, rekapData.kegiatanList, config.selectedUnits, config.onlyInvited]);

  const totalPartisipasi = grafis.status.hadir + grafis.status.mewakili;

  const opdActiveFilterCount =
    Number(opdFilters.hasHadirOnly) +
    Number(opdFilters.zeroOnly) +
    Number(opdFilters.hasAlpaOnly) +
    Number(opdFilters.hasLuarTitikOnly);

  const pegawaiActiveFilterCount =
    Number(pegawaiFilters.alpaOnly) +
    Number(pegawaiFilters.luarTitikOnly) +
    Number(!pegawaiFilters.eselon2) +
    Number(!pegawaiFilters.eselon3) +
    Number(!pegawaiFilters.nonEselon);

  const kegiatanActiveFilterCount =
    Number(kegiatanFilters.adaAlpa) +
    Number(kegiatanFilters.belowAverage) +
    Number(kegiatanFilters.adaLuarTitik) +
    Number(kegiatanFilters.expandAll);

  const isAnyFilterActive =
    opdActiveFilterCount > 0 ||
    pegawaiActiveFilterCount > 0 ||
    kegiatanActiveFilterCount > 0 ||
    opdShortcut !== "NONE" ||
    pegawaiShortcut !== "NONE" ||
    pesertaStatusFilter !== "ALL" ||
    Boolean(opdSearch) ||
    Boolean(pegawaiSearch) ||
    Boolean(kegiatanSearch);

  const [copiedContext, setCopiedContext] = useState(false);

  const handleCopyPromptContext = useCallback(async () => {
    const totalKegiatanCount =
      baseKegiatanList.length > 0 ? baseKegiatanList.length : grafis.kpi.totalAgenda;
    const totalHadirAktual = grafis.status.hadir + grafis.status.mewakili;

    const eselonLines = grafis.eselon
      .filter((es) => es.hadirTotal > 0)
      .map((es) => `- ${es.label}: ${es.hadirTotal.toLocaleString("id-ID")} kehadiran`)
      .join("\n");

    const monthlyLines = fullYearMonths
      .filter((m) => m.jumlahAcara > 0)
      .map(
        (m) =>
          `- ${m.label}: median ${m.medianHadir} org/acara (rata-rata ${m.avgHadir} org, total ${m.totalHadir.toLocaleString("id-ID")} hadir dari ${m.jumlahAcara} acara)`
      )
      .join("\n");

    const topOpdLines = [...filteredOpdList]
      .sort((a, b) => b.hadir + b.mewakili - (a.hadir + a.mewakili))
      .slice(0, 10)
      .map(
        (opd, i) =>
          `${i + 1}. ${opd.instansi}: ${(opd.hadir + opd.mewakili).toLocaleString("id-ID")} hadir (Hadir ${opd.hadir}, Mewakili ${opd.mewakili}, Izin ${opd.izin}${opd.hadirLuarRadius ? `, Luar Titik ${opd.hadirLuarRadius}` : ""})`
      )
      .join("\n");

    const kegiatanLines = [...baseKegiatanList]
      .sort((a, b) => new Date(b.tanggal).getTime() - new Date(a.tanggal).getTime())
      .slice(0, 15)
      .map(
        (k, i) =>
          `${i + 1}. [${formatWita(k.tanggal, "dd MMM yyyy")}] ${k.namaKegiatan}: ${k.totalHadir} org hadir (Hadir ${k.hadir}, Mewakili ${k.mewakili}, Izin ${k.izin}${k.luarTitik > 0 ? `, Luar Titik ${k.luarTitik}` : ""})`
      )
      .join("\n");

    const summaryText = [
      `# KONTEKS DATA KEHADIRAN KEGIATAN`,
      `Judul: ${config.title || "Rekapitulasi Kehadiran Perangkat Daerah"}`,
      `Periode: ${config.startDate} s/d ${config.endDate}`,
      `Catatan Metodologi: Fokus pada kehadiran aktual per kegiatan (data Alpa / Tanpa Keterangan dikecualikan agar metrik tetap akurat dan mudah dibaca).`,
      ``,
      `## 1. Statistik Kehadiran per Kegiatan`,
      `- Total Kegiatan: ${totalKegiatanCount.toLocaleString("id-ID")} acara`,
      `- Median Kehadiran per Kegiatan: ${attendancePerEventStats.medianHadir.toLocaleString("id-ID")} orang/acara`,
      `- Rentang Tipikal (Q1–Q3 / 50% kegiatan terbanyak): ${attendancePerEventStats.q1Hadir}–${attendancePerEventStats.q3Hadir} orang/acara`,
      `- Rata-rata Kehadiran per Kegiatan: ${attendancePerEventStats.avgHadir.toLocaleString("id-ID")} orang/acara`,
      `- Rentang Ekstrem (Min–Maks): ${attendancePerEventStats.minHadir}–${attendancePerEventStats.maxHadir} orang/acara`,
      ``,
      `## 2. Ringkasan Partisipasi & Validasi Lokasi`,
      `- Total Kehadiran Aktual (Hadir + Mewakili): ${totalHadirAktual.toLocaleString("id-ID")} (Hadir Langsung: ${grafis.status.hadir.toLocaleString("id-ID")}, Mewakili: ${grafis.status.mewakili.toLocaleString("id-ID")}, Izin: ${grafis.status.izin.toLocaleString("id-ID")})`,
      `- Presensi Valid (Dalam Radius): ${grafis.kpi.hadirValid.toLocaleString("id-ID")} | Presensi Luar Titik: ${grafis.kpi.hadirLuarRadius.toLocaleString("id-ID")}`,
      `- Unit / OPD Aktif Hadir: ${opdAttendanceStats.opdAktifCount} unit (Belum Pernah Hadir: ${opdAttendanceStats.opdZeroCount} unit)`,
      eselonLines ? `\n## 3. Kehadiran per Jenjang Eselon\n${eselonLines}` : "",
      monthlyLines ? `\n## 4. Tren Median Kehadiran Bulanan\n${monthlyLines}` : "",
      topOpdLines ? `\n## 5. Top 10 Unit / OPD Paling Aktif\n${topOpdLines}` : "",
      kegiatanLines
        ? `\n## 6. Sampel Kegiatan Terbaru (maks. 15 dari ${totalKegiatanCount} kegiatan)\n${kegiatanLines}`
        : "",
    ]
      .filter(Boolean)
      .join("\n");

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(summaryText);
      } else {
        const ta = document.createElement("textarea");
        ta.value = summaryText;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      setCopiedContext(true);
      setTimeout(() => setCopiedContext(false), 2500);
    } catch {
      // ignore clipboard errors silently
    }
  }, [
    attendancePerEventStats,
    baseKegiatanList,
    config.endDate,
    config.startDate,
    config.title,
    filteredOpdList,
    fullYearMonths,
    grafis.eselon,
    grafis.kpi.hadirLuarRadius,
    grafis.kpi.hadirValid,
    grafis.kpi.totalAgenda,
    grafis.status.hadir,
    grafis.status.izin,
    grafis.status.mewakili,
    opdAttendanceStats.opdAktifCount,
    opdAttendanceStats.opdZeroCount,
  ]);

  return (
    <div className={resolvedDark ? "dark" : ""}>
      <div className="min-h-screen w-full bg-slate-200/70 dark:bg-zinc-950 text-slate-900 dark:text-zinc-100 flex flex-col font-sans antialiased">
        {/* 1. TOP COMMAND BAR */}
        <header className="sticky top-0 z-30 shrink-0 bg-white dark:bg-zinc-900 border-b border-slate-300 dark:border-zinc-800 px-3 sm:px-5 py-2 sm:py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
            <span
              className={`hidden sm:block w-2.5 h-2.5 rounded-full shrink-0 ${
                autoRefresh ? "bg-emerald-600" : "bg-slate-400 dark:bg-zinc-600"
              }`}
            />
            <div className="min-w-0">
              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-x-2.5 gap-y-0.5">
                <h1 className="text-xs sm:text-base font-bold text-slate-950 dark:text-zinc-50 tracking-tight truncate">
                  {config.title || "Rekapitulasi Kehadiran Perangkat Daerah"}
                </h1>
                <span className="w-fit text-[11px] sm:text-xs font-semibold tabular-nums text-slate-600 dark:text-zinc-300 sm:bg-slate-100 sm:dark:bg-zinc-800 sm:px-2 sm:py-0.5 sm:rounded sm:border sm:border-slate-300 sm:dark:border-zinc-700">
                  {config.startDate} s/d {config.endDate}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {isAnyFilterActive && (
              <button
                onClick={resetAllFilters}
                className="h-7 sm:h-8 px-2 sm:px-2.5 rounded text-[11px] sm:text-xs font-bold bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-800 hover:bg-rose-100 transition-colors flex items-center gap-1"
                title="Reset semua filter"
              >
                <X className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Reset Filter</span>
                <span className="sm:hidden">Reset</span>
              </button>
            )}

            {lastRefreshed && (
              <span
                suppressHydrationWarning
                className="hidden lg:inline-block text-xs font-semibold tabular-nums text-slate-600 dark:text-zinc-400 mr-1.5"
              >
                {formatWita(lastRefreshed, "HH:mm:ss")} WITA
              </span>
            )}

            {/* Salin Konteks untuk Prompt */}
            <button
              type="button"
              onClick={handleCopyPromptContext}
              className={`h-7 sm:h-8 px-2 sm:px-2.5 rounded text-[11px] sm:text-xs font-bold border transition-colors flex items-center gap-1.5 ${
                copiedContext
                  ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800"
                  : "bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-300 border-slate-300 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-800"
              }`}
              title="Salin ringkasan data kehadiran sebagai konteks prompt"
            >
              {copiedContext ? (
                <Check className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Copy className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="hidden sm:inline">
                {copiedContext ? "Tersalin" : "Salin Konteks"}
              </span>
            </button>

            {/* Auto Refresh Toggle */}
            <button
              onClick={toggleAutoRefresh}
              className={`h-7 sm:h-8 px-2 sm:px-3 rounded text-[11px] sm:text-xs font-bold border transition-colors flex items-center gap-1.5 ${
                autoRefresh
                  ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800"
                  : "bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-300 border-slate-300 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-800"
              }`}
              title="Sinkronisasi otomatis"
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  autoRefresh ? "bg-emerald-600" : "bg-slate-400 dark:bg-zinc-600"
                }`}
              />
              <span className="hidden sm:inline">Auto Update</span>
              <span className="sm:hidden">Auto</span>
            </button>

            <button
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="h-7 w-7 sm:h-8 sm:w-8 rounded flex items-center justify-center bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-300 border border-slate-300 dark:border-zinc-700 transition-colors"
              title="Muat ulang data"
            >
              <RotateCcw className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${isRefreshing ? "animate-spin" : ""}`} />
            </button>

            {/* Mobile Single Cycle Theme Button */}
            <button
              type="button"
              onClick={() =>
                handleSetTheme(
                  themeMode === "light" ? "dark" : themeMode === "dark" ? "system" : "light"
                )
              }
              className="sm:hidden h-7 w-7 rounded flex items-center justify-center bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-300 border border-slate-300 dark:border-zinc-700"
              title={`Tema: ${themeMode === "light" ? "Terang" : themeMode === "dark" ? "Gelap" : "Sistem"}`}
            >
              {themeMode === "light" ? (
                <Sun className="w-3.5 h-3.5" />
              ) : themeMode === "dark" ? (
                <Moon className="w-3.5 h-3.5" />
              ) : (
                <Monitor className="w-3.5 h-3.5" />
              )}
            </button>

            {/* Desktop Theme Switcher Segmented (Terang / Gelap / Sistem) */}
            <div className="hidden sm:flex items-center p-0.5 rounded bg-slate-100 dark:bg-zinc-800 border border-slate-300 dark:border-zinc-700">
              <button
                onClick={() => handleSetTheme("light")}
                className={`h-7 px-2 rounded-xs text-xs font-bold flex items-center gap-1 transition-colors ${
                  themeMode === "light"
                    ? "bg-white dark:bg-zinc-900 text-slate-950 dark:text-zinc-100 shadow-2xs"
                    : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200"
                }`}
                title="Mode Terang"
              >
                <Sun className="w-3.5 h-3.5" />
                <span>Terang</span>
              </button>
              <button
                onClick={() => handleSetTheme("dark")}
                className={`h-7 px-2 rounded-xs text-xs font-bold flex items-center gap-1 transition-colors ${
                  themeMode === "dark"
                    ? "bg-white dark:bg-zinc-900 text-slate-950 dark:text-zinc-100 shadow-2xs"
                    : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200"
                }`}
                title="Mode Gelap"
              >
                <Moon className="w-3.5 h-3.5" />
                <span>Gelap</span>
              </button>
              <button
                onClick={() => handleSetTheme("system")}
                className={`h-7 px-2 rounded-xs text-xs font-bold flex items-center gap-1 transition-colors ${
                  themeMode === "system"
                    ? "bg-white dark:bg-zinc-900 text-slate-950 dark:text-zinc-100 shadow-2xs"
                    : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200"
                }`}
                title="Ikuti Sistem"
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>Sistem</span>
              </button>
            </div>

            <button
              onClick={toggleFullscreen}
              className="hidden sm:flex h-8 w-8 rounded items-center justify-center bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-300 border border-slate-300 dark:border-zinc-700 transition-colors"
              title="Layar Penuh"
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>
          </div>
        </header>

        <div className="p-2.5 sm:p-4 space-y-3 sm:space-y-4">
        {/* 1.5 RINGKASAN NARASI EKSEKUTIF */}
        {(() => {
          const totalKegiatan =
            baseKegiatanList.length > 0 ? baseKegiatanList.length : grafis.kpi.totalAgenda;
          const totalKehadiran = grafis.status.hadir + grafis.status.mewakili;
          const topEselons = [...grafis.eselon]
            .filter((e) => e.hadirTotal > 0)
            .sort((a, b) => b.hadirTotal - a.hadirTotal)
            .slice(0, 2);

          return (
            <section className="surface-card rounded-xl px-4 py-3 border-l-4 border-l-slate-900 dark:border-l-zinc-200">
              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                  Ringkasan Eksekutif
                </span>
                {totalKegiatan === 0 ? (
                  <p className="text-xs sm:text-[13px] leading-relaxed text-slate-700 dark:text-zinc-300">
                    Belum ada kegiatan presensi yang tercatat pada periode dan filter yang dipilih.
                  </p>
                ) : (
                  <p className="text-xs sm:text-[13px] leading-relaxed text-slate-700 dark:text-zinc-300">
                    Sepanjang periode ini tercatat{" "}
                    <strong className="font-bold text-slate-950 dark:text-zinc-50 tabular-nums">
                      {totalKegiatan.toLocaleString("id-ID")} kegiatan
                    </strong>{" "}
                    dengan total{" "}
                    <strong className="font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                      {totalKehadiran.toLocaleString("id-ID")} kehadiran
                    </strong>{" "}
                    ({grafis.status.hadir.toLocaleString("id-ID")} hadir langsung,{" "}
                    {grafis.status.mewakili.toLocaleString("id-ID")} diwakilkan) dari{" "}
                    <strong className="font-bold text-slate-950 dark:text-zinc-50 tabular-nums">
                      {opdAttendanceStats.opdAktifCount.toLocaleString("id-ID")} unit aktif
                    </strong>{" "}
                    dan tipikal{" "}
                    <strong className="font-bold text-slate-950 dark:text-zinc-50 tabular-nums">
                      {attendancePerEventStats.medianHadir.toLocaleString("id-ID")} orang per acara
                    </strong>
                    .{" "}
                    {topEselons.length > 0 && (
                      <>
                        Sebagian besar kehadiran berasal dari{" "}
                        {topEselons.map((es, idx) => (
                          <span key={es.label}>
                            {idx > 0 ? " dan " : ""}
                            <strong className="font-bold text-slate-950 dark:text-zinc-50 tabular-nums">
                              {es.label} ({es.hadirTotal.toLocaleString("id-ID")})
                            </strong>
                          </span>
                        ))}
                        , dengan{" "}
                      </>
                    )}
                    {topEselons.length === 0 && "Tercatat "}
                    <strong className="font-bold text-amber-700 dark:text-amber-400 tabular-nums">
                      {grafis.kpi.hadirLuarRadius.toLocaleString("id-ID")} presensi
                    </strong>{" "}
                    tercatat di luar titik lokasi.
                  </p>
                )}
              </div>
            </section>
          );
        })()}

        {/* 2. METRIC LEDGER STRIP (5 METRIK UTAMA — TANPA ALPA / TANPA KETERANGAN) */}
        <section className="surface-card shrink-0 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 rounded-xl overflow-hidden divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80 dark:divide-zinc-800">
          <div className="px-4 py-3 flex flex-col justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400">
              Umumnya Hadir / Acara
            </span>
            <div className="flex items-baseline justify-between gap-2 mt-1">
              <span
                className="text-2xl font-extrabold tabular-nums text-slate-950 dark:text-zinc-50"
                title={`Median: ${attendancePerEventStats.medianHadir} org • Rata-rata: ${attendancePerEventStats.avgHadir} org`}
              >
                {attendancePerEventStats.medianHadir.toLocaleString("id-ID")}
                <span className="text-xs font-bold text-slate-500 dark:text-zinc-400 ml-1">org</span>
              </span>
              <span
                className="text-xs font-semibold tabular-nums text-slate-600 dark:text-zinc-400"
                title={`Rentang 50% kegiatan terbanyak (Q1–Q3): ${attendancePerEventStats.q1Hadir}–${attendancePerEventStats.q3Hadir} org • Min ${attendancePerEventStats.minHadir}, Maks ${attendancePerEventStats.maxHadir}`}
              >
                Tipikal: {attendancePerEventStats.q1Hadir}–{attendancePerEventStats.q3Hadir} org
              </span>
            </div>
          </div>

          <div className="px-4 py-3 flex flex-col justify-between border-l border-slate-200 dark:border-zinc-800 sm:border-l-0">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400">
              Total Kegiatan
            </span>
            <div className="flex items-baseline justify-between mt-1">
              <span className="text-2xl font-extrabold tabular-nums text-slate-950 dark:text-zinc-50">
                {baseKegiatanList.length > 0 ? baseKegiatanList.length : grafis.kpi.totalAgenda}
              </span>
              <span
                className="text-xs font-semibold tabular-nums text-slate-600 dark:text-zinc-400"
                title={`Kisaran ekstrem: Min ${attendancePerEventStats.minHadir} org • Maks ${attendancePerEventStats.maxHadir} org`}
              >
                Rata-rata: {attendancePerEventStats.avgHadir.toLocaleString("id-ID")} org
              </span>
            </div>
          </div>

          <div className="px-4 py-3 flex flex-col justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400">
              Total Kehadiran
            </span>
            <div className="flex items-baseline justify-between gap-2 mt-1">
              <span className="text-2xl font-extrabold tabular-nums text-emerald-700 dark:text-emerald-400">
                {(grafis.status.hadir + grafis.status.mewakili).toLocaleString("id-ID")}
              </span>
              <span className="text-xs font-semibold tabular-nums text-slate-600 dark:text-zinc-400">
                Hadir {grafis.status.hadir.toLocaleString("id-ID")} • Wakil {grafis.status.mewakili.toLocaleString("id-ID")}
              </span>
            </div>
          </div>

          <div className="px-4 py-3 flex flex-col justify-between border-l border-slate-200 dark:border-zinc-800 sm:border-l-0">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400">
              Presensi Luar Titik
            </span>
            <div className="flex items-baseline justify-between mt-1">
              <span className="text-2xl font-extrabold tabular-nums text-amber-700 dark:text-amber-400">
                {grafis.kpi.hadirLuarRadius.toLocaleString("id-ID")}
              </span>
              <span className="text-xs font-semibold tabular-nums text-slate-600 dark:text-zinc-400">
                Valid: {grafis.kpi.hadirValid.toLocaleString("id-ID")}
              </span>
            </div>
          </div>

          <div className="px-4 py-3 flex flex-col justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400">
              Unit Aktif Hadir
            </span>
            <div className="flex items-baseline justify-between mt-1">
              <span className="text-2xl font-extrabold tabular-nums text-slate-950 dark:text-zinc-50">
                {opdAttendanceStats.opdAktifCount}
              </span>
              <span className="text-xs font-semibold tabular-nums text-slate-600 dark:text-zinc-400">
                Belum Hadir: {opdAttendanceStats.opdZeroCount}
              </span>
            </div>
          </div>
        </section>

        {/* 3. STRIP ANALITIK RINGKAS: ESELON & TREN 12 BULAN */}
        <section className="surface-card shrink-0 grid grid-cols-1 lg:grid-cols-12 rounded-xl overflow-hidden divide-y lg:divide-y-0 lg:divide-x divide-slate-200/80 dark:divide-zinc-800">
          {/* Kolom 1: Kehadiran per Jenjang Eselon (5 Col) */}
          <div className="lg:col-span-5 px-4 py-3 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-1.5 border-b border-slate-200 dark:border-zinc-800 pb-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-zinc-300">
                Kehadiran per Jenjang Eselon
              </span>
              <span className="text-[11px] font-semibold text-slate-600 dark:text-zinc-400">
                Jumlah Hadir
              </span>
            </div>
            <div className="grid grid-cols-2 gap-x-5 gap-y-1.5">
              {grafis.eselon
                .filter((e) => e.hadirTotal > 0 || e.diundangTotal > 0)
                .slice(0, 4)
                .map((es) => (
                  <div
                    key={es.label}
                    className="flex items-center justify-between text-xs"
                  >
                    <span className="text-slate-800 dark:text-zinc-200 font-semibold truncate">
                      {es.label}
                    </span>
                    <span className="text-xs tabular-nums font-bold text-slate-950 dark:text-zinc-100">
                      {es.hadirTotal.toLocaleString("id-ID")} org
                    </span>
                  </div>
                ))}
            </div>
          </div>

          {/* Kolom 2: Matriks Tren 12 Bulan Penuh (7 Col) */}
          <div className="lg:col-span-7 px-4 py-3 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-1.5 border-b border-slate-200 dark:border-zinc-800 pb-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-zinc-300">
                Median Hadir / Acara Bulanan (Org)
              </span>
              {grafis.topKegiatan[0] && (
                <span
                  className="text-[11px] font-semibold text-slate-600 dark:text-zinc-400 truncate max-w-[210px]"
                  title={grafis.topKegiatan[0].namaKegiatan}
                >
                  Kegiatan: {grafis.topKegiatan[0].namaKegiatan}
                </span>
              )}
            </div>
            <div className="grid grid-cols-6 sm:grid-cols-12 gap-1">
              {fullYearMonths.map((m) => (
                <div
                  key={m.key}
                  title={
                    m.jumlahAcara > 0
                      ? `${m.label}: median ${m.medianHadir} org/acara (rata-rata ${m.avgHadir}, total ${m.totalHadir} hadir di ${m.jumlahAcara} acara)`
                      : `${m.label}: belum ada acara`
                  }
                  className={`text-center py-1 px-0.5 rounded border ${
                    m.jumlahAcara > 0
                      ? "bg-white dark:bg-zinc-800 border-slate-300 dark:border-zinc-700"
                      : "bg-slate-100/70 dark:bg-zinc-900/40 border-slate-200/70 dark:border-zinc-800/60"
                  }`}
                >
                  <span className="block text-[10px] font-bold text-slate-600 dark:text-zinc-400 uppercase">
                    {m.label}
                  </span>
                  <span
                    className={`block text-xs font-extrabold tabular-nums mt-0.5 ${
                      m.jumlahAcara === 0
                        ? "text-slate-400 dark:text-zinc-600 font-normal"
                        : "text-emerald-700 dark:text-emerald-400"
                    }`}
                  >
                    {m.jumlahAcara > 0 ? m.medianHadir : "-"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 4. DUAL-PANE WORKSPACE: TABEL OPD (KIRI) & TABEL JABATAN/INDIVIDU (KANAN) */}
        <main className="grid grid-cols-1 xl:grid-cols-12 gap-3 sm:gap-4">
          {/* PANE KIRI: TABEL PERANGKAT DAERAH (OPD) */}
          <section className="xl:col-span-6 flex flex-col min-w-0 bg-white dark:bg-zinc-900 rounded-lg border border-slate-300 dark:border-zinc-800 shadow-2xs">
            {/* Toolbar Filter OPD */}
            <div className="shrink-0 p-3 bg-slate-50 dark:bg-zinc-900 rounded-t-lg border-b border-slate-300 dark:border-zinc-800 space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-zinc-100">
                    Tabel Unit
                  </h2>
                  <span className="text-xs font-bold tabular-nums text-slate-700 dark:text-zinc-200 bg-slate-200 dark:bg-zinc-800 px-2 py-0.5 rounded">
                    {filteredOpdList.length}
                  </span>
                </div>

                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Cari nama unit..."
                    value={opdSearch}
                    onChange={(e) => setOpdSearch(e.target.value)}
                    className="w-full h-8 pl-8 pr-7 text-xs font-medium bg-white dark:bg-zinc-950 border border-slate-300 dark:border-zinc-700 rounded text-slate-900 dark:text-zinc-100 placeholder:text-slate-500 dark:placeholder:text-zinc-500 focus:outline-none focus:border-slate-500 dark:focus:border-zinc-500"
                  />
                  {opdSearch && (
                    <button
                      onClick={() => setOpdSearch("")}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Dropdown Filter + Shortcut OPD */}
              <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-zinc-300">
                <div className="relative" data-filter-dropdown>
                  <button
                    type="button"
                    onClick={() =>
                      setOpenFilterMenu((prev) => (prev === "opd" ? null : "opd"))
                    }
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border transition-colors ${
                      opdActiveFilterCount > 0 || openFilterMenu === "opd"
                        ? "bg-slate-900 dark:bg-zinc-100 text-white dark:text-zinc-950 border-slate-900 dark:border-zinc-100"
                        : "bg-white dark:bg-zinc-800/90 text-slate-700 dark:text-zinc-300 border-slate-300 dark:border-zinc-700 hover:bg-slate-100 dark:hover:bg-zinc-800"
                    }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>Filter</span>
                    {opdActiveFilterCount > 0 && (
                      <span className="px-1.5 py-0.2 rounded-full text-[10px] font-extrabold bg-white/20 dark:bg-zinc-900/20">
                        {opdActiveFilterCount}
                      </span>
                    )}
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>

                  {openFilterMenu === "opd" && (
                    <div className="absolute left-0 top-full mt-1.5 z-30 w-56 rounded border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-lg p-2 space-y-1">
                      <label className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={opdFilters.hasHadirOnly}
                          onChange={(e) => updateOpdFilter("hasHadirOnly", e.target.checked)}
                          className="w-3.5 h-3.5 rounded border-slate-400 accent-slate-900 dark:accent-zinc-200"
                        />
                        <span>Pernah Hadir (&gt; 0)</span>
                      </label>
                      <label className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={opdFilters.zeroOnly}
                          onChange={(e) => updateOpdFilter("zeroOnly", e.target.checked)}
                          className="w-3.5 h-3.5 rounded border-slate-400 accent-slate-900 dark:accent-zinc-200"
                        />
                        <span>Belum Pernah Hadir (0)</span>
                      </label>
                      <label className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={opdFilters.hasLuarTitikOnly}
                          onChange={(e) => updateOpdFilter("hasLuarTitikOnly", e.target.checked)}
                          className="w-3.5 h-3.5 rounded border-slate-400 accent-slate-900 dark:accent-zinc-200"
                        />
                        <span>Ada Luar Titik</span>
                      </label>
                    </div>
                  )}
                </div>

                <span className="text-slate-300 dark:text-zinc-700">|</span>

                {(
                  [
                    { id: "TERAJIN", label: "Unit Terajin" },
                    { id: "JARANG", label: "Jarang Hadir" },
                    { id: "NOL", label: "Belum Hadir (0)" },
                  ] as const
                ).map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => toggleOpdShortcut(sc.id)}
                    className={`px-2.5 py-1 rounded border text-xs font-bold transition-colors ${
                      opdShortcut === sc.id
                        ? sc.id === "TERAJIN"
                          ? "bg-emerald-700 text-white border-emerald-700"
                          : sc.id === "JARANG"
                          ? "bg-amber-600 text-white border-amber-600"
                          : "bg-rose-700 text-white border-rose-700"
                        : "bg-white dark:bg-zinc-800/90 text-slate-700 dark:text-zinc-300 border-slate-300 dark:border-zinc-700 hover:bg-slate-100 dark:hover:bg-zinc-800"
                    }`}
                  >
                    {sc.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Tabel Data OPD */}
            <div className="overflow-auto max-h-[460px] rounded-b-lg">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-100 dark:bg-zinc-950 text-[11px] uppercase font-bold tracking-wider text-slate-700 dark:text-zinc-300 sticky top-0 z-10 border-b border-slate-300 dark:border-zinc-800">
                  <tr>
                    <th className="py-2.5 px-2.5 text-center w-9">No</th>
                    <th className="py-2.5 px-3">
                      <SortHeaderButton
                        label="Unit"
                        active={opdSort.key === "instansi"}
                        dir={opdSort.dir}
                        onClick={() => handleToggleOpdSort("instansi")}
                      />
                    </th>
                    <th className="py-2.5 px-2 text-right w-16">
                      <SortHeaderButton
                        label="Hadir"
                        active={opdSort.key === "hadir"}
                        dir={opdSort.dir}
                        align="right"
                        onClick={() => handleToggleOpdSort("hadir")}
                      />
                    </th>
                    <th className="hidden sm:table-cell py-2.5 px-2 text-right w-16">
                      <SortHeaderButton
                        label="Wakil"
                        active={opdSort.key === "mewakili"}
                        dir={opdSort.dir}
                        align="right"
                        onClick={() => handleToggleOpdSort("mewakili")}
                      />
                    </th>
                    <th className="hidden sm:table-cell py-2.5 px-2 text-right w-14">
                      <SortHeaderButton
                        label="Izin"
                        active={opdSort.key === "izin"}
                        dir={opdSort.dir}
                        align="right"
                        onClick={() => handleToggleOpdSort("izin")}
                      />
                    </th>
                    <th className="hidden md:table-cell py-2.5 px-2 text-right w-20">
                      <SortHeaderButton
                        label="Luar Titik"
                        active={opdSort.key === "hadirLuarRadius"}
                        dir={opdSort.dir}
                        align="right"
                        onClick={() => handleToggleOpdSort("hadirLuarRadius")}
                      />
                    </th>
                    <th className="py-2.5 px-3 text-right w-24">
                      <SortHeaderButton
                        label="Total Hadir"
                        active={opdSort.key === "totalHadir"}
                        dir={opdSort.dir}
                        align="right"
                        onClick={() => handleToggleOpdSort("totalHadir")}
                      />
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-zinc-800 text-xs tabular-nums">
                  {filteredOpdList.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="py-12 text-center text-slate-600 dark:text-zinc-400 font-medium text-xs"
                      >
                        Tidak ada Unit yang sesuai dengan filter.
                      </td>
                    </tr>
                  ) : (
                    filteredOpdList.slice(0, opdLimit).map((opd, idx) => {
                      const totalHadir = opd.hadir + opd.mewakili;
                      return (
                        <tr
                          key={opd.instansi}
                          className="hover:bg-slate-100/70 dark:hover:bg-zinc-800/60 transition-colors"
                        >
                          <td className="py-2.5 px-2.5 text-center font-semibold text-slate-500 dark:text-zinc-400">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-zinc-100">
                            <span
                              className="block sm:truncate max-w-[200px] sm:max-w-[260px] xl:max-w-[320px] leading-snug"
                              title={opd.instansi}
                            >
                              {opd.instansi}
                            </span>
                          </td>
                          <td className="py-2.5 px-2 text-right font-bold text-emerald-700 dark:text-emerald-400">
                            {opd.hadir}
                          </td>
                          <td className="hidden sm:table-cell py-2.5 px-2 text-right font-semibold text-slate-700 dark:text-zinc-300">
                            {opd.mewakili}
                          </td>
                          <td className="hidden sm:table-cell py-2.5 px-2 text-right font-semibold text-slate-700 dark:text-zinc-300">
                            {opd.izin}
                          </td>
                          <td className="hidden md:table-cell py-2.5 px-2 text-right">
                            {opd.hadirLuarRadius ? (
                              <span className="text-amber-700 dark:text-amber-400 font-bold">
                                {opd.hadirLuarRadius}
                              </span>
                            ) : (
                              <span className="text-slate-400 dark:text-zinc-600">-</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right font-extrabold">
                            <span
                              className={`inline-block px-2 py-0.5 rounded border text-xs ${
                                totalHadir > 0
                                  ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800"
                                  : "bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400 border-slate-300 dark:border-zinc-700"
                              }`}
                            >
                              {totalHadir} org
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
              {filteredOpdList.length > opdLimit && (
                <div className="flex items-center justify-between gap-2 px-3 py-2 bg-slate-50 dark:bg-zinc-950 border-t border-slate-200 dark:border-zinc-800 text-xs">
                  <span className="text-slate-600 dark:text-zinc-400 font-medium tabular-nums">
                    Menampilkan {Math.min(opdLimit, filteredOpdList.length)} dari {filteredOpdList.length} unit
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setOpdLimit((prev) => prev + 30)}
                      className="px-2.5 py-1 rounded border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-200 font-bold hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
                    >
                      Muat +30 lagi
                    </button>
                    <button
                      type="button"
                      onClick={() => setOpdLimit(filteredOpdList.length)}
                      className="px-2.5 py-1 rounded border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-300 font-semibold hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
                    >
                      Semua
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* PANE KANAN: TABEL JABATAN & PEGAWAI (INDIVIDU) */}
          <section className="xl:col-span-6 flex flex-col min-w-0 bg-white dark:bg-zinc-900 rounded-lg border border-slate-300 dark:border-zinc-800 shadow-2xs">
            {/* Toolbar Filter Pegawai */}
            <div className="shrink-0 p-3 bg-slate-50 dark:bg-zinc-900 rounded-t-lg border-b border-slate-300 dark:border-zinc-800 space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-zinc-100">
                    Tabel Pejabat &amp; Individu
                  </h2>
                  <span className="text-xs font-bold tabular-nums text-slate-700 dark:text-zinc-200 bg-slate-200 dark:bg-zinc-800 px-2 py-0.5 rounded">
                    {filteredPegawaiList.length}
                  </span>
                </div>

                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Cari nama, jabatan, unit..."
                    value={pegawaiSearch}
                    onChange={(e) => setPegawaiSearch(e.target.value)}
                    className="w-full h-8 pl-8 pr-7 text-xs font-medium bg-white dark:bg-zinc-950 border border-slate-300 dark:border-zinc-700 rounded text-slate-900 dark:text-zinc-100 placeholder:text-slate-500 dark:placeholder:text-zinc-500 focus:outline-none focus:border-slate-500 dark:focus:border-zinc-500"
                  />
                  {pegawaiSearch && (
                    <button
                      onClick={() => setPegawaiSearch("")}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Dropdown Filter + Shortcut Pegawai */}
              <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-zinc-300">
                <div className="relative" data-filter-dropdown>
                  <button
                    type="button"
                    onClick={() =>
                      setOpenFilterMenu((prev) => (prev === "pegawai" ? null : "pegawai"))
                    }
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border transition-colors ${
                      pegawaiActiveFilterCount > 0 || openFilterMenu === "pegawai"
                        ? "bg-slate-900 dark:bg-zinc-100 text-white dark:text-zinc-950 border-slate-900 dark:border-zinc-100"
                        : "bg-white dark:bg-zinc-800/90 text-slate-700 dark:text-zinc-300 border-slate-300 dark:border-zinc-700 hover:bg-slate-100 dark:hover:bg-zinc-800"
                    }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>Filter</span>
                    {pegawaiActiveFilterCount > 0 && (
                      <span className="px-1.5 py-0.2 rounded-full text-[10px] font-extrabold bg-white/20 dark:bg-zinc-900/20">
                        {pegawaiActiveFilterCount}
                      </span>
                    )}
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>

                  {openFilterMenu === "pegawai" && (
                    <div className="absolute left-0 top-full mt-1.5 z-30 w-56 rounded border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-lg p-2 space-y-1">
                      <label className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={pegawaiFilters.luarTitikOnly}
                          onChange={(e) => updatePegawaiFilter("luarTitikOnly", e.target.checked)}
                          className="w-3.5 h-3.5 rounded border-slate-400 accent-slate-900 dark:accent-zinc-200"
                        />
                        <span>Luar Titik Lokasi</span>
                      </label>
                      <div className="border-t border-slate-200 dark:border-zinc-800 my-1 pt-1">
                        <span className="px-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                          Jenjang Eselon
                        </span>
                      </div>
                      <label className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={pegawaiFilters.eselon2}
                          onChange={(e) => updatePegawaiFilter("eselon2", e.target.checked)}
                          className="w-3.5 h-3.5 rounded border-slate-400 accent-slate-900 dark:accent-zinc-200"
                        />
                        <span>Eselon II</span>
                      </label>
                      <label className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={pegawaiFilters.eselon3}
                          onChange={(e) => updatePegawaiFilter("eselon3", e.target.checked)}
                          className="w-3.5 h-3.5 rounded border-slate-400 accent-slate-900 dark:accent-zinc-200"
                        />
                        <span>Eselon III</span>
                      </label>
                      <label className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={pegawaiFilters.nonEselon}
                          onChange={(e) => updatePegawaiFilter("nonEselon", e.target.checked)}
                          className="w-3.5 h-3.5 rounded border-slate-400 accent-slate-900 dark:accent-zinc-200"
                        />
                        <span>Staf / Non-Eselon</span>
                      </label>
                    </div>
                  )}
                </div>

                <span className="text-slate-300 dark:text-zinc-700">|</span>

                {(
                  [
                    { id: "TERAJIN", label: "Pegawai Terajin" },
                    { id: "JARANG", label: "Jarang Absen" },
                    { id: "TIDAK_PERNAH", label: "Tidak Pernah Hadir" },
                  ] as const
                ).map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => togglePegawaiShortcut(sc.id)}
                    className={`px-2.5 py-1 rounded border text-xs font-bold transition-colors ${
                      pegawaiShortcut === sc.id
                        ? sc.id === "TERAJIN"
                          ? "bg-emerald-700 text-white border-emerald-700"
                          : sc.id === "JARANG"
                          ? "bg-amber-600 text-white border-amber-600"
                          : "bg-rose-700 text-white border-rose-700"
                        : "bg-white dark:bg-zinc-800/90 text-slate-700 dark:text-zinc-300 border-slate-300 dark:border-zinc-700 hover:bg-slate-100 dark:hover:bg-zinc-800"
                    }`}
                  >
                    {sc.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Tabel Data Pegawai */}
            <div className="overflow-auto max-h-[460px] rounded-b-lg">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-100 dark:bg-zinc-950 text-[11px] uppercase font-bold tracking-wider text-slate-700 dark:text-zinc-300 sticky top-0 z-10 border-b border-slate-300 dark:border-zinc-800">
                  <tr>
                    <th className="py-2.5 px-2.5 text-center w-9">No</th>
                    <th className="py-2.5 px-3">
                      <SortHeaderButton
                        label="Nama & Jabatan"
                        active={pegawaiSort.key === "nama"}
                        dir={pegawaiSort.dir}
                        onClick={() => handleTogglePegawaiSort("nama")}
                      />
                    </th>
                    <th className="hidden md:table-cell py-2.5 px-2">
                      <SortHeaderButton
                        label="Unit"
                        active={pegawaiSort.key === "instansi"}
                        dir={pegawaiSort.dir}
                        onClick={() => handleTogglePegawaiSort("instansi")}
                      />
                    </th>
                    <th className="py-2.5 px-2 text-right w-16">
                      <SortHeaderButton
                        label="Hadir"
                        active={pegawaiSort.key === "hadir"}
                        dir={pegawaiSort.dir}
                        align="right"
                        onClick={() => handleTogglePegawaiSort("hadir")}
                      />
                    </th>
                    <th className="hidden sm:table-cell py-2.5 px-2 text-right w-16">
                      <SortHeaderButton
                        label="Wakil"
                        active={pegawaiSort.key === "mewakili"}
                        dir={pegawaiSort.dir}
                        align="right"
                        onClick={() => handleTogglePegawaiSort("mewakili")}
                      />
                    </th>
                    <th className="hidden sm:table-cell py-2.5 px-2 text-right w-20">
                      <SortHeaderButton
                        label="Luar Titik"
                        active={pegawaiSort.key === "hadirLuarRadius"}
                        dir={pegawaiSort.dir}
                        align="right"
                        onClick={() => handleTogglePegawaiSort("hadirLuarRadius")}
                      />
                    </th>
                    <th className="py-2.5 px-3 text-right w-24">
                      <SortHeaderButton
                        label="Total Hadir"
                        active={pegawaiSort.key === "hadirTotal"}
                        dir={pegawaiSort.dir}
                        align="right"
                        onClick={() => handleTogglePegawaiSort("hadirTotal")}
                      />
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-zinc-800 text-xs tabular-nums">
                  {filteredPegawaiList.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="py-12 text-center text-slate-600 dark:text-zinc-400 font-medium text-xs"
                      >
                        Tidak ada data pejabat/pegawai yang sesuai dengan filter.
                      </td>
                    </tr>
                  ) : (
                    filteredPegawaiList.slice(0, pegawaiLimit).map((p, idx) => {
                      const hadirTotal = p.hadir + p.mewakili;
                      return (
                        <tr
                          key={`${p.nama}_${idx}`}
                          className="hover:bg-slate-100/70 dark:hover:bg-zinc-800/60 transition-colors"
                        >
                          <td className="py-2.5 px-2.5 text-center font-semibold text-slate-500 dark:text-zinc-400">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 px-3">
                            <span
                              className="font-bold text-slate-900 dark:text-zinc-100 block sm:truncate max-w-[180px] sm:max-w-[230px]"
                              title={p.nama}
                            >
                              {p.nama}
                            </span>
                            <span
                              className="text-[11px] font-medium text-slate-600 dark:text-zinc-400 block sm:truncate max-w-[180px] sm:max-w-[230px] mt-0.5"
                              title={p.jabatan || ""}
                            >
                              {p.jabatan || "-"}
                            </span>
                            <span className="md:hidden text-[10px] font-medium text-slate-500 dark:text-zinc-500 block truncate max-w-[180px] mt-0.5">
                              {p.instansi}
                            </span>
                          </td>
                          <td className="hidden md:table-cell py-2.5 px-2 font-medium text-slate-700 dark:text-zinc-300 text-xs">
                            <span
                              className="block truncate max-w-[140px]"
                              title={p.instansi}
                            >
                              {p.instansi}
                            </span>
                          </td>
                          <td className="py-2.5 px-2 text-right font-bold text-emerald-700 dark:text-emerald-400">
                            {p.hadir}
                          </td>
                          <td className="hidden sm:table-cell py-2.5 px-2 text-right font-semibold text-slate-700 dark:text-zinc-300">
                            {p.mewakili}
                          </td>
                          <td className="hidden sm:table-cell py-2.5 px-2 text-right">
                            {p.hadirLuarRadius ? (
                              <span className="text-amber-700 dark:text-amber-400 font-bold">
                                {p.hadirLuarRadius}
                              </span>
                            ) : (
                              <span className="text-slate-400 dark:text-zinc-600">-</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right font-extrabold">
                            <span
                              className={`inline-block px-2 py-0.5 rounded border text-xs ${
                                hadirTotal > 0
                                  ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800"
                                  : "bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400 border-slate-300 dark:border-zinc-700"
                              }`}
                            >
                              {hadirTotal}x
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
              {filteredPegawaiList.length > pegawaiLimit && (
                <div className="flex items-center justify-between gap-2 px-3 py-2 bg-slate-50 dark:bg-zinc-950 border-t border-slate-200 dark:border-zinc-800 text-xs">
                  <span className="text-slate-600 dark:text-zinc-400 font-medium tabular-nums">
                    Menampilkan {Math.min(pegawaiLimit, filteredPegawaiList.length)} dari {filteredPegawaiList.length} orang
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPegawaiLimit((prev) => prev + 50)}
                      className="px-2.5 py-1 rounded border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-200 font-bold hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
                    >
                      Muat +50 lagi
                    </button>
                    <button
                      type="button"
                      onClick={() => setPegawaiLimit(filteredPegawaiList.length)}
                      className="px-2.5 py-1 rounded border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-300 font-semibold hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
                    >
                      Semua
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>
        </main>

        {/* 5. PETA SEBARAN TITIK GPS PRESENSI (LEAFLET - LAZY MOUNT) */}
        <div ref={mapContainerRef}>
          {shouldRenderMap ? (
            <MonitorGpsMap
              points={gpsMapData.points}
              venues={gpsMapData.venues}
              isDark={resolvedDark}
            />
          ) : (
            <section className="bg-white dark:bg-zinc-900 rounded-lg border border-slate-300 dark:border-zinc-800 shadow-2xs p-6 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="text-center sm:text-left">
                <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-zinc-100">
                  Peta Sebaran Titik GPS Presensi
                </h2>
                <p className="text-xs text-slate-600 dark:text-zinc-400 mt-0.5">
                  Peta dimuat otomatis saat di-scroll ke bagian ini agar halaman tetap ringan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShouldRenderMap(true)}
                className="px-3 py-1.5 rounded border border-slate-300 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-xs font-bold text-slate-800 dark:text-zinc-100 hover:bg-slate-100 dark:hover:bg-zinc-700 transition-colors"
              >
                Tampilkan Peta Sekarang
              </button>
            </section>
          )}
        </div>

        {/* 6. DAFTAR KEGIATAN & KEHADIRAN PER ACARA */}
        <section className="bg-white dark:bg-zinc-900 rounded-lg border border-slate-300 dark:border-zinc-800 shadow-2xs">
          {/* Toolbar Filter Kegiatan */}
          <div className="p-3 sm:px-5 bg-slate-50 dark:bg-zinc-900 rounded-t-lg border-b border-slate-300 dark:border-zinc-800 space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-zinc-100">
                  Daftar Kegiatan &amp; Kehadiran per Acara
                </h2>
                <span className="text-xs font-bold tabular-nums text-slate-700 dark:text-zinc-200 bg-slate-200 dark:bg-zinc-800 px-2 py-0.5 rounded">
                  {filteredKegiatanList.length}
                </span>
              </div>

              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Cari kegiatan, tempat, atau nama peserta..."
                  value={kegiatanSearch}
                  onChange={(e) => setKegiatanSearch(e.target.value)}
                  className="w-full h-8 pl-8 pr-7 text-xs font-medium bg-white dark:bg-zinc-950 border border-slate-300 dark:border-zinc-700 rounded text-slate-900 dark:text-zinc-100 placeholder:text-slate-500 dark:placeholder:text-zinc-500 focus:outline-none focus:border-slate-500 dark:focus:border-zinc-500"
                />
                {kegiatanSearch && (
                  <button
                    onClick={() => setKegiatanSearch("")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Dropdown Filter Kegiatan + Shortcut Status Peserta */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-zinc-300">
                <div className="relative" data-filter-dropdown>
                  <button
                    type="button"
                    onClick={() =>
                      setOpenFilterMenu((prev) => (prev === "kegiatan" ? null : "kegiatan"))
                    }
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border transition-colors ${
                      kegiatanActiveFilterCount > 0 || openFilterMenu === "kegiatan"
                        ? "bg-slate-900 dark:bg-zinc-100 text-white dark:text-zinc-950 border-slate-900 dark:border-zinc-100"
                        : "bg-white dark:bg-zinc-800/90 text-slate-700 dark:text-zinc-300 border-slate-300 dark:border-zinc-700 hover:bg-slate-100 dark:hover:bg-zinc-800"
                    }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>Filter</span>
                    {kegiatanActiveFilterCount > 0 && (
                      <span className="px-1.5 py-0.2 rounded-full text-[10px] font-extrabold bg-white/20 dark:bg-zinc-900/20">
                        {kegiatanActiveFilterCount}
                      </span>
                    )}
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>

                  {openFilterMenu === "kegiatan" && (
                    <div className="absolute left-0 top-full mt-1.5 z-30 w-56 rounded border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-lg p-2 space-y-1">
                      <label className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={kegiatanFilters.belowAverage}
                          onChange={(e) => updateKegiatanFilter("belowAverage", e.target.checked)}
                          className="w-3.5 h-3.5 rounded border-slate-400 accent-slate-900 dark:accent-zinc-200"
                        />
                        <span>Di Bawah Median (&lt; {attendancePerEventStats.medianHadir} org)</span>
                      </label>
                      <label className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={kegiatanFilters.adaLuarTitik}
                          onChange={(e) => updateKegiatanFilter("adaLuarTitik", e.target.checked)}
                          className="w-3.5 h-3.5 rounded border-slate-400 accent-slate-900 dark:accent-zinc-200"
                        />
                        <span>Ada Luar Titik</span>
                      </label>
                      <div className="border-t border-slate-200 dark:border-zinc-800 my-1 pt-1" />
                      <label className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={kegiatanFilters.expandAll}
                          onChange={(e) => updateKegiatanFilter("expandAll", e.target.checked)}
                          className="w-3.5 h-3.5 rounded border-slate-400 accent-slate-900 dark:accent-zinc-200"
                        />
                        <span>Buka Semua Rincian</span>
                      </label>
                    </div>
                  )}
                </div>

                <span className="text-slate-300 dark:text-zinc-700">|</span>

                {/* Shortcut Status Peserta */}
                {(
                  [
                    { id: "ALL", label: "Semua Status" },
                    { id: "HADIR", label: "Hadir" },
                    { id: "MEWAKILI", label: "Mewakili" },
                    { id: "IZIN", label: "Izin" },
                  ] as const
                ).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setPesertaStatusFilter(st.id)}
                    className={`px-2 py-1 rounded border text-[11px] font-bold transition-colors ${
                      pesertaStatusFilter === st.id
                        ? "bg-slate-900 dark:bg-zinc-100 text-white dark:text-zinc-950 border-slate-900 dark:border-zinc-100"
                        : "bg-white dark:bg-zinc-800/90 text-slate-700 dark:text-zinc-300 border-slate-300 dark:border-zinc-700 hover:bg-slate-100 dark:hover:bg-zinc-800"
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Tabel Daftar Kegiatan */}
          <div className="overflow-x-auto rounded-b-lg">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-100 dark:bg-zinc-950 text-[11px] uppercase font-bold tracking-wider text-slate-700 dark:text-zinc-300 border-b border-slate-300 dark:border-zinc-800">
                <tr>
                  <th className="py-2.5 px-3 text-center w-10">No</th>
                  <th className="py-2.5 px-3 w-36">
                    <SortHeaderButton
                      label="Tanggal"
                      active={kegiatanSort.key === "tanggal"}
                      dir={kegiatanSort.dir}
                      onClick={() => handleToggleKegiatanSort("tanggal")}
                    />
                  </th>
                  <th className="py-2.5 px-3">
                    <SortHeaderButton
                      label="Nama Kegiatan & Lokasi"
                      active={kegiatanSort.key === "namaKegiatan"}
                      dir={kegiatanSort.dir}
                      onClick={() => handleToggleKegiatanSort("namaKegiatan")}
                    />
                  </th>
                  <th className="py-2.5 px-2 text-right w-16">
                    <SortHeaderButton
                      label="Hadir"
                      active={kegiatanSort.key === "hadir"}
                      dir={kegiatanSort.dir}
                      align="right"
                      onClick={() => handleToggleKegiatanSort("hadir")}
                    />
                  </th>
                  <th className="hidden sm:table-cell py-2.5 px-2 text-right w-16">
                    <SortHeaderButton
                      label="Wakil"
                      active={kegiatanSort.key === "mewakili"}
                      dir={kegiatanSort.dir}
                      align="right"
                      onClick={() => handleToggleKegiatanSort("mewakili")}
                    />
                  </th>
                  <th className="hidden sm:table-cell py-2.5 px-2 text-right w-14">
                    <SortHeaderButton
                      label="Izin"
                      active={kegiatanSort.key === "izin"}
                      dir={kegiatanSort.dir}
                      align="right"
                      onClick={() => handleToggleKegiatanSort("izin")}
                    />
                  </th>
                  <th className="hidden md:table-cell py-2.5 px-2 text-right w-20">
                    <SortHeaderButton
                      label="Luar Titik"
                      active={kegiatanSort.key === "luarTitik"}
                      dir={kegiatanSort.dir}
                      align="right"
                      onClick={() => handleToggleKegiatanSort("luarTitik")}
                    />
                  </th>
                  <th className="py-2.5 px-3 text-right w-24">
                    <SortHeaderButton
                      label="Total Hadir"
                      active={kegiatanSort.key === "totalHadir"}
                      dir={kegiatanSort.dir}
                      align="right"
                      onClick={() => handleToggleKegiatanSort("totalHadir")}
                    />
                  </th>
                  <th className="py-2.5 px-3 text-center w-12">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-zinc-800 text-xs tabular-nums">
                {filteredKegiatanList.length === 0 ? (
                  <tr>
                    <td
                      colSpan={9}
                      className="py-12 text-center text-slate-600 dark:text-zinc-400 font-medium text-xs"
                    >
                      Tidak ada kegiatan yang sesuai dengan filter.
                    </td>
                  </tr>
                ) : (
                  filteredKegiatanList.slice(0, kegiatanLimit).map((keg, idx) => {
                    const isExpanded =
                      kegiatanFilters.expandAll || Boolean(expandedKegiatanIds[keg.id]);
                    const sortedPeserta = isExpanded
                      ? sortPesertaList(keg.peserta.filter((p) => p.status !== "TIDAK_HADIR"))
                      : [];
                    return (
                      <React.Fragment key={keg.id}>
                        <tr
                          onClick={() => toggleKegiatanExpand(keg.id)}
                          className={`cursor-pointer transition-colors hover:bg-slate-100/70 dark:hover:bg-zinc-800/60 ${
                            isExpanded ? "bg-slate-50 dark:bg-zinc-800/40" : ""
                          }`}
                        >
                          <td className="py-2.5 px-3 text-center font-semibold text-slate-500 dark:text-zinc-400">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span className="font-bold text-slate-900 dark:text-zinc-100 block">
                              {formatWita(keg.tanggal, "dd MMM yyyy")}
                            </span>
                            {keg.waktu && (
                              <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400 block mt-0.5">
                                {keg.waktu}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="font-bold text-slate-900 dark:text-zinc-100 block leading-snug">
                              {keg.namaKegiatan}
                            </span>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-0.5 text-[11px] text-slate-600 dark:text-zinc-400">
                              {keg.tempat && (
                                <span className="inline-flex items-center gap-1">
                                  <MapPin className="w-3 h-3 shrink-0" />
                                  <span>{keg.tempat}</span>
                                </span>
                              )}
                              {keg.kategori && (
                                <span className="font-semibold text-slate-500 dark:text-zinc-400">
                                  • {keg.kategori}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-2.5 px-2 text-right font-bold text-emerald-700 dark:text-emerald-400">
                            {keg.hadir}
                          </td>
                          <td className="hidden sm:table-cell py-2.5 px-2 text-right font-semibold text-amber-700 dark:text-amber-400">
                            {keg.mewakili}
                          </td>
                          <td className="hidden sm:table-cell py-2.5 px-2 text-right font-semibold text-slate-700 dark:text-zinc-300">
                            {keg.izin}
                          </td>
                          <td className="hidden md:table-cell py-2.5 px-2 text-right">
                            {keg.luarTitik > 0 ? (
                              <span className="text-amber-700 dark:text-amber-400 font-bold">
                                {keg.luarTitik}
                              </span>
                            ) : (
                              <span className="text-slate-400 dark:text-zinc-600">-</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right font-extrabold">
                            <span
                              className={`inline-block px-2 py-0.5 rounded border text-xs ${
                                keg.totalHadir > 0
                                  ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800"
                                  : "bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400 border-slate-300 dark:border-zinc-700"
                              }`}
                            >
                              {keg.totalHadir} org
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleKegiatanExpand(keg.id);
                              }}
                              className="inline-flex items-center justify-center w-7 h-7 rounded border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800"
                              title={isExpanded ? "Tutup rincian" : "Lihat rincian kehadiran"}
                            >
                              {isExpanded ? (
                                <ChevronUp className="w-4 h-4" />
                              ) : (
                                <ChevronDown className="w-4 h-4" />
                              )}
                            </button>
                          </td>
                        </tr>

                        {/* SUB-TABEL KEHADIRAN LENGKAP */}
                        {isExpanded && (
                          <tr className="bg-slate-50/80 dark:bg-zinc-950/60">
                            <td colSpan={9} className="p-3 sm:px-6 sm:py-4">
                              <div className="border border-slate-300 dark:border-zinc-800 rounded bg-white dark:bg-zinc-900 overflow-hidden">
                                <div className="px-3 py-2 bg-slate-100 dark:bg-zinc-950 border-b border-slate-300 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-slate-700 dark:text-zinc-300">
                                  <span>
                                    Rincian Kehadiran Peserta ({sortedPeserta.length} dari{" "}
                                    {keg.peserta.length} Terdata)
                                  </span>
                                  <div className="flex flex-wrap items-center gap-3 tabular-nums">
                                    <span className="text-emerald-700 dark:text-emerald-400">
                                      Hadir: {keg.hadir}
                                    </span>
                                    <span className="text-amber-700 dark:text-amber-400">
                                      Wakil: {keg.mewakili}
                                    </span>
                                    <span className="text-slate-700 dark:text-zinc-300">
                                      Izin: {keg.izin}
                                    </span>
                                    <span className="text-rose-700 dark:text-rose-400">
                                      Alpa: {keg.tidakHadir}
                                    </span>
                                  </div>
                                </div>

                                <div className="overflow-x-auto max-h-[380px] overflow-y-auto">
                                  <table className="w-full text-left text-xs border-collapse">
                                    <thead className="bg-slate-50 dark:bg-zinc-900 text-[11px] uppercase font-bold tracking-wider text-slate-700 dark:text-zinc-300 sticky top-0 z-10 border-b border-slate-200 dark:border-zinc-800">
                                      <tr>
                                        <th className="py-2 px-2.5 text-center w-9">No</th>
                                        <th className="py-2 px-3">
                                          <SortHeaderButton
                                            label="Nama & Jabatan"
                                            active={pesertaSort.key === "nama"}
                                            dir={pesertaSort.dir}
                                            onClick={() => handleTogglePesertaSort("nama")}
                                          />
                                        </th>
                                        <th className="hidden md:table-cell py-2 px-2.5">
                                          <SortHeaderButton
                                            label="Unit"
                                            active={pesertaSort.key === "instansi"}
                                            dir={pesertaSort.dir}
                                            onClick={() => handleTogglePesertaSort("instansi")}
                                          />
                                        </th>
                                        <th className="py-2 px-2 text-center w-16">
                                          <SortHeaderButton
                                            label="Eselon"
                                            active={pesertaSort.key === "eselon"}
                                            dir={pesertaSort.dir}
                                            align="center"
                                            onClick={() => handleTogglePesertaSort("eselon")}
                                          />
                                        </th>
                                        <th className="py-2 px-2.5 text-center w-28">
                                          <SortHeaderButton
                                            label="Status"
                                            active={pesertaSort.key === "status"}
                                            dir={pesertaSort.dir}
                                            align="center"
                                            onClick={() => handleTogglePesertaSort("status")}
                                          />
                                        </th>
                                        <th className="hidden sm:table-cell py-2 px-3 text-right w-40">
                                          <SortHeaderButton
                                            label="Waktu & Lokasi"
                                            active={pesertaSort.key === "waktuInput"}
                                            dir={pesertaSort.dir}
                                            align="right"
                                            onClick={() => handleTogglePesertaSort("waktuInput")}
                                          />
                                        </th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200 dark:divide-zinc-800 text-xs tabular-nums">
                                      {sortedPeserta.length === 0 ? (
                                        <tr>
                                          <td
                                            colSpan={6}
                                            className="py-6 text-center text-slate-500 dark:text-zinc-400"
                                          >
                                            Tidak ada peserta dengan status yang dipilih.
                                          </td>
                                        </tr>
                                      ) : (
                                        sortedPeserta.map((ps, pIdx) => {
                                          const stLabel =
                                            ps.status === "HADIR"
                                              ? "Hadir"
                                              : ps.status === "MEWAKILI"
                                              ? "Mewakili"
                                              : ps.status === "IZIN"
                                              ? "Izin"
                                              : "Alpa";
                                          const stClass =
                                            ps.status === "HADIR"
                                              ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800"
                                              : ps.status === "MEWAKILI"
                                              ? "bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 border-amber-300 dark:border-amber-800"
                                              : ps.status === "IZIN"
                                              ? "bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 border-slate-300 dark:border-zinc-700"
                                              : "bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-800";

                                          return (
                                            <tr
                                              key={`${ps.id}_${pIdx}`}
                                              className="hover:bg-slate-50 dark:hover:bg-zinc-800/40"
                                            >
                                              <td className="py-2 px-2.5 text-center font-semibold text-slate-500 dark:text-zinc-400">
                                                {pIdx + 1}
                                              </td>
                                              <td className="py-2 px-3">
                                                <span className="font-bold text-slate-900 dark:text-zinc-100 block leading-snug">
                                                  {ps.nama}
                                                  {ps.isNonUndangan && (
                                                    <span className="ml-1.5 text-[10px] font-semibold text-slate-500 dark:text-zinc-400">
                                                      (Non-Undangan)
                                                    </span>
                                                  )}
                                                </span>
                                                <span className="text-[11px] font-medium text-slate-600 dark:text-zinc-400 block mt-0.5">
                                                  {ps.jabatan || "-"}
                                                </span>
                                                <span className="md:hidden text-[10px] font-medium text-slate-500 dark:text-zinc-500 block mt-0.5">
                                                  {ps.instansi}
                                                </span>
                                                {ps.status === "MEWAKILI" && ps.namaPerwakilan && (
                                                  <span className="text-[11px] font-semibold text-amber-800 dark:text-amber-300 block mt-0.5">
                                                    Diwakili: {ps.namaPerwakilan}
                                                    {ps.jabatanPerwakilan
                                                      ? ` (${ps.jabatanPerwakilan})`
                                                      : ""}
                                                  </span>
                                                )}
                                                {ps.keterangan && (
                                                  <span className="text-[11px] text-slate-500 dark:text-zinc-400 block mt-0.5 italic">
                                                    Ket: {ps.keterangan}
                                                  </span>
                                                )}
                                              </td>
                                              <td className="hidden md:table-cell py-2 px-2.5 font-medium text-slate-700 dark:text-zinc-300">
                                                {ps.instansi}
                                              </td>
                                              <td className="py-2 px-2 text-center">
                                                {ps.eselon ? (
                                                  <span className="text-[11px] font-bold text-slate-700 dark:text-zinc-200 bg-slate-100 dark:bg-zinc-800 px-1.5 py-0.5 rounded border border-slate-300 dark:border-zinc-700">
                                                    {ps.eselon}
                                                  </span>
                                                ) : (
                                                  <span className="text-slate-400 dark:text-zinc-600">
                                                    -
                                                  </span>
                                                )}
                                              </td>
                                              <td className="py-2 px-2.5 text-center">
                                                <span
                                                  className={`inline-block px-2 py-0.5 rounded border text-[11px] font-bold ${stClass}`}
                                                >
                                                  {stLabel}
                                                </span>
                                              </td>
                                              <td className="hidden sm:table-cell py-2 px-3 text-right">
                                                {ps.waktuInput ? (
                                                  <div className="inline-flex flex-col items-end">
                                                    <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-zinc-300">
                                                      <Clock className="w-3 h-3 text-slate-400" />
                                                      {formatWita(ps.waktuInput, "HH:mm")} WITA
                                                    </span>
                                                    {ps.isInsideRadius === false ? (
                                                      <span className="text-[10px] font-bold text-amber-700 dark:text-amber-400">
                                                        Luar Titik
                                                      </span>
                                                    ) : ps.isInsideRadius === true ? (
                                                      <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                                                        Di Lokasi
                                                      </span>
                                                    ) : null}
                                                  </div>
                                                ) : (
                                                  <span className="text-slate-400 dark:text-zinc-600">
                                                    -
                                                  </span>
                                                )}
                                              </td>
                                            </tr>
                                          );
                                        })
                                      )}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
            {filteredKegiatanList.length > kegiatanLimit && (
              <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-slate-50 dark:bg-zinc-950 border-t border-slate-200 dark:border-zinc-800 text-xs rounded-b-lg">
                <span className="text-slate-600 dark:text-zinc-400 font-medium tabular-nums">
                  Menampilkan {Math.min(kegiatanLimit, filteredKegiatanList.length)} dari {filteredKegiatanList.length} kegiatan
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setKegiatanLimit((prev) => prev + 20)}
                    className="px-2.5 py-1 rounded border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-200 font-bold hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
                  >
                    Muat +20 lagi
                  </button>
                  <button
                    type="button"
                    onClick={() => setKegiatanLimit(filteredKegiatanList.length)}
                    className="px-2.5 py-1 rounded border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-300 font-semibold hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
                  >
                    Tampilkan Semua
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
        </div>
      </div>
    </div>
  );
}
