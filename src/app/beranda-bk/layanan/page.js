"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  getLayananBkOverview,
  saveLayananBkBatch,
  deleteCatatanBk,
} from "@/actions/catatan-bk";
import { BK_KATEGORI_LIST, BK_STATUS_LIST, getBkKategoriMeta } from "@/utils/bk-categories";
import {
  HeartHandshake,
  Plus,
  Printer,
  Search,
  X,
  Users,
  Calendar,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Award,
  MessageCircle,
  Home,
  PhoneCall,
  FileText,
  Edit2,
  Trash2,
  ClipboardList,
  UserCheck,
  Check,
  ListChecks,
  ExternalLink,
  CalendarClock,
} from "lucide-react";
import Swal from "sweetalert2";

const KATEGORI_LIST = BK_KATEGORI_LIST;
const STATUS_LIST = BK_STATUS_LIST;

function getTodayDateString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export default function LayananBkPage() {
  const router = useRouter();
  const pathname = usePathname();
  const isBkPortal = pathname?.startsWith("/beranda-bk");

  const [loading, setLoading] = useState(true);
  const [catatanList, setCatatanList] = useState([]);
  const [siswaList, setSiswaList] = useState([]);
  const [kelasList, setKelasList] = useState([]);

  // Tabs & Filters
  const [activeTab, setActiveTab] = useState("riwayat"); // riwayat | agenda | poin
  const [filterKelas, setFilterKelas] = useState("");
  const [filterKategori, setFilterKategori] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [search, setSearch] = useState("");

  // Form Modal Catat Layanan BK
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedSiswaList, setSelectedSiswaList] = useState([]);
  const [selectedKelasId, setSelectedKelasId] = useState("");
  const [formData, setFormData] = useState({
    id: null,
    kategori: "Konseling Individu",
    judul: "",
    deskripsi: "",
    poin: 0,
    tindakan: "",
    status: "Selesai",
    tanggal: "",
  });

  // Hybrid Autocomplete directly inside Form
  const [inlineQuery, setInlineQuery] = useState("");
  const [isAutocompleteOpen, setIsAutocompleteOpen] = useState(false);

  // Modal Picker Daftar Siswa
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState("");
  const [pickerKelas, setPickerKelas] = useState("");
  const [isMultiMode, setIsMultiMode] = useState(false);
  const [pickerDraftIds, setPickerDraftIds] = useState([]);
  const pickerSearchRef = useRef(null);

  const fetchOverview = async () => {
    const res = await getLayananBkOverview();
    if (!res.success) {
      Swal.fire({
        title: "Akses Ditolak / Gagal",
        text: res.message || "Gagal memuat data Layanan BK.",
        icon: "error",
        confirmButtonColor: "#0d9488",
      }).then(() => {
        router.replace(isBkPortal ? "/beranda-bk" : "/beranda");
      });
      return;
    }
    setCatatanList(res.data.catatanList || []);
    setSiswaList(res.data.siswaList || []);
    setKelasList(res.data.kelasList || []);
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    getLayananBkOverview().then((res) => {
      if (!active) return;
      if (!res.success) {
        Swal.fire({
          title: "Akses Ditolak / Gagal",
          text: res.message || "Gagal memuat data Layanan BK.",
          icon: "error",
          confirmButtonColor: "#0d9488",
        }).then(() => {
          router.replace(isBkPortal ? "/beranda-bk" : "/beranda");
        });
        return;
      }
      setCatatanList(res.data.catatanList || []);
      setSiswaList(res.data.siswaList || []);
      setKelasList(res.data.kelasList || []);
      setLoading(false);
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (isPickerOpen) {
      setTimeout(() => pickerSearchRef.current?.focus(), 60);
    }
  }, [isPickerOpen]);

  const getWaLink = (number) => {
    if (!number) return null;
    let num = number.replace(/\D/g, "");
    if (num.startsWith("0")) num = "62" + num.substring(1);
    return `https://wa.me/${num}`;
  };

  const getStudentCatatanPath = (siswaId) => {
    const base = isBkPortal ? "/beranda-bk/siswa" : "/beranda/master/siswa";
    return `${base}/${siswaId}/catatan`;
  };

  const getKategoriStyle = (kategori) => {
    const meta = getBkKategoriMeta(kategori);
    let icon = <FileText size={14} />;
    if (kategori === "Pelanggaran") icon = <AlertTriangle size={14} />;
    else if (kategori === "Prestasi") icon = <Award size={14} />;
    else if (kategori === "Home Visit") icon = <Home size={14} />;
    else if (kategori === "Pemanggilan Orang Tua") icon = <PhoneCall size={14} />;
    else if (
      kategori?.includes("Konseling") ||
      kategori?.includes("Bimbingan") ||
      kategori === "Konsultasi"
    ) {
      icon = <MessageCircle size={14} />;
    }
    return {
      badge: meta.badge,
      border: meta.border,
      icon,
    };
  };

  const getStatusStyle = (status) => {
    if (status === "Selesai") return "bg-emerald-50 text-emerald-700 border-emerald-200";
    if (status === "Perlu Tindak Lanjut") return "bg-amber-50 text-amber-700 border-amber-200";
    if (status === "Dijadwalkan") return "bg-indigo-50 text-indigo-700 border-indigo-200";
    return "bg-blue-50 text-blue-700 border-blue-200";
  };

  // Filtered records for main view
  const filteredCatatan = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catatanList.filter((item) => {
      const itemKelasId = item.kelas_id || item.siswa?.kelas_id;
      const matchKelas = !filterKelas || String(itemKelasId || "") === String(filterKelas);
      const matchKat = !filterKategori || item.kategori === filterKategori;
      const matchStatus = !filterStatus || item.status === filterStatus;

      let matchDate = true;
      if (startDate || endDate) {
        const itemDate = new Date(item.tanggal).toISOString().split("T")[0];
        if (startDate && itemDate < startDate) matchDate = false;
        if (endDate && itemDate > endDate) matchDate = false;
      }

      const matchSearch =
        !q ||
        item.siswa?.nama?.toLowerCase().includes(q) ||
        item.siswa?.nisn?.toLowerCase().includes(q) ||
        item.kelas?.nama?.toLowerCase().includes(q) ||
        item.judul?.toLowerCase().includes(q) ||
        item.deskripsi?.toLowerCase().includes(q) ||
        item.tindakan?.toLowerCase().includes(q);

      return matchKelas && matchKat && matchStatus && matchDate && matchSearch;
    });
  }, [catatanList, filterKelas, filterKategori, filterStatus, startDate, endDate, search]);

  // Agenda & Tindak Lanjut list
  const agendaList = useMemo(() => {
    return filteredCatatan
      .filter((c) => c.status !== "Selesai")
      .sort((a, b) => new Date(a.tanggal) - new Date(b.tanggal));
  }, [filteredCatatan]);

  // Aggregated Student Points Leaderboard
  const poinSiswaList = useMemo(() => {
    const map = new Map();
    const q = search.trim().toLowerCase();

    for (const item of catatanList) {
      if (!item.siswa) continue;
      if (filterKelas && String(item.siswa.kelas_id) !== String(filterKelas)) continue;
      if (
        q &&
        !item.siswa.nama?.toLowerCase().includes(q) &&
        !item.siswa.nisn?.toLowerCase().includes(q)
      ) {
        continue;
      }

      if (!map.has(item.siswa.id)) {
        map.set(item.siswa.id, {
          siswa: item.siswa,
          totalCatatan: 0,
          pelanggaranCount: 0,
          prestasiCount: 0,
          agendaCount: 0,
          poinPelanggaran: 0,
          poinPrestasi: 0,
          skorBersih: 0,
          lastTanggal: item.tanggal,
        });
      }

      const row = map.get(item.siswa.id);
      row.totalCatatan += 1;
      if (item.kategori === "Pelanggaran") {
        row.pelanggaranCount += 1;
        row.poinPelanggaran += item.poin || 0;
      } else if (item.kategori === "Prestasi") {
        row.prestasiCount += 1;
        row.poinPrestasi += item.poin || 0;
      }
      if (item.status !== "Selesai") row.agendaCount += 1;
      row.skorBersih = row.poinPrestasi - row.poinPelanggaran;
      if (new Date(item.tanggal) > new Date(row.lastTanggal)) {
        row.lastTanggal = item.tanggal;
      }
    }

    return Array.from(map.values()).sort(
      (a, b) => b.poinPelanggaran - a.poinPelanggaran || b.totalCatatan - a.totalCatatan
    );
  }, [catatanList, filterKelas, search]);

  // Top Summary Metrics (all records in current month + pending agenda)
  const metrics = useMemo(() => {
    const now = new Date();
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const bulanIni = catatanList.filter((c) => {
      const d = new Date(c.tanggal);
      const itemYm = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      return itemYm === ym;
    }).length;
    const perluTindakLanjut = catatanList.filter((c) => c.status !== "Selesai").length;
    const totalPelanggaran = catatanList.filter((c) => c.kategori === "Pelanggaran").length;
    const totalPrestasi = catatanList.filter((c) => c.kategori === "Prestasi").length;
    return { bulanIni, perluTindakLanjut, totalPelanggaran, totalPrestasi };
  }, [catatanList]);

  // Autocomplete results for hybrid input
  const inlineSuggestions = useMemo(() => {
    const q = inlineQuery.trim().toLowerCase();
    if (!q) return [];
    const selectedIds = new Set(selectedSiswaList.map((s) => s.id));
    return siswaList
      .filter(
        (s) =>
          !selectedIds.has(s.id) &&
          (s.nama?.toLowerCase().includes(q) || s.nisn?.toLowerCase().includes(q))
      )
      .slice(0, 8);
  }, [inlineQuery, siswaList, selectedSiswaList]);

  // Modal Picker filtered students
  const pickerFilteredSiswa = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    return siswaList.filter((s) => {
      const matchKelas = !pickerKelas || String(s.kelas_id) === String(pickerKelas);
      const matchSearch =
        !q ||
        s.nama?.toLowerCase().includes(q) ||
        s.nisn?.toLowerCase().includes(q) ||
        s.kelas?.nama?.toLowerCase().includes(q);
      return matchKelas && matchSearch;
    });
  }, [siswaList, pickerKelas, pickerSearch]);

  const openAddModal = (defaultStatus = "Selesai") => {
    setSelectedSiswaList([]);
    setSelectedKelasId("");
    setInlineQuery("");
    setIsAutocompleteOpen(false);
    setFormData({
      id: null,
      kategori: "Konseling Individu",
      judul: "",
      deskripsi: "",
      poin: 0,
      tindakan: "",
      status: defaultStatus,
      tanggal: getTodayDateString(),
    });
    setIsFormOpen(true);
  };

  const openEditModal = (item, forceComplete = false) => {
    setSelectedSiswaList(item.siswa ? [item.siswa] : []);
    setSelectedKelasId(item.kelas_id ? String(item.kelas_id) : "");
    setInlineQuery("");
    setIsAutocompleteOpen(false);
    setFormData({
      id: item.id,
      kategori: item.kategori || "Konseling Individu",
      judul: item.judul || "",
      deskripsi: item.deskripsi || "",
      poin: item.poin || 0,
      tindakan: item.tindakan || "",
      status: forceComplete ? "Selesai" : item.status || "Selesai",
      tanggal: item.tanggal ? new Date(item.tanggal).toISOString().split("T")[0] : getTodayDateString(),
    });
    setIsFormOpen(true);
  };

  const openStudentPicker = () => {
    setPickerSearch("");
    setPickerKelas("");
    setIsMultiMode(selectedSiswaList.length > 1);
    setPickerDraftIds(selectedSiswaList.map((s) => s.id));
    setIsPickerOpen(true);
  };

  const handleSelectInlineSiswa = (siswaObj) => {
    if (formData.id) {
      setSelectedSiswaList([siswaObj]);
    } else if (!selectedSiswaList.some((s) => s.id === siswaObj.id)) {
      setSelectedSiswaList([...selectedSiswaList, siswaObj]);
    }
    setInlineQuery("");
    setIsAutocompleteOpen(false);
  };

  const handlePickerRowClick = (siswaObj) => {
    if (formData.id || !isMultiMode) {
      // Single click: pilih siswa & langsung tutup modal
      setSelectedSiswaList([siswaObj]);
      setInlineQuery("");
      setIsPickerOpen(false);
      return;
    }

    // Multi mode: toggle checkbox draft
    setPickerDraftIds((prev) =>
      prev.includes(siswaObj.id) ? prev.filter((id) => id !== siswaObj.id) : [...prev, siswaObj.id]
    );
  };

  const handleApplyPickerMulti = () => {
    const idSet = new Set(pickerDraftIds);
    const chosen = siswaList.filter((s) => idSet.has(s.id));
    setSelectedSiswaList(chosen);
    setIsPickerOpen(false);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const isKlasikal = formData.kategori === "Bimbingan Klasikal";
    if (isKlasikal) {
      if (!selectedKelasId) {
        Swal.fire("Pilih Kelas", "Silakan pilih kelas sasaran Bimbingan Klasikal terlebih dahulu.", "warning");
        return;
      }
    } else if (selectedSiswaList.length === 0) {
      Swal.fire("Pilih Siswa", "Silakan cari atau pilih minimal satu siswa terlebih dahulu.", "warning");
      return;
    }

    setSaving(true);
    const res = await saveLayananBkBatch({
      ...formData,
      siswa_ids: isKlasikal ? [] : selectedSiswaList.map((s) => s.id),
      kelas_id: isKlasikal ? selectedKelasId : null,
    });
    setSaving(false);

    if (res.success) {
      setIsFormOpen(false);
      Swal.fire({
        title: "Berhasil",
        text: res.message,
        icon: "success",
        timer: 1500,
        showConfirmButton: false,
      });
      fetchOverview();
    } else {
      Swal.fire("Gagal", res.message, "error");
    }
  };

  const handleDelete = (item) => {
    const targetLabel = item.siswa?.nama
      ? `milik ${item.siswa.nama}`
      : `untuk Kelas ${item.kelas?.nama || "-"}`;
    Swal.fire({
      title: "Hapus Catatan Layanan?",
      text: `Catatan "${item.judul}" ${targetLabel} akan dihapus permanen.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#e11d48",
      cancelButtonColor: "#64748b",
      confirmButtonText: "Ya, Hapus",
      cancelButtonText: "Batal",
    }).then(async (result) => {
      if (result.isConfirmed) {
        const res = await deleteCatatanBk(item.id, item.siswa_id);
        if (res.success) {
          Swal.fire({ title: "Terhapus", text: res.message, icon: "success", timer: 1300, showConfirmButton: false });
          fetchOverview();
        } else {
          Swal.fire("Gagal", res.message, "error");
        }
      }
    });
  };

  const handleOpenPdf = () => {
    const params = new URLSearchParams();
    if (filterKelas) params.set("kelasId", filterKelas);
    if (filterKategori) params.set("kategori", filterKategori);
    if (filterStatus) params.set("status", filterStatus);
    if (startDate) params.set("startDate", startDate);
    if (endDate) params.set("endDate", endDate);
    if (search.trim()) params.set("search", search.trim());
    const qs = params.toString();
    window.open(`/api/bk/layanan/pdf${qs ? `?${qs}` : ""}`, "_blank", "noopener,noreferrer");
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-[60vh]">
        <div className="w-10 h-10 border-4 border-teal-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  const hasActiveFilter = filterKelas || filterKategori || filterStatus || startDate || endDate || search;

  return (
    <div className="max-w-7xl mx-auto pb-20 space-y-6 animate-in fade-in duration-300">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-600 text-white flex items-center justify-center shadow-md shrink-0">
            <HeartHandshake size={26} />
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-800 tracking-tight">Layanan Bimbingan & Konseling (BK)</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Pusat pencatatan layanan konseling, agenda tindak lanjut, pantauan poin siswa, dan laporan rekap BK.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            onClick={handleOpenPdf}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-800 hover:bg-slate-900 text-white text-sm font-bold rounded-xl shadow-sm transition-colors"
            title="Cetak laporan rekap layanan BK sesuai filter aktif"
          >
            <Printer size={16} /> Cetak Laporan PDF
          </button>
          <button
            onClick={() => openAddModal(activeTab === "agenda" ? "Dijadwalkan" : "Selesai")}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold rounded-xl shadow-sm shadow-teal-200 transition-colors"
          >
            <Plus size={18} /> Catat Layanan BK
          </button>
        </div>
      </div>

      {/* 4 Summary Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Layanan Bulan Ini</div>
          <div className="text-2xl md:text-3xl font-black text-teal-700 mt-1">{metrics.bulanIni}</div>
          <div className="text-xs text-slate-500 mt-0.5">Total catatan tercatat</div>
        </div>
        <button
          onClick={() => setActiveTab("agenda")}
          className="bg-amber-50/70 hover:bg-amber-50 rounded-2xl border border-amber-200 p-4 shadow-sm text-left transition-colors"
        >
          <div className="text-[11px] font-bold text-amber-700 uppercase tracking-wider flex items-center justify-between">
            Agenda & Tindak Lanjut <CalendarClock size={14} />
          </div>
          <div className="text-2xl md:text-3xl font-black text-amber-700 mt-1">{metrics.perluTindakLanjut}</div>
          <div className="text-xs text-amber-600 mt-0.5 font-medium">Klik untuk pantau jadwal</div>
        </button>
        <div className="bg-rose-50/70 rounded-2xl border border-rose-200 p-4 shadow-sm">
          <div className="text-[11px] font-bold text-rose-600 uppercase tracking-wider">Kasus Pelanggaran</div>
          <div className="text-2xl md:text-3xl font-black text-rose-700 mt-1">{metrics.totalPelanggaran}</div>
          <div className="text-xs text-rose-600 mt-0.5">Total seluruh riwayat</div>
        </div>
        <div className="bg-emerald-50/70 rounded-2xl border border-emerald-200 p-4 shadow-sm">
          <div className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider">Catatan Prestasi</div>
          <div className="text-2xl md:text-3xl font-black text-emerald-700 mt-1">{metrics.totalPrestasi}</div>
          <div className="text-xs text-emerald-600 mt-0.5">Penghargaan & capaian</div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-2xl border border-slate-200 shadow-sm">
        <button
          onClick={() => setActiveTab("riwayat")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all ${
            activeTab === "riwayat"
              ? "bg-teal-600 text-white shadow-sm"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <ClipboardList size={16} /> Riwayat Layanan
          <span className={`text-xs px-2 py-0.5 rounded-full ${activeTab === "riwayat" ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"}`}>
            {filteredCatatan.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab("agenda")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all ${
            activeTab === "agenda"
              ? "bg-amber-500 text-white shadow-sm"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <CalendarClock size={16} /> Agenda & Tindak Lanjut
          {agendaList.length > 0 && (
            <span className={`text-xs px-2 py-0.5 rounded-full ${activeTab === "agenda" ? "bg-white/20 text-white" : "bg-amber-100 text-amber-700"}`}>
              {agendaList.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab("poin")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all ${
            activeTab === "poin"
              ? "bg-slate-800 text-white shadow-sm"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <Users size={16} /> Pantauan Poin Siswa
          <span className={`text-xs px-2 py-0.5 rounded-full ${activeTab === "poin" ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"}`}>
            {poinSiswaList.length}
          </span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap gap-3 items-center">
          {/* Search input with X clear button */}
          <div className="relative w-full sm:flex-1 sm:min-w-[220px]">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Cari nama siswa, NISN, judul layanan..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-9 py-2 border border-slate-200 rounded-xl text-sm font-medium outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-100"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                title="Bersihkan pencarian"
              >
                <X size={15} />
              </button>
            )}
          </div>

          <select
            value={filterKelas}
            onChange={(e) => setFilterKelas(e.target.value)}
            className="px-3.5 py-2 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 bg-white outline-none focus:border-teal-400"
          >
            <option value="">Semua Kelas</option>
            {kelasList.map((k) => (
              <option key={k.id} value={k.id}>
                {k.nama}
              </option>
            ))}
          </select>

          {activeTab !== "poin" && (
            <>
              <select
                value={filterKategori}
                onChange={(e) => setFilterKategori(e.target.value)}
                className="px-3.5 py-2 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 bg-white outline-none focus:border-teal-400"
              >
                <option value="">Semua Kategori</option>
                {KATEGORI_LIST.map((kat) => (
                  <option key={kat} value={kat}>
                    {kat}
                  </option>
                ))}
              </select>

              {activeTab === "riwayat" && (
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="px-3.5 py-2 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 bg-white outline-none focus:border-teal-400"
                >
                  <option value="">Semua Status</option>
                  {STATUS_LIST.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              )}
            </>
          )}
        </div>

        {activeTab !== "poin" && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-500">
              <span>Rentang Tanggal:</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 outline-none focus:border-teal-400"
              />
              <span>s/d</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 outline-none focus:border-teal-400"
              />
            </div>

            {hasActiveFilter && (
              <button
                type="button"
                onClick={() => {
                  setFilterKelas("");
                  setFilterKategori("");
                  setFilterStatus("");
                  setStartDate("");
                  setEndDate("");
                  setSearch("");
                }}
                className="text-xs font-bold text-rose-600 hover:text-rose-700 inline-flex items-center gap-1"
              >
                <X size={13} /> Reset Filter
              </button>
            )}
          </div>
        )}
      </div>

      {/* TAB 1 & TAB 2: Riwayat Layanan / Agenda & Tindak Lanjut */}
      {(activeTab === "riwayat" || activeTab === "agenda") && (
        <div className="space-y-3">
          {(activeTab === "riwayat" ? filteredCatatan : agendaList).length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-sm">
              <ClipboardList size={40} className="mx-auto text-slate-300 mb-3" />
              <h3 className="text-base font-bold text-slate-700">
                {activeTab === "agenda" ? "Tidak ada agenda atau kasus menggantung" : "Belum ada catatan layanan BK"}
              </h3>
              <p className="text-sm text-slate-500 mt-1">
                {hasActiveFilter
                  ? "Tidak ada data yang cocok dengan filter saat ini."
                  : "Klik tombol '+ Catat Layanan BK' untuk mulai mencatat atau menjadwalkan layanan."}
              </p>
            </div>
          ) : (
            (activeTab === "riwayat" ? filteredCatatan : agendaList).map((item) => {
              const style = getKategoriStyle(item.kategori);
              return (
                <div
                  key={item.id}
                  className={`bg-white rounded-2xl border border-slate-200 border-l-4 ${style.border} p-5 shadow-sm hover:shadow-md transition-shadow`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
                    <div className="space-y-1.5">
                      {/* Student / Class identity chip */}
                      <div className="flex flex-wrap items-center gap-2">
                        {item.siswa ? (
                          <>
                            <button
                              onClick={() => router.push(getStudentCatatanPath(item.siswa_id))}
                              className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-slate-100 hover:bg-teal-50 text-slate-800 hover:text-teal-700 font-bold text-xs transition-colors"
                              title="Buka buku catatan BK siswa ini"
                            >
                              <span>{item.siswa.nama}</span>
                              <span className="text-slate-400">•</span>
                              <span className="text-slate-600">{item.siswa.kelas?.nama || "-"}</span>
                              <ExternalLink size={12} />
                            </button>

                            {item.siswa.hp_ortu && (
                              <a
                                href={getWaLink(item.siswa.hp_ortu)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[11px] font-bold border border-emerald-200 transition-colors"
                                title={`WA Orang Tua: ${item.siswa.hp_ortu}`}
                              >
                                <PhoneCall size={11} /> WA Ortu
                              </a>
                            )}
                          </>
                        ) : (
                          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-indigo-50 text-indigo-800 border border-indigo-200 font-bold text-xs">
                            <Users size={13} />
                            <span>Kelas {item.kelas?.nama || "-"}</span>
                            <span className="text-indigo-400">•</span>
                            <span>Layanan Klasikal</span>
                          </span>
                        )}
                      </div>

                      {/* Badges */}
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border ${style.badge}`}
                        >
                          {style.icon}
                          {item.kategori}
                        </span>
                        {item.poin > 0 && (
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-black ${
                              item.kategori === "Pelanggaran"
                                ? "bg-rose-600 text-white"
                                : item.kategori === "Prestasi"
                                ? "bg-emerald-600 text-white"
                                : "bg-slate-700 text-white"
                            }`}
                          >
                            {item.kategori === "Pelanggaran" ? `-${item.poin}` : item.kategori === "Prestasi" ? `+${item.poin}` : item.poin} Poin
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border ${getStatusStyle(
                            item.status
                          )}`}
                        >
                          {item.status === "Selesai" ? <CheckCircle2 size={12} /> : <Clock size={12} />}
                          {item.status}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
                          <Calendar size={13} />
                          {new Date(item.tanggal).toLocaleDateString("id-ID", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {item.status !== "Selesai" && (
                        <button
                          onClick={() => openEditModal(item, true)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg shadow-sm transition-colors"
                          title="Tandai selesai dan catat hasil konseling/tindak lanjut"
                        >
                          <CheckCircle2 size={14} /> Catat Hasil / Selesaikan
                        </button>
                      )}
                      <button
                        onClick={() => openEditModal(item, false)}
                        className="p-2 text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                        title="Edit Catatan"
                      >
                        <Edit2 size={16} />
                      </button>
                      <button
                        onClick={() => handleDelete(item)}
                        className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                        title="Hapus Catatan"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>

                  <h3 className="text-base font-bold text-slate-800 mb-1.5">{item.judul}</h3>
                  <p className="text-sm text-slate-600 whitespace-pre-wrap leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-100">
                    {item.deskripsi}
                  </p>

                  {item.tindakan && item.tindakan.trim() !== "" && (
                    <div className="mt-2.5 p-3 rounded-xl bg-teal-50/60 border border-teal-100">
                      <span className="text-[11px] font-bold text-teal-700 uppercase tracking-wider block mb-0.5">
                        Tindak Lanjut / Kesepakatan:
                      </span>
                      <p className="text-sm text-teal-900 whitespace-pre-wrap">{item.tindakan}</p>
                    </div>
                  )}

                  <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      <UserCheck size={12} /> Pencatat: <b className="text-slate-600">{item.guru?.nama || "-"}</b>
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 3: Pantauan Poin Siswa */}
      {activeTab === "poin" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          {poinSiswaList.length === 0 ? (
            <div className="p-12 text-center text-slate-400 text-sm font-medium">
              Belum ada siswa yang memiliki riwayat poin atau catatan BK.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-500 uppercase tracking-wider">
                    <th className="p-4">Siswa</th>
                    <th className="p-4">Kelas</th>
                    <th className="p-4 text-center">Total Layanan</th>
                    <th className="p-4 text-center">Poin Pelanggaran</th>
                    <th className="p-4 text-center">Poin Prestasi</th>
                    <th className="p-4 text-center">Skor Bersih</th>
                    <th className="p-4 text-center">Agenda Aktif</th>
                    <th className="p-4 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {poinSiswaList.map((row) => (
                    <tr key={row.siswa.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="p-4">
                        <div className="font-bold text-slate-800">{row.siswa.nama}</div>
                        <div className="text-xs text-slate-400 font-mono">NISN: {row.siswa.nisn}</div>
                      </td>
                      <td className="p-4">
                        <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold">
                          {row.siswa.kelas?.nama || "-"}
                        </span>
                      </td>
                      <td className="p-4 text-center font-bold text-slate-700">{row.totalCatatan}</td>
                      <td className="p-4 text-center">
                        <span
                          className={`inline-block px-2.5 py-1 rounded-lg text-xs font-black ${
                            row.poinPelanggaran > 0
                              ? "bg-rose-50 text-rose-700 border border-rose-200"
                              : "text-slate-400"
                          }`}
                        >
                          -{row.poinPelanggaran}
                        </span>
                      </td>
                      <td className="p-4 text-center">
                        <span
                          className={`inline-block px-2.5 py-1 rounded-lg text-xs font-black ${
                            row.poinPrestasi > 0
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "text-slate-400"
                          }`}
                        >
                          +{row.poinPrestasi}
                        </span>
                      </td>
                      <td className="p-4 text-center">
                        <span
                          className={`font-black text-sm ${
                            row.skorBersih < 0
                              ? "text-rose-600"
                              : row.skorBersih > 0
                              ? "text-emerald-600"
                              : "text-slate-600"
                          }`}
                        >
                          {row.skorBersih}
                        </span>
                      </td>
                      <td className="p-4 text-center">
                        {row.agendaCount > 0 ? (
                          <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-700 text-xs font-bold">
                            {row.agendaCount} Aktif
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">-</span>
                        )}
                      </td>
                      <td className="p-4">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => router.push(getStudentCatatanPath(row.siswa.id))}
                            className="inline-flex items-center gap-1 px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-lg transition-colors"
                          >
                            <ClipboardList size={13} /> Buku BK
                          </button>
                          {row.siswa.hp_ortu && (
                            <a
                              href={getWaLink(row.siswa.hp_ortu)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-lg border border-emerald-200 transition-colors"
                              title={`WA Ortu: ${row.siswa.hp_ortu}`}
                            >
                              <PhoneCall size={14} />
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Modal Tambah / Edit Layanan BK dengan Hybrid Student Picker */}
      {isFormOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in"
          onClick={() => !saving && setIsFormOpen(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50 sticky top-0 z-10">
              <div>
                <h3 className="font-bold text-slate-800 text-lg">
                  {formData.id ? "Edit / Selesaikan Layanan BK" : "Catat Layanan BK"}
                </h3>
                <p className="text-xs text-slate-500">
                  {formData.id
                    ? "Perbarui rincian layanan atau tandai agenda telah selesai."
                    : "Bisa memilih 1 siswa langsung atau beberapa siswa sekaligus (layanan kelompok)."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => !saving && setIsFormOpen(false)}
                className="w-8 h-8 rounded-full hover:bg-slate-200 flex items-center justify-center text-slate-500"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 md:p-6 space-y-5 bg-white">
              {/* Target Selector: Class dropdown for Bimbingan Klasikal OR Hybrid Student Selector */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-2.5">
                {formData.kategori === "Bimbingan Klasikal" ? (
                  <>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                      Kelas Sasaran (Bimbingan Klasikal) *
                    </label>
                    <select
                      value={selectedKelasId}
                      onChange={(e) => setSelectedKelasId(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white border-2 border-slate-300 rounded-xl text-sm font-bold text-slate-800 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 transition-colors"
                    >
                      <option value="">-- Pilih Kelas --</option>
                      {kelasList.map((k) => (
                        <option key={k.id} value={String(k.id)}>
                          {k.nama}
                        </option>
                      ))}
                    </select>
                  </>
                ) : (
                  <>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                      Siswa Terkait * {selectedSiswaList.length > 0 && `(${selectedSiswaList.length} dipilih)`}
                    </label>

                    {/* Selected Student Chips */}
                    {selectedSiswaList.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {selectedSiswaList.map((s) => (
                          <div
                            key={s.id}
                            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-teal-50 border border-teal-300 text-teal-800 text-xs font-bold shadow-xs"
                          >
                            <span>
                              {s.nama} ({s.kelas?.nama || "-"})
                            </span>
                            {!formData.id && (
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedSiswaList((prev) => prev.filter((item) => item.id !== s.id))
                                }
                                className="text-teal-500 hover:text-rose-600 transition-colors"
                                title="Hapus siswa ini dari pilihan"
                              >
                                <X size={14} />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Hybrid Row: Autocomplete Ketik Langsung + Tombol Pilih dari Daftar */}
                    <div className="flex flex-col sm:flex-row gap-2">
                      <div className="relative flex-1">
                        <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                        <input
                          type="text"
                          value={inlineQuery}
                          onFocus={() => setIsAutocompleteOpen(true)}
                          onBlur={() => setTimeout(() => setIsAutocompleteOpen(false), 180)}
                          onChange={(e) => {
                            setInlineQuery(e.target.value);
                            setIsAutocompleteOpen(true);
                          }}
                          placeholder={
                            selectedSiswaList.length > 0 && !formData.id
                              ? "Ketik untuk tambah siswa lain (opsional)..."
                              : "Ketik nama atau NISN siswa..."
                          }
                          className="w-full pl-9 pr-8 py-2.5 bg-white border-2 border-slate-300 rounded-xl text-sm font-medium text-slate-800 placeholder:text-slate-400 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 transition-colors"
                        />
                        {inlineQuery && (
                          <button
                            type="button"
                            onClick={() => setInlineQuery("")}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                          >
                            <X size={14} />
                          </button>
                        )}

                        {/* Instant Autocomplete Dropdown */}
                        {isAutocompleteOpen && inlineQuery.trim() !== "" && (
                          <div className="absolute left-0 right-0 top-full mt-1 bg-white border-2 border-slate-300 rounded-xl shadow-xl z-30 max-h-60 overflow-y-auto divide-y divide-slate-100">
                            {inlineSuggestions.length === 0 ? (
                              <div className="p-3 text-xs text-slate-500 text-center">
                                Siswa tidak ditemukan. Coba tombol &ldquo;Pilih dari Daftar&rdquo;.
                              </div>
                            ) : (
                              inlineSuggestions.map((s) => (
                                <button
                                  key={s.id}
                                  type="button"
                                  onMouseDown={(e) => {
                                    e.preventDefault();
                                    handleSelectInlineSiswa(s);
                                  }}
                                  className="w-full px-3.5 py-2.5 text-left hover:bg-teal-50 flex items-center justify-between gap-2 transition-colors"
                                >
                                  <div>
                                    <div className="text-sm font-bold text-slate-800">{s.nama}</div>
                                    <div className="text-[11px] text-slate-500">NISN: {s.nisn}</div>
                                  </div>
                                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-bold shrink-0">
                                    {s.kelas?.nama || "-"}
                                  </span>
                                </button>
                              ))
                            )}
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={openStudentPicker}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold rounded-xl shrink-0 transition-colors shadow-sm"
                      >
                        <Users size={15} /> Pilih dari Daftar
                      </button>
                    </div>
                  </>
                )}
              </div>

              {/* Kategori & Tanggal */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Kategori Layanan *
                  </label>
                  <select
                    value={formData.kategori}
                    onChange={(e) => {
                      const nextKat = e.target.value;
                      setFormData({
                        ...formData,
                        kategori: nextKat,
                        poin: nextKat === "Pelanggaran" || nextKat === "Prestasi" ? formData.poin : 0,
                      });
                    }}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border-2 border-slate-300 rounded-xl text-sm font-bold text-slate-800 outline-none focus:bg-white focus:border-teal-500 focus:ring-2 focus:ring-teal-100 transition-colors"
                  >
                    {KATEGORI_LIST.map((kat) => (
                      <option key={kat} value={kat}>
                        {kat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    {formData.status === "Dijadwalkan" ? "Tanggal Jadwal Pertemuan *" : "Tanggal Kejadian / Layanan *"}
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.tanggal}
                    onChange={(e) => setFormData({ ...formData, tanggal: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border-2 border-slate-300 rounded-xl text-sm font-medium text-slate-800 outline-none focus:bg-white focus:border-teal-500 focus:ring-2 focus:ring-teal-100 transition-colors"
                  />
                </div>
              </div>

              {/* Status & Poin */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Status Layanan
                  </label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border-2 border-slate-300 rounded-xl text-sm font-bold text-slate-800 outline-none focus:bg-white focus:border-teal-500 focus:ring-2 focus:ring-teal-100 transition-colors"
                  >
                    {STATUS_LIST.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Poin {formData.kategori === "Pelanggaran" ? "(Pengurang)" : formData.kategori === "Prestasi" ? "(Penambah)" : "(Opsional)"}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formData.poin}
                    onChange={(e) => setFormData({ ...formData, poin: Math.max(0, parseInt(e.target.value) || 0) })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border-2 border-slate-300 rounded-xl text-sm font-bold text-slate-800 outline-none focus:bg-white focus:border-teal-500 focus:ring-2 focus:ring-teal-100 transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Judul / Topik Layanan *
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    value={formData.judul}
                    onChange={(e) => setFormData({ ...formData, judul: e.target.value })}
                    placeholder="Contoh: Bimbingan kedisiplinan / Konseling pilihan karier / Home Visit..."
                    className="w-full px-3.5 py-2.5 pr-9 bg-slate-50 border-2 border-slate-300 rounded-xl text-sm font-semibold text-slate-800 placeholder:text-slate-400 outline-none focus:bg-white focus:border-teal-500 focus:ring-2 focus:ring-teal-100 transition-colors"
                  />
                  {formData.judul && (
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, judul: "" })}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Uraian / Kronologi / Hasil Konseling *
                </label>
                <textarea
                  rows={3}
                  required
                  value={formData.deskripsi}
                  onChange={(e) => setFormData({ ...formData, deskripsi: e.target.value })}
                  placeholder="Tuliskan detail topik, permasalahan, atau hasil konseling..."
                  className="w-full px-3.5 py-2.5 bg-slate-50 border-2 border-slate-300 rounded-xl text-sm text-slate-800 placeholder:text-slate-400 outline-none focus:bg-white focus:border-teal-500 focus:ring-2 focus:ring-teal-100 resize-none transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Tindak Lanjut / Kesepakatan (Opsional)
                </label>
                <textarea
                  rows={2}
                  value={formData.tindakan}
                  onChange={(e) => setFormData({ ...formData, tindakan: e.target.value })}
                  placeholder="Contoh: Pendampingan lanjutan minggu depan, surat pernyataan, hubungi orang tua..."
                  className="w-full px-3.5 py-2.5 bg-slate-50 border-2 border-slate-300 rounded-xl text-sm text-slate-800 placeholder:text-slate-400 outline-none focus:bg-white focus:border-teal-500 focus:ring-2 focus:ring-teal-100 resize-none transition-colors"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setIsFormOpen(false)}
                  className="px-5 py-2.5 rounded-xl font-bold text-sm text-slate-600 bg-slate-100 hover:bg-slate-200"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2.5 rounded-xl font-bold text-sm text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-50 shadow-sm shadow-teal-200"
                >
                  {saving ? "Menyimpan..." : "Simpan Layanan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Picker Daftar Siswa (Opsi B: Search + Filter Kelas + Mode Kelompok) */}
      {isPickerOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-in fade-in"
          onClick={() => setIsPickerOpen(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[88vh] flex flex-col border border-slate-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 md:p-5 border-b border-slate-100 bg-slate-50 flex items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-slate-800 text-base md:text-lg flex items-center gap-2">
                  <Users size={18} className="text-teal-600" /> Pilih Siswa
                </h3>
                <p className="text-xs text-slate-500">
                  {isMultiMode
                    ? "Mode Kelompok aktif: centang beberapa siswa lalu klik Terapkan."
                    : "Klik langsung pada nama siswa untuk memilih dan menutup jendela ini."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsPickerOpen(false)}
                className="w-8 h-8 rounded-full hover:bg-slate-200 flex items-center justify-center text-slate-500"
              >
                <X size={18} />
              </button>
            </div>

            {/* Filter Kelas, Search & Toggle Mode Kelompok */}
            <div className="p-4 border-b border-slate-100 space-y-3 bg-white">
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    ref={pickerSearchRef}
                    type="text"
                    value={pickerSearch}
                    onChange={(e) => setPickerSearch(e.target.value)}
                    placeholder="Cari nama atau NISN siswa..."
                    className="w-full pl-10 pr-9 py-2.5 border border-slate-200 rounded-xl text-sm font-medium outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-100"
                  />
                  {pickerSearch && (
                    <button
                      type="button"
                      onClick={() => setPickerSearch("")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>

                <select
                  value={pickerKelas}
                  onChange={(e) => setPickerKelas(e.target.value)}
                  className="px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 bg-white outline-none focus:border-teal-400"
                >
                  <option value="">Semua Kelas</option>
                  {kelasList.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.nama}
                    </option>
                  ))}
                </select>
              </div>

              {!formData.id && (
                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => setIsMultiMode((v) => !v)}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                      isMultiMode
                        ? "bg-teal-50 text-teal-700 border-teal-300"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    <ListChecks size={14} />
                    {isMultiMode ? "Mode Pilih Banyak (Kelompok): Aktif" : "Aktifkan Mode Pilih Banyak (Kelompok)"}
                  </button>
                  <span className="text-xs text-slate-400 font-medium">
                    {pickerFilteredSiswa.length} siswa ditampilkan
                  </span>
                </div>
              )}
            </div>

            {/* List Siswa */}
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 p-2">
              {pickerFilteredSiswa.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-400">
                  Tidak ada siswa yang sesuai pencarian.
                </div>
              ) : (
                pickerFilteredSiswa.map((s) => {
                  const isChecked = isMultiMode
                    ? pickerDraftIds.includes(s.id)
                    : selectedSiswaList.some((sel) => sel.id === s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => handlePickerRowClick(s)}
                      className={`w-full px-3.5 py-3 rounded-xl flex items-center gap-3 text-left transition-colors ${
                        isChecked ? "bg-teal-50/90 hover:bg-teal-100/70" : "hover:bg-slate-50"
                      }`}
                    >
                      {isMultiMode && (
                        <div
                          className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                            isChecked
                              ? "bg-teal-600 border-teal-600 text-white"
                              : "border-slate-300 bg-white"
                          }`}
                        >
                          {isChecked && <Check size={13} />}
                        </div>
                      )}

                      <div className="w-10 h-10 rounded-full overflow-hidden bg-slate-200 flex items-center justify-center font-bold text-slate-600 text-sm shrink-0">
                        {s.foto ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={s.foto} alt={s.nama} className="w-full h-full object-cover" />
                        ) : (
                          s.nama?.charAt(0).toUpperCase() || "S"
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="font-bold text-slate-800 text-sm truncate">{s.nama}</div>
                        <div className="text-xs text-slate-500 font-mono">NISN: {s.nisn}</div>
                      </div>

                      <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold shrink-0">
                        {s.kelas?.nama || "-"}
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            {isMultiMode && (
              <div className="p-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between gap-3">
                <span className="text-xs font-bold text-slate-600">
                  {pickerDraftIds.length} siswa dipilih
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setIsPickerOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-100"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={handleApplyPickerMulti}
                    className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 shadow-sm"
                  >
                    Terapkan Pilihan ({pickerDraftIds.length})
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
