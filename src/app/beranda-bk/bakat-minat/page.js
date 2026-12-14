"use client";

import { useState, useEffect, useMemo } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  getBakatMinatDashboardData,
  saveBakatMinatTes,
  toggleBakatMinatStatus,
  deleteBakatMinatTes,
  getBakatMinatDetailAndResults,
  saveBakatMinatButir,
  deleteBakatMinatButir,
  seedBakatMinatTemplateButir,
  getDeletedBakatMinatTes,
  restoreBakatMinatTes,
  permanentDeleteBakatMinatTes,
} from "@/actions/bakat-minat";
import { RIASEC_DIMENSI_LIST, RIASEC_META } from "@/utils/bakat-minat-template";
import { parseTargetKelasIds, getTargetKelasList, formatTargetKelasText } from "@/utils/bk-categories";
import {
  Compass,
  Plus,
  Edit2,
  Trash2,
  Printer,
  BarChart3,
  ListChecks,
  Users,
  CheckCircle2,
  Power,
  Sparkles,
  Search,
  X,
  Eye,
  PhoneCall,
  ClipboardList,
  AlertCircle,
  Briefcase,
  GraduationCap,
  RotateCcw,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import Swal from "sweetalert2";

export default function BakatMinatBkPage() {
  const router = useRouter();
  const pathname = usePathname();
  const isBkPortal = pathname?.startsWith("/beranda-bk");

  const [loading, setLoading] = useState(true);
  const [tesList, setTesList] = useState([]);
  const [deletedCount, setDeletedCount] = useState(0);
  const [kelasList, setKelasList] = useState([]);
  const [selectedTesId, setSelectedTesId] = useState(null);

  // Modal Tong Sampah
  const [isTrashOpen, setIsTrashOpen] = useState(false);
  const [trashLoading, setTrashLoading] = useState(false);
  const [deletedTes, setDeletedTes] = useState([]);

  const [detailLoading, setDetailLoading] = useState(false);
  const [tesDetail, setTesDetail] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [filterKelas, setFilterKelas] = useState("");
  const [activeTab, setActiveTab] = useState("hasil"); // hasil | butir | belum

  // Modal Buat / Edit Tes
  const [isTesModalOpen, setIsTesModalOpen] = useState(false);
  const [savingTes, setSavingTes] = useState(false);
  const [tesForm, setTesForm] = useState({
    id: null,
    judul: "",
    deskripsi: "",
    tahun_ajaran: "2025/2026",
    target_kelas_ids: [],
    is_active: true,
    withDefaultTemplate: true,
  });

  // Modal Butir
  const [isButirModalOpen, setIsButirModalOpen] = useState(false);
  const [savingButir, setSavingButir] = useState(false);
  const [butirForm, setButirForm] = useState({
    id: null,
    dimensi: "R",
    urutan: 1,
    pernyataan: "",
  });

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState("");
  const [filterDimensiDominan, setFilterDimensiDominan] = useState("");
  const [filterDimensiButir, setFilterDimensiButir] = useState("");
  const [selectedSiswaResult, setSelectedSiswaResult] = useState(null);

  const loadDetail = async (id, kelasVal = filterKelas) => {
    if (!id) {
      setTesDetail(null);
      setAnalysis(null);
      return;
    }
    setDetailLoading(true);
    const res = await getBakatMinatDetailAndResults(id, kelasVal || null);
    if (res.success) {
      setTesDetail(res.data.tes);
      setAnalysis(res.data.analysis);
    }
    setDetailLoading(false);
  };

  const refreshDashboard = async (preferredId = null) => {
    const res = await getBakatMinatDashboardData();
    if (!res.success) {
      Swal.fire("Akses Ditolak", res.message || "Gagal memuat data Tes Bakat Minat.", "error").then(() => {
        router.replace(isBkPortal ? "/beranda-bk" : "/beranda");
      });
      return;
    }
    const list = res.data.tesList || [];
    setTesList(list);
    setDeletedCount(res.data.deletedCount || 0);
    setKelasList(res.data.kelasList || []);

    const targetId =
      preferredId ||
      (selectedTesId && list.some((t) => t.id === selectedTesId) ? selectedTesId : list[0]?.id || null);

    setSelectedTesId(targetId);
    if (targetId) {
      await loadDetail(targetId, filterKelas);
    } else {
      setTesDetail(null);
      setAnalysis(null);
    }
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    getBakatMinatDashboardData().then((res) => {
      if (!active) return;
      if (!res.success) {
        Swal.fire("Akses Ditolak", res.message || "Gagal memuat data Tes Bakat Minat.", "error").then(() => {
          router.replace(isBkPortal ? "/beranda-bk" : "/beranda");
        });
        return;
      }
      const list = res.data.tesList || [];
      setTesList(list);
      setDeletedCount(res.data.deletedCount || 0);
      setKelasList(res.data.kelasList || []);
      const firstId = list[0]?.id || null;
      setSelectedTesId(firstId);
      setLoading(false);

      if (firstId) {
        getBakatMinatDetailAndResults(firstId, null).then((dRes) => {
          if (!active) return;
          if (dRes.success) {
            setTesDetail(dRes.data.tes);
            setAnalysis(dRes.data.analysis);
          }
        });
      }
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectTes = (id) => {
    const numId = parseInt(id, 10) || null;
    setSelectedTesId(numId);
    const chosen = tesList.find((t) => t.id === numId);
    const targetIds = parseTargetKelasIds(chosen?.target_kelas);
    const parsedFilter = filterKelas ? parseInt(filterKelas, 10) : null;
    const nextFilter =
      parsedFilter && targetIds.length > 0 && !targetIds.includes(parsedFilter) ? "" : filterKelas;
    if (nextFilter !== filterKelas) setFilterKelas(nextFilter);
    loadDetail(numId, nextFilter);
  };

  const handleFilterKelasChange = (val) => {
    setFilterKelas(val);
    if (selectedTesId) loadDetail(selectedTesId, val);
  };

  const openCreateTesModal = () => {
    setTesForm({
      id: null,
      judul: "Tes Bakat & Minat RIASEC",
      deskripsi: "Pemetaan minat & bakat siswa berbasis teori Holland (Realistic, Investigative, Artistic, Social, Enterprising, Conventional).",
      tahun_ajaran: "2025/2026",
      target_kelas_ids: [],
      is_active: true,
      withDefaultTemplate: true,
    });
    setIsTesModalOpen(true);
  };

  const openEditTesModal = () => {
    if (!tesDetail) return;
    const targetIds = tesDetail.target_kelas
      ? tesDetail.target_kelas
          .split(",")
          .map((x) => parseInt(x.trim(), 10))
          .filter((x) => !Number.isNaN(x))
      : [];
    setTesForm({
      id: tesDetail.id,
      judul: tesDetail.judul || "",
      deskripsi: tesDetail.deskripsi || "",
      tahun_ajaran: tesDetail.tahun_ajaran || "",
      target_kelas_ids: targetIds,
      is_active: tesDetail.is_active !== false,
      withDefaultTemplate: false,
    });
    setIsTesModalOpen(true);
  };

  const handleSaveTes = async (e) => {
    e.preventDefault();
    setSavingTes(true);
    const res = await saveBakatMinatTes(tesForm);
    setSavingTes(false);
    if (res.success) {
      setIsTesModalOpen(false);
      Swal.fire({ title: "Berhasil", text: res.message, icon: "success", timer: 1500, showConfirmButton: false });
      await refreshDashboard(res.id);
    } else {
      Swal.fire("Gagal", res.message, "error");
    }
  };

  const handleToggleStatus = async () => {
    if (!tesDetail) return;
    const res = await toggleBakatMinatStatus(tesDetail.id, !tesDetail.is_active);
    if (res.success) {
      Swal.fire({ title: "Berhasil", text: res.message, icon: "success", timer: 1200, showConfirmButton: false });
      await refreshDashboard(tesDetail.id);
    } else {
      Swal.fire("Gagal", res.message, "error");
    }
  };

  const handleDeleteTes = () => {
    if (!tesDetail) return;
    Swal.fire({
      title: "Pindahkan ke Tong Sampah?",
      html: `<p class="text-sm text-slate-600 mb-2">Tes <b>"${tesDetail.judul}"</b> akan dipindahkan ke <b>Tong Sampah</b>. Data butir dan hasil siswa tetap tersimpan aman dan masih bisa dipulihkan.</p><p class="text-xs font-semibold text-rose-600">Ketik <b>HAPUS</b> di bawah ini untuk konfirmasi:</p>`,
      icon: "warning",
      input: "text",
      inputPlaceholder: "Ketik HAPUS",
      inputAttributes: {
        autocapitalize: "off",
        autocomplete: "off",
      },
      showCancelButton: true,
      confirmButtonColor: "#e11d48",
      cancelButtonColor: "#64748b",
      confirmButtonText: "Ya, Pindahkan ke Tong Sampah",
      cancelButtonText: "Batal",
      inputValidator: (value) => {
        if ((value || "").trim().toUpperCase() !== "HAPUS") {
          return 'Konfirmasi gagal! Ketik "HAPUS" untuk melanjutkan.';
        }
      },
    }).then(async (result) => {
      if (result.isConfirmed) {
        const res = await deleteBakatMinatTes(tesDetail.id);
        if (res.success) {
          Swal.fire({ title: "Dipindahkan ke Tong Sampah", text: res.message, icon: "success", timer: 1600, showConfirmButton: false });
          await refreshDashboard();
        } else {
          Swal.fire("Gagal", res.message, "error");
        }
      }
    });
  };

  const openTrashModal = async () => {
    setIsTrashOpen(true);
    setTrashLoading(true);
    const res = await getDeletedBakatMinatTes();
    if (res.success) {
      setDeletedTes(res.data || []);
    } else {
      Swal.fire("Gagal", res.message || "Gagal memuat tong sampah.", "error");
    }
    setTrashLoading(false);
  };

  const handleRestoreTes = async (item) => {
    const res = await restoreBakatMinatTes(item.id);
    if (res.success) {
      Swal.fire({ title: "Dipulihkan", text: res.message, icon: "success", timer: 1500, showConfirmButton: false });
      setIsTrashOpen(false);
      await refreshDashboard(res.id);
    } else {
      Swal.fire("Gagal", res.message, "error");
    }
  };

  const handlePermanentDeleteTes = (item) => {
    Swal.fire({
      title: "Hapus Permanen?",
      html: `<p class="text-sm text-slate-600 mb-2">Tes <b>"${item.judul}"</b> beserta seluruh butir dan <b>${item._count?.respon || 0}</b> hasil siswa akan dihapus permanen dan <b>tidak dapat dikembalikan</b>.</p><p class="text-xs font-semibold text-rose-600">Ketik <b>PERMANEN</b> di bawah ini untuk melanjutkan:</p>`,
      icon: "error",
      input: "text",
      inputPlaceholder: "Ketik PERMANEN",
      inputAttributes: {
        autocapitalize: "off",
        autocomplete: "off",
      },
      showCancelButton: true,
      confirmButtonColor: "#be123c",
      cancelButtonColor: "#64748b",
      confirmButtonText: "Hapus Permanen",
      cancelButtonText: "Batal",
      inputValidator: (value) => {
        if ((value || "").trim().toUpperCase() !== "PERMANEN") {
          return 'Konfirmasi gagal! Ketik "PERMANEN" untuk menghapus selamanya.';
        }
      },
    }).then(async (result) => {
      if (result.isConfirmed) {
        const res = await permanentDeleteBakatMinatTes(item.id);
        if (res.success) {
          Swal.fire({ title: "Dihapus Permanen", text: res.message, icon: "success", timer: 1500, showConfirmButton: false });
          const trashRes = await getDeletedBakatMinatTes();
          if (trashRes.success) setDeletedTes(trashRes.data || []);
          await refreshDashboard();
        } else {
          Swal.fire("Gagal", res.message, "error");
        }
      }
    });
  };

  const openAddButirModal = () => {
    setButirForm({
      id: null,
      dimensi: filterDimensiButir || "R",
      urutan: (tesDetail?.butirs?.length || 0) + 1,
      pernyataan: "",
    });
    setIsButirModalOpen(true);
  };

  const openEditButirModal = (b) => {
    setButirForm({
      id: b.id,
      dimensi: b.dimensi,
      urutan: b.urutan,
      pernyataan: b.pernyataan,
    });
    setIsButirModalOpen(true);
  };

  const handleSaveButir = async (e) => {
    e.preventDefault();
    if (!selectedTesId) return;
    setSavingButir(true);
    const res = await saveBakatMinatButir({
      ...butirForm,
      tes_id: selectedTesId,
    });
    setSavingButir(false);
    if (res.success) {
      setIsButirModalOpen(false);
      Swal.fire({ title: "Tersimpan", text: res.message, icon: "success", timer: 1200, showConfirmButton: false });
      await refreshDashboard(selectedTesId);
    } else {
      Swal.fire("Gagal", res.message, "error");
    }
  };

  const handleDeleteButir = (b) => {
    Swal.fire({
      title: "Hapus Butir Pernyataan?",
      text: b.pernyataan,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#e11d48",
      cancelButtonColor: "#64748b",
      confirmButtonText: "Ya, Hapus",
      cancelButtonText: "Batal",
    }).then(async (result) => {
      if (result.isConfirmed) {
        const res = await deleteBakatMinatButir(b.id);
        if (res.success) {
          await refreshDashboard(selectedTesId);
        } else {
          Swal.fire("Gagal", res.message, "error");
        }
      }
    });
  };

  const handleSeedTemplate = () => {
    if (!selectedTesId) return;
    Swal.fire({
      title: "Muat 30 Butir RIASEC Standar?",
      text: "30 butir tes bakat minat RIASEC standar akan ditambahkan ke instrumen tes ini.",
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#4f46e5",
      cancelButtonColor: "#64748b",
      confirmButtonText: "Ya, Muat Template",
      cancelButtonText: "Batal",
    }).then(async (result) => {
      if (result.isConfirmed) {
        const res = await seedBakatMinatTemplateButir(selectedTesId);
        if (res.success) {
          Swal.fire({ title: "Berhasil", text: res.message, icon: "success", timer: 1500, showConfirmButton: false });
          await refreshDashboard(selectedTesId);
        } else {
          Swal.fire("Gagal", res.message, "error");
        }
      }
    });
  };

  const handleOpenPdf = () => {
    if (!selectedTesId) return;
    const params = new URLSearchParams({ tesId: String(selectedTesId) });
    if (filterKelas) params.set("kelasId", filterKelas);
    window.open(`/api/bk/bakat-minat/pdf?${params.toString()}`, "_blank", "noopener,noreferrer");
  };

  const getWaLink = (number) => {
    if (!number) return null;
    let num = number.replace(/\D/g, "");
    if (num.startsWith("0")) num = "62" + num.substring(1);
    return `https://wa.me/${num}`;
  };

  const filteredResponden = useMemo(() => {
    if (!analysis) return [];
    const q = searchQuery.trim().toLowerCase();
    return analysis.respondenSiswa.filter((r) => {
      const matchDim = !filterDimensiDominan || r.dominantCode === filterDimensiDominan;
      const matchSearch =
        !q ||
        r.siswa.nama?.toLowerCase().includes(q) ||
        r.siswa.nisn?.toLowerCase().includes(q) ||
        r.hollandCode?.toLowerCase().includes(q) ||
        r.dominantNama?.toLowerCase().includes(q);
      return matchDim && matchSearch;
    });
  }, [analysis, filterDimensiDominan, searchQuery]);

  const filteredBelum = useMemo(() => {
    if (!analysis) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return analysis.belumMengisiSiswa;
    return analysis.belumMengisiSiswa.filter(
      (s) =>
        s.nama?.toLowerCase().includes(q) ||
        s.nisn?.toLowerCase().includes(q) ||
        s.kelas?.nama?.toLowerCase().includes(q)
    );
  }, [analysis, searchQuery]);

  const filteredButirs = useMemo(() => {
    if (!tesDetail?.butirs) return [];
    if (!filterDimensiButir) return tesDetail.butirs;
    return tesDetail.butirs.filter((b) => b.dimensi === filterDimensiButir);
  }, [tesDetail, filterDimensiButir]);

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-[60vh]">
        <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto pb-20 space-y-6 animate-in fade-in duration-300">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 text-white flex items-center justify-center shadow-md shrink-0">
            <Compass size={26} />
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-800 tracking-tight">Tes Bakat & Minat (RIASEC)</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Pemetaan potensi siswa berbasis 6 dimensi Holland (Realistic, Investigative, Artistic, Social, Enterprising, Conventional).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            onClick={openTrashModal}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 bg-white hover:bg-rose-50 text-slate-700 hover:text-rose-700 border border-slate-200 hover:border-rose-200 text-sm font-bold rounded-xl shadow-sm transition-colors"
            title="Lihat tes yang dihapus & pulihkan"
          >
            <Trash2 size={16} />
            <span>Tong Sampah</span>
            {deletedCount > 0 && (
              <span className="px-1.5 py-0.5 text-[11px] font-bold bg-rose-100 text-rose-700 rounded-md">
                {deletedCount}
              </span>
            )}
          </button>
          {selectedTesId && (
            <button
              onClick={handleOpenPdf}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-800 hover:bg-slate-900 text-white text-sm font-bold rounded-xl shadow-sm transition-colors"
            >
              <Printer size={16} /> Cetak Laporan PDF
            </button>
          )}
          <button
            onClick={openCreateTesModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold rounded-xl shadow-sm shadow-indigo-200 transition-colors"
          >
            <Plus size={18} /> Buat Tes Bakat Minat
          </button>
        </div>
      </div>

      {tesList.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-sm">
          <Compass size={44} className="mx-auto text-slate-300 mb-3" />
          <h3 className="text-lg font-bold text-slate-700">Belum Ada Tes Bakat & Minat</h3>
          <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
            Klik <b>&ldquo;Buat Tes Bakat Minat&rdquo;</b> untuk membuat instrumen baru. Tersedia 30 butir template RIASEC siap pakai beserta analisis & rekomendasi jurusan otomatis.
          </p>
        </div>
      ) : (
        <>
          {/* Selector Bar Tes */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3 flex-1">
                <div className="w-full sm:min-w-[280px] sm:flex-1 max-w-xl">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Pilih Instrumen Tes
                  </label>
                  <select
                    value={selectedTesId || ""}
                    onChange={(e) => handleSelectTes(e.target.value)}
                    className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm font-bold text-slate-800 bg-white outline-none focus:border-indigo-400"
                  >
                    {tesList.map((t) => {
                      const kelasInfo = formatTargetKelasText(t.target_kelas, kelasList, 2);
                      return (
                        <option key={t.id} value={t.id}>
                          {t.is_active ? "● [Aktif] " : "○ [Nonaktif] "}
                          {t.judul} {t.tahun_ajaran ? `(${t.tahun_ajaran})` : ""} •{" "}
                          {t.target_kelas ? `Kelas: ${kelasInfo}` : "Semua Kelas"} — {t._count?.respon || 0} Siswa
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div className="w-full sm:w-auto sm:min-w-[180px]">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Filter Analisis per Kelas
                  </label>
                  <select
                    value={filterKelas}
                    onChange={(e) => handleFilterKelasChange(e.target.value)}
                    className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 bg-white outline-none focus:border-indigo-400"
                  >
                    <option value="">Semua Kelas Sasaran</option>
                    {getTargetKelasList(tesDetail?.target_kelas, kelasList).map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.nama}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {tesDetail && (
                <div className="flex flex-wrap items-center gap-2 pt-2 lg:pt-4">
                  <button
                    onClick={handleToggleStatus}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-colors ${
                      tesDetail.is_active
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                        : "bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200"
                    }`}
                  >
                    <Power size={14} /> {tesDetail.is_active ? "Aktif (Nonaktifkan)" : "Nonaktif (Aktifkan)"}
                  </button>
                  <button
                    onClick={openEditTesModal}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100"
                  >
                    <Edit2 size={14} /> Edit Info
                  </button>
                  <button
                    onClick={handleDeleteTes}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100"
                  >
                    <Trash2 size={14} /> Hapus
                  </button>
                </div>
              )}
            </div>

            {tesDetail && (
              <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 text-xs">
                <span className="font-bold text-slate-500 uppercase tracking-wider text-[10px] mr-1">
                  Sasaran Kelas:
                </span>
                {parseTargetKelasIds(tesDetail.target_kelas).length === 0 ? (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                    Semua Kelas
                  </span>
                ) : (
                  getTargetKelasList(tesDetail.target_kelas, kelasList).map((k) => (
                    <span
                      key={k.id}
                      className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200"
                    >
                      {k.nama}
                    </span>
                  ))
                )}
              </div>
            )}
          </div>

          {detailLoading || !analysis || !tesDetail ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
              <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
            </div>
          ) : (
            <>
              {/* Metric Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
                <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                  <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Partisipasi Siswa</div>
                  <div className="text-2xl md:text-3xl font-black text-indigo-700 mt-1">
                    {analysis.totalResponden} <span className="text-base font-bold text-slate-400">/ {analysis.totalTarget}</span>
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">{analysis.partisipasiPersen}% telah tes</div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                  <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Belum Mengikuti</div>
                  <div className="text-2xl md:text-3xl font-black text-amber-600 mt-1">{analysis.belumMengisiCount}</div>
                  <div className="text-xs text-slate-500 mt-0.5">Siswa belum mengisi</div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                  <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Jumlah Pernyataan</div>
                  <div className="text-2xl md:text-3xl font-black text-slate-800 mt-1">{tesDetail.butirs?.length || 0}</div>
                  <div className="text-xs text-slate-500 mt-0.5">Butir skala 1–5 RIASEC</div>
                </div>

                <div className="bg-indigo-50/70 rounded-2xl border border-indigo-200 p-4 shadow-sm">
                  <div className="text-[11px] font-bold text-indigo-700 uppercase tracking-wider">Minat Terpopuler</div>
                  {(() => {
                    const top = [...analysis.dimensiStats].sort((a, b) => b.jumlahDominan - a.jumlahDominan || b.rataPersen - a.rataPersen)[0];
                    return (
                      <>
                        <div className="text-2xl md:text-3xl font-black text-indigo-800 mt-1">
                          {top && analysis.totalResponden > 0 ? top.nama : "-"}
                        </div>
                        <div className="text-xs text-indigo-700 mt-0.5">
                          {top && analysis.totalResponden > 0 ? `${top.jumlahDominan} siswa dominan (${top.rataPersen}% rata-rata)` : "Menunggu peserta"}
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>

              {/* Navigation Tabs */}
              <div className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-2xl border border-slate-200 shadow-sm">
                <button
                  onClick={() => setActiveTab("hasil")}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all ${
                    activeTab === "hasil" ? "bg-indigo-600 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <BarChart3 size={16} /> Analisis & Profil Siswa ({analysis.totalResponden})
                </button>
                <button
                  onClick={() => setActiveTab("butir")}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all ${
                    activeTab === "butir" ? "bg-teal-600 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <ListChecks size={16} /> Kelola Butir Pernyataan ({tesDetail.butirs?.length || 0})
                </button>
                <button
                  onClick={() => setActiveTab("belum")}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all ${
                    activeTab === "belum" ? "bg-amber-500 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <AlertCircle size={16} /> Belum Mengisi ({analysis.belumMengisiCount})
                </button>
              </div>

              {/* TAB 1: HASIL & PROFIL SISWA */}
              {activeTab === "hasil" && (
                <div className="space-y-6">
                  {/* Chart + Sebaran Tipe Dominan */}
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                      <h3 className="text-base font-bold text-slate-800 mb-4">
                        Rata-rata Skor Bakat & Minat 6 Dimensi RIASEC (%)
                      </h3>
                      <div className="h-[260px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={analysis.dimensiStats} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                            <XAxis dataKey="nama" axisLine={false} tickLine={false} tick={{ fill: "#475569", fontSize: 12, fontWeight: 700 }} />
                            <YAxis domain={[0, 100]} axisLine={false} tickLine={false} tick={{ fill: "#64748b", fontSize: 12 }} unit="%" />
                            <RechartsTooltip
                              formatter={(value) => [`${value}%`, "Rata-rata Skor"]}
                              contentStyle={{ borderRadius: "12px", border: "1px solid #e2e8f0" }}
                            />
                            <Bar dataKey="rataPersen" radius={[8, 8, 0, 0]} maxBarSize={56}>
                              {analysis.dimensiStats.map((entry) => (
                                <Cell key={entry.code} fill={entry.color} />
                              ))}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-2.5">
                      <h3 className="text-base font-bold text-slate-800 mb-1">Sebaran Tipe Dominan Siswa</h3>
                      {analysis.dimensiStats.map((d) => (
                        <div key={d.code} className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className="w-7 h-7 rounded-lg text-white text-xs font-black flex items-center justify-center shrink-0"
                              style={{ backgroundColor: d.color }}
                            >
                              {d.code}
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-800 truncate">{d.nama}</div>
                              <div className="text-[11px] text-slate-500">Rata-rata {d.rataPersen}%</div>
                            </div>
                          </div>
                          <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-black text-slate-700 shrink-0">
                            {d.jumlahDominan} siswa
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Tabel Profil Siswa */}
                  <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                    <div className="p-4 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
                      <div className="relative w-full sm:flex-1 sm:min-w-[220px] max-w-sm">
                        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          placeholder="Cari nama siswa, NISN, kode RIASEC..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="w-full pl-9 pr-8 py-2 border border-slate-200 rounded-xl text-xs font-medium bg-white outline-none focus:border-indigo-400"
                        />
                        {searchQuery && (
                          <button
                            type="button"
                            onClick={() => setSearchQuery("")}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                          >
                            <X size={14} />
                          </button>
                        )}
                      </div>

                      <select
                        value={filterDimensiDominan}
                        onChange={(e) => setFilterDimensiDominan(e.target.value)}
                        className="px-3.5 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 bg-white outline-none focus:border-indigo-400"
                      >
                        <option value="">Semua Tipe Dominan</option>
                        {RIASEC_DIMENSI_LIST.map((code) => (
                          <option key={code} value={code}>
                            {code} — {RIASEC_META[code].singkat}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-500 uppercase tracking-wider">
                            <th className="p-4">Siswa</th>
                            <th className="p-4">Kelas</th>
                            <th className="p-4 text-center">Kode Holland</th>
                            <th className="p-4">Tipe Dominan</th>
                            <th className="p-4">Rekomendasi Jurusan / Bidang</th>
                            <th className="p-4 text-center">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-sm">
                          {filteredResponden.length === 0 ? (
                            <tr>
                              <td colSpan={6} className="p-10 text-center text-slate-400">
                                Belum ada hasil tes siswa yang sesuai filter.
                              </td>
                            </tr>
                          ) : (
                            filteredResponden.map((r) => {
                              const meta = RIASEC_META[r.dominantCode];
                              return (
                                <tr key={r.siswa.id} className="hover:bg-slate-50/70">
                                  <td className="p-4">
                                    <div className="font-bold text-slate-800">{r.siswa.nama}</div>
                                    <div className="text-xs text-slate-400 font-mono">{r.siswa.nisn}</div>
                                  </td>
                                  <td className="p-4">
                                    <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold">
                                      {r.siswa.kelas?.nama || "-"}
                                    </span>
                                  </td>
                                  <td className="p-4 text-center">
                                    <span className="px-2.5 py-1 rounded-lg bg-slate-800 text-white text-xs font-black tracking-wider">
                                      {r.hollandCode}
                                    </span>
                                  </td>
                                  <td className="p-4">
                                    <span className={`inline-flex px-2.5 py-1 rounded-lg text-xs font-bold border ${meta?.badgeClass || ""}`}>
                                      {meta?.nama}
                                    </span>
                                  </td>
                                  <td className="p-4 text-xs text-slate-600 max-w-xs">{r.rekomendasiJurusan}</td>
                                  <td className="p-4">
                                    <div className="flex items-center justify-center gap-1.5">
                                      <button
                                        onClick={() => setSelectedSiswaResult(r)}
                                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg"
                                      >
                                        <Eye size={13} /> Detail
                                      </button>
                                      <button
                                        onClick={() =>
                                          router.push(
                                            `${isBkPortal ? "/beranda-bk/siswa" : "/beranda/master/siswa"}/${r.siswa.id}/catatan`
                                          )
                                        }
                                        className="p-1.5 bg-teal-50 hover:bg-teal-100 text-teal-700 rounded-lg border border-teal-200"
                                        title="Buka Catatan BK Siswa"
                                      >
                                        <ClipboardList size={14} />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: KELOLA BUTIR */}
              {activeTab === "butir" && (
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                  <div className="p-4 md:p-5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
                    <select
                      value={filterDimensiButir}
                      onChange={(e) => setFilterDimensiButir(e.target.value)}
                      className="px-3.5 py-2 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 bg-white outline-none focus:border-teal-400"
                    >
                      <option value="">Semua Dimensi RIASEC</option>
                      {RIASEC_DIMENSI_LIST.map((code) => (
                        <option key={code} value={code}>
                          {code} — {RIASEC_META[code].singkat}
                        </option>
                      ))}
                    </select>

                    <div className="flex flex-wrap gap-2">
                      {(tesDetail?.butirs?.length || 0) === 0 && (
                        <button
                          onClick={handleSeedTemplate}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-xl text-xs font-bold transition-colors"
                        >
                          <Sparkles size={14} /> Muat 30 Butir RIASEC Standar
                        </button>
                      )}
                      <button
                        onClick={openAddButirModal}
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold shadow-sm transition-colors"
                      >
                        <Plus size={15} /> Tambah Butir
                      </button>
                    </div>
                  </div>

                  <div className="divide-y divide-slate-100">
                    {filteredButirs.length === 0 ? (
                      <div className="p-12 text-center text-slate-400 text-sm">
                        Belum ada butir pernyataan. Klik <b>&ldquo;Muat 30 Butir RIASEC Standar&rdquo;</b> atau <b>&ldquo;Tambah Butir&rdquo;</b>.
                      </div>
                    ) : (
                      filteredButirs.map((b) => {
                        const meta = RIASEC_META[b.dimensi];
                        return (
                          <div key={b.id} className="p-4 flex items-start justify-between gap-4 hover:bg-slate-50/60">
                            <div className="flex items-start gap-3">
                              <span className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 text-xs font-black flex items-center justify-center shrink-0">
                                {b.urutan}
                              </span>
                              <div>
                                <span className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold border mb-1 ${meta?.badgeClass || ""}`}>
                                  {b.dimensi} — {meta?.singkat}
                                </span>
                                <p className="text-sm font-medium text-slate-800">{b.pernyataan}</p>
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                onClick={() => openEditButirModal(b)}
                                className="p-2 text-amber-600 hover:bg-amber-50 rounded-lg"
                                title="Edit Butir"
                              >
                                <Edit2 size={15} />
                              </button>
                              <button
                                onClick={() => handleDeleteButir(b)}
                                className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg"
                                title="Hapus Butir"
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {/* TAB 3: BELUM MENGISI */}
              {activeTab === "belum" && (
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                  <div className="p-4 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-bold text-slate-800 text-sm">
                      Daftar Siswa Belum Mengikuti Tes ({filteredBelum.length})
                    </h3>
                    <div className="relative w-full sm:w-72">
                      <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Cari nama, NISN, kelas..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-9 pr-8 py-2 border border-slate-200 rounded-xl text-xs font-medium bg-white outline-none focus:border-indigo-400"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery("")}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-500 uppercase tracking-wider">
                          <th className="p-4">Siswa</th>
                          <th className="p-4">Kelas</th>
                          <th className="p-4">Kontak WA</th>
                          <th className="p-4 text-center">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {filteredBelum.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="p-10 text-center text-slate-400">
                              <CheckCircle2 size={28} className="mx-auto text-emerald-500 mb-2" />
                              Seluruh siswa sasaran sudah mengikuti tes ini.
                            </td>
                          </tr>
                        ) : (
                          filteredBelum.map((s) => (
                            <tr key={s.id} className="hover:bg-slate-50/70">
                              <td className="p-4">
                                <div className="font-bold text-slate-800">{s.nama}</div>
                                <div className="text-xs text-slate-400 font-mono">{s.nisn}</div>
                              </td>
                              <td className="p-4">
                                <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold">
                                  {s.kelas?.nama || "-"}
                                </span>
                              </td>
                              <td className="p-4">
                                <div className="flex flex-wrap gap-2">
                                  {s.hp && (
                                    <a
                                      href={getWaLink(s.hp)}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold"
                                    >
                                      <PhoneCall size={12} /> WA Siswa
                                    </a>
                                  )}
                                  {s.hp_ortu && (
                                    <a
                                      href={getWaLink(s.hp_ortu)}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-50 text-teal-700 border border-teal-200 text-xs font-bold"
                                    >
                                      <PhoneCall size={12} /> WA Ortu
                                    </a>
                                  )}
                                </div>
                              </td>
                              <td className="p-4 text-center">
                                <button
                                  onClick={() =>
                                    router.push(
                                      `${isBkPortal ? "/beranda-bk/siswa" : "/beranda/master/siswa"}/${s.id}/catatan`
                                    )
                                  }
                                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-lg"
                                >
                                  <ClipboardList size={13} /> Catatan BK
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </>
      )}

      {/* Modal Buat / Edit Tes Bakat Minat */}
      {isTesModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in"
          onClick={() => !savingTes && setIsTesModalOpen(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h3 className="font-bold text-slate-800 text-lg">
                {tesForm.id ? "Edit Informasi Tes Bakat Minat" : "Buat Tes Bakat & Minat Baru"}
              </h3>
              <button
                type="button"
                onClick={() => !savingTes && setIsTesModalOpen(false)}
                className="w-8 h-8 rounded-full hover:bg-slate-200 flex items-center justify-center text-slate-500"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveTes} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                  Judul Tes *
                </label>
                <input
                  type="text"
                  required
                  value={tesForm.judul}
                  onChange={(e) => setTesForm({ ...tesForm, judul: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm font-bold outline-none focus:border-indigo-400"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                  Tahun Pelajaran
                </label>
                <input
                  type="text"
                  value={tesForm.tahun_ajaran}
                  onChange={(e) => setTesForm({ ...tesForm, tahun_ajaran: e.target.value })}
                  placeholder="Contoh: 2025/2026"
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm font-medium outline-none focus:border-indigo-400"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                  Deskripsi / Petunjuk Siswa
                </label>
                <textarea
                  rows={2}
                  value={tesForm.deskripsi}
                  onChange={(e) => setTesForm({ ...tesForm, deskripsi: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm outline-none focus:border-indigo-400 resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                  Sasaran Kelas (Kosongkan = Semua Kelas)
                </label>
                <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto p-3 border border-slate-200 rounded-xl bg-slate-50">
                  {kelasList.map((k) => {
                    const checked = tesForm.target_kelas_ids.includes(k.id);
                    return (
                      <button
                        key={k.id}
                        type="button"
                        onClick={() => {
                          setTesForm((prev) => ({
                            ...prev,
                            target_kelas_ids: checked
                              ? prev.target_kelas_ids.filter((id) => id !== k.id)
                              : [...prev.target_kelas_ids, k.id],
                          }));
                        }}
                        className={`px-3 py-1 rounded-lg text-xs font-bold border transition-colors ${
                          checked
                            ? "bg-indigo-600 text-white border-indigo-600"
                            : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        {k.nama}
                      </button>
                    );
                  })}
                </div>
              </div>

              {!tesForm.id && (
                <label className="flex items-center gap-2.5 p-3 rounded-xl bg-indigo-50 border border-indigo-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={tesForm.withDefaultTemplate}
                    onChange={(e) => setTesForm({ ...tesForm, withDefaultTemplate: e.target.checked })}
                    className="w-4 h-4 accent-indigo-600"
                  />
                  <span className="text-xs font-bold text-indigo-900">
                    Otomatis isi dengan 30 butir standar RIASEC (5 pernyataan per dimensi R, I, A, S, E, C)
                  </span>
                </label>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={savingTes}
                  onClick={() => setIsTesModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-sm font-bold text-slate-600 bg-slate-100 hover:bg-slate-200"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingTes}
                  className="px-5 py-2 rounded-xl text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50"
                >
                  {savingTes ? "Menyimpan..." : "Simpan Tes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Tambah / Edit Butir */}
      {isButirModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in"
          onClick={() => !savingButir && setIsButirModalOpen(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl max-w-lg w-full border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h3 className="font-bold text-slate-800 text-lg">
                {butirForm.id ? "Edit Butir Tes Bakat Minat" : "Tambah Butir Tes Bakat Minat"}
              </h3>
              <button
                type="button"
                onClick={() => !savingButir && setIsButirModalOpen(false)}
                className="w-8 h-8 rounded-full hover:bg-slate-200 flex items-center justify-center text-slate-500"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveButir} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                    Dimensi RIASEC *
                  </label>
                  <select
                    value={butirForm.dimensi}
                    onChange={(e) => setButirForm({ ...butirForm, dimensi: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 outline-none focus:border-teal-400"
                  >
                    {RIASEC_DIMENSI_LIST.map((code) => (
                      <option key={code} value={code}>
                        {code} — {RIASEC_META[code].singkat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                    Nomor Urut
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={butirForm.urutan}
                    onChange={(e) => setButirForm({ ...butirForm, urutan: Math.max(1, parseInt(e.target.value, 10) || 1) })}
                    className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm font-bold outline-none focus:border-teal-400"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                  Pernyataan Bakat / Minat *
                </label>
                <textarea
                  rows={3}
                  required
                  value={butirForm.pernyataan}
                  onChange={(e) => setButirForm({ ...butirForm, pernyataan: e.target.value })}
                  placeholder="Contoh: Saya senang merakit atau memperbaiki peralatan elektronik dan komputer."
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm outline-none focus:border-teal-400 resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={savingButir}
                  onClick={() => setIsButirModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-sm font-bold text-slate-600 bg-slate-100 hover:bg-slate-200"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingButir}
                  className="px-5 py-2 rounded-xl text-sm font-bold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-50"
                >
                  {savingButir ? "Menyimpan..." : "Simpan Butir"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Detail Profil Bakat Minat Siswa */}
      {selectedSiswaResult && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in"
          onClick={() => setSelectedSiswaResult(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-800 text-lg">{selectedSiswaResult.siswa.nama}</h3>
                <p className="text-xs text-slate-500">
                  Kelas {selectedSiswaResult.siswa.kelas?.nama || "-"} • Kode Holland:{" "}
                  <b className="text-indigo-700">{selectedSiswaResult.hollandCode}</b>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSiswaResult(null)}
                className="w-8 h-8 rounded-full hover:bg-slate-200 flex items-center justify-center text-slate-500"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-5">
              {/* Dominant card */}
              {(() => {
                const meta = RIASEC_META[selectedSiswaResult.dominantCode];
                return (
                  <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-2">
                    <div className="text-xs font-bold text-indigo-700 uppercase tracking-wider">Tipe Bakat & Minat Dominan</div>
                    <div className="text-xl font-black text-slate-800">{meta?.nama}</div>
                    <p className="text-sm text-slate-600">{meta?.deskripsi}</p>
                    <div className="pt-2 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      <div className="p-3 bg-white rounded-xl border border-indigo-100">
                        <div className="font-bold text-indigo-700 flex items-center gap-1.5 mb-1">
                          <GraduationCap size={14} /> Rekomendasi Jurusan / Studi
                        </div>
                        <div className="text-slate-700">{meta?.jurusan}</div>
                      </div>
                      <div className="p-3 bg-white rounded-xl border border-indigo-100">
                        <div className="font-bold text-teal-700 flex items-center gap-1.5 mb-1">
                          <Briefcase size={14} /> Contoh Profesi / Karier
                        </div>
                        <div className="text-slate-700">{meta?.profesi}</div>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Breakdown 6 Dimensi */}
              <div className="space-y-2.5">
                <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">Skor Lengkap 6 Dimensi</div>
                {selectedSiswaResult.sorted.map((d) => (
                  <div key={d.code} className="space-y-1">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-slate-700">
                        {d.code} — {d.nama} ({d.skor}/{d.maxSkor})
                      </span>
                      <span className="text-slate-900">{d.persen}%</span>
                    </div>
                    <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${d.persen}%`,
                          backgroundColor: RIASEC_META[d.code]?.color || "#6366f1",
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Tong Sampah Bakat Minat */}
      {isTrashOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-rose-50/40">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center">
                  <Trash2 size={18} />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Tong Sampah Tes Bakat Minat</h3>
                  <p className="text-xs text-slate-500">
                    Tes yang dihapus masih menyimpan seluruh butir &amp; hasil siswa dan bisa dipulihkan kapan saja.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsTrashOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-6 max-h-[65vh] overflow-y-auto">
              {trashLoading ? (
                <div className="py-10 text-center text-slate-500 text-sm">Memuat daftar tong sampah...</div>
              ) : deletedTes.length === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                    <Trash2 size={22} />
                  </div>
                  <p className="text-sm font-semibold text-slate-700">Tong sampah kosong</p>
                  <p className="text-xs text-slate-500">Belum ada tes bakat minat yang dihapus.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {deletedTes.map((item) => (
                    <div
                      key={item.id}
                      className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="font-bold text-slate-900 text-sm">{item.judul}</h4>
                          <span className="px-2 py-0.5 text-[11px] font-semibold bg-slate-200 text-slate-700 rounded-md">
                            TA {item.tahun_ajaran}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                          <span>{item._count?.butirs || 0} Butir</span>
                          <span>•</span>
                          <span>{item._count?.respon || 0} Responden</span>
                          {item.guru?.nama && (
                            <>
                              <span>•</span>
                              <span>Pembuat: {item.guru.nama}</span>
                            </>
                          )}
                          {item.deleted_at && (
                            <>
                              <span>•</span>
                              <span>
                                Dihapus:{" "}
                                {new Date(item.deleted_at).toLocaleDateString("id-ID", {
                                  day: "2-digit",
                                  month: "short",
                                  year: "numeric",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => handleRestoreTes(item)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg transition-colors"
                        >
                          <RotateCcw size={14} /> Pulihkan
                        </button>
                        <button
                          onClick={() => handlePermanentDeleteTes(item)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors"
                        >
                          <Trash2 size={14} /> Hapus Permanen
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
