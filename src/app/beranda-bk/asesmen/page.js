"use client";

import { useState, useEffect, useMemo } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  getAkpdDashboardData,
  saveAkpdAngket,
  toggleAkpdStatus,
  deleteAkpdAngket,
  getAkpdDetailAndResults,
  saveAkpdButir,
  deleteAkpdButir,
  seedAkpdTemplateButir,
  getDeletedAkpdAngkets,
  restoreAkpdAngket,
  permanentDeleteAkpdAngket,
} from "@/actions/akpd";
import { AKPD_BIDANG_LIST } from "@/utils/akpd-template";
import { parseTargetKelasIds, getTargetKelasList, formatTargetKelasText } from "@/utils/bk-categories";
import {
  FileSpreadsheet,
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

const BIDANG_COLORS = {
  Pribadi: "#0d9488",
  Sosial: "#6366f1",
  Belajar: "#f59e0b",
  Karier: "#ec4899",
};

const BIDANG_BADGE = {
  Pribadi: "bg-teal-50 text-teal-700 border-teal-200",
  Sosial: "bg-indigo-50 text-indigo-700 border-indigo-200",
  Belajar: "bg-amber-50 text-amber-700 border-amber-200",
  Karier: "bg-pink-50 text-pink-700 border-pink-200",
};

export default function AsesmenBkPage() {
  const router = useRouter();
  const pathname = usePathname();
  const isBkPortal = pathname?.startsWith("/beranda-bk");

  const [loading, setLoading] = useState(true);
  const [angkets, setAngkets] = useState([]);
  const [deletedCount, setDeletedCount] = useState(0);
  const [kelasList, setKelasList] = useState([]);
  const [selectedAngketId, setSelectedAngketId] = useState(null);

  // Modal Tong Sampah
  const [isTrashOpen, setIsTrashOpen] = useState(false);
  const [trashLoading, setTrashLoading] = useState(false);
  const [deletedAngkets, setDeletedAngkets] = useState([]);

  const [detailLoading, setDetailLoading] = useState(false);
  const [angketDetail, setAngketDetail] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [filterKelas, setFilterKelas] = useState("");
  const [activeTab, setActiveTab] = useState("analisis"); // analisis | butir | responden

  // Modal Angket
  const [isAngketModalOpen, setIsAngketModalOpen] = useState(false);
  const [savingAngket, setSavingAngket] = useState(false);
  const [angketForm, setAngketForm] = useState({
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
    bidang: "Pribadi",
    urutan: 1,
    pernyataan: "",
  });

  // Tab Responden search & student detail modal
  const [responSearch, setResponSearch] = useState("");
  const [responMode, setResponMode] = useState("sudah"); // sudah | belum
  const [selectedResponSiswa, setSelectedResponSiswa] = useState(null);

  // Filter Butir tab
  const [filterBidangButir, setFilterBidangButir] = useState("");

  const loadDetail = async (id, kelasVal = filterKelas) => {
    if (!id) {
      setAngketDetail(null);
      setAnalysis(null);
      return;
    }
    setDetailLoading(true);
    const res = await getAkpdDetailAndResults(id, kelasVal || null);
    if (res.success) {
      setAngketDetail(res.data.angket);
      setAnalysis(res.data.analysis);
    }
    setDetailLoading(false);
  };

  const refreshDashboard = async (preferredId = null) => {
    const res = await getAkpdDashboardData();
    if (!res.success) {
      Swal.fire("Akses Ditolak", res.message || "Gagal memuat data asesmen.", "error").then(() => {
        router.replace(isBkPortal ? "/beranda-bk" : "/beranda");
      });
      return;
    }
    const list = res.data.angkets || [];
    setAngkets(list);
    setDeletedCount(res.data.deletedCount || 0);
    setKelasList(res.data.kelasList || []);

    const targetId =
      preferredId ||
      (selectedAngketId && list.some((a) => a.id === selectedAngketId) ? selectedAngketId : list[0]?.id || null);

    setSelectedAngketId(targetId);
    if (targetId) {
      await loadDetail(targetId, filterKelas);
    } else {
      setAngketDetail(null);
      setAnalysis(null);
    }
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    getAkpdDashboardData().then((res) => {
      if (!active) return;
      if (!res.success) {
        Swal.fire("Akses Ditolak", res.message || "Gagal memuat data asesmen.", "error").then(() => {
          router.replace(isBkPortal ? "/beranda-bk" : "/beranda");
        });
        return;
      }
      const list = res.data.angkets || [];
      setAngkets(list);
      setDeletedCount(res.data.deletedCount || 0);
      setKelasList(res.data.kelasList || []);
      const firstId = list[0]?.id || null;
      setSelectedAngketId(firstId);
      setLoading(false);

      if (firstId) {
        getAkpdDetailAndResults(firstId, null).then((dRes) => {
          if (!active) return;
          if (dRes.success) {
            setAngketDetail(dRes.data.angket);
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

  const handleSelectAngket = (id) => {
    const numId = parseInt(id, 10) || null;
    setSelectedAngketId(numId);
    const chosen = angkets.find((a) => a.id === numId);
    const targetIds = parseTargetKelasIds(chosen?.target_kelas);
    const parsedFilter = filterKelas ? parseInt(filterKelas, 10) : null;
    const nextFilter =
      parsedFilter && targetIds.length > 0 && !targetIds.includes(parsedFilter) ? "" : filterKelas;
    if (nextFilter !== filterKelas) setFilterKelas(nextFilter);
    loadDetail(numId, nextFilter);
  };

  const handleFilterKelasChange = (val) => {
    setFilterKelas(val);
    if (selectedAngketId) loadDetail(selectedAngketId, val);
  };

  const openCreateAngketModal = () => {
    setAngketForm({
      id: null,
      judul: "AKPD Semester Genap",
      deskripsi: "Angket Kebutuhan Peserta Didik untuk pemetaan layanan BK (Pribadi, Sosial, Belajar, Karier).",
      tahun_ajaran: "2025/2026",
      target_kelas_ids: [],
      is_active: true,
      withDefaultTemplate: true,
    });
    setIsAngketModalOpen(true);
  };

  const openEditAngketModal = () => {
    if (!angketDetail) return;
    const targetIds = angketDetail.target_kelas
      ? angketDetail.target_kelas
          .split(",")
          .map((x) => parseInt(x.trim(), 10))
          .filter((x) => !Number.isNaN(x))
      : [];
    setAngketForm({
      id: angketDetail.id,
      judul: angketDetail.judul || "",
      deskripsi: angketDetail.deskripsi || "",
      tahun_ajaran: angketDetail.tahun_ajaran || "",
      target_kelas_ids: targetIds,
      is_active: angketDetail.is_active !== false,
      withDefaultTemplate: false,
    });
    setIsAngketModalOpen(true);
  };

  const handleSaveAngket = async (e) => {
    e.preventDefault();
    setSavingAngket(true);
    const res = await saveAkpdAngket(angketForm);
    setSavingAngket(false);
    if (res.success) {
      setIsAngketModalOpen(false);
      Swal.fire({ title: "Berhasil", text: res.message, icon: "success", timer: 1600, showConfirmButton: false });
      await refreshDashboard(res.id);
    } else {
      Swal.fire("Gagal", res.message, "error");
    }
  };

  const handleToggleStatus = async () => {
    if (!angketDetail) return;
    const res = await toggleAkpdStatus(angketDetail.id, !angketDetail.is_active);
    if (res.success) {
      Swal.fire({ title: "Berhasil", text: res.message, icon: "success", timer: 1200, showConfirmButton: false });
      await refreshDashboard(angketDetail.id);
    } else {
      Swal.fire("Gagal", res.message, "error");
    }
  };

  const handleDeleteAngket = () => {
    if (!angketDetail) return;
    Swal.fire({
      title: "Pindahkan ke Tong Sampah?",
      html: `<p class="text-sm text-slate-600 mb-2">Angket <b>"${angketDetail.judul}"</b> akan dipindahkan ke <b>Tong Sampah</b>. Data butir dan jawaban siswa tetap tersimpan aman dan masih bisa dipulihkan.</p><p class="text-xs font-semibold text-rose-600">Ketik <b>HAPUS</b> di bawah ini untuk konfirmasi:</p>`,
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
        const res = await deleteAkpdAngket(angketDetail.id);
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
    const res = await getDeletedAkpdAngkets();
    if (res.success) {
      setDeletedAngkets(res.data || []);
    } else {
      Swal.fire("Gagal", res.message || "Gagal memuat tong sampah.", "error");
    }
    setTrashLoading(false);
  };

  const handleRestoreAngket = async (item) => {
    const res = await restoreAkpdAngket(item.id);
    if (res.success) {
      Swal.fire({ title: "Dipulihkan", text: res.message, icon: "success", timer: 1500, showConfirmButton: false });
      setIsTrashOpen(false);
      await refreshDashboard(res.id);
    } else {
      Swal.fire("Gagal", res.message, "error");
    }
  };

  const handlePermanentDeleteAngket = (item) => {
    Swal.fire({
      title: "Hapus Permanen?",
      html: `<p class="text-sm text-slate-600 mb-2">Angket <b>"${item.judul}"</b> beserta seluruh butir dan <b>${item._count?.respon || 0}</b> jawaban siswa akan dihapus permanen dan <b>tidak dapat dikembalikan</b>.</p><p class="text-xs font-semibold text-rose-600">Ketik <b>PERMANEN</b> di bawah ini untuk melanjutkan:</p>`,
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
        const res = await permanentDeleteAkpdAngket(item.id);
        if (res.success) {
          Swal.fire({ title: "Dihapus Permanen", text: res.message, icon: "success", timer: 1500, showConfirmButton: false });
          const trashRes = await getDeletedAkpdAngkets();
          if (trashRes.success) setDeletedAngkets(trashRes.data || []);
          await refreshDashboard();
        } else {
          Swal.fire("Gagal", res.message, "error");
        }
      }
    });
  };

  const openAddButirModal = () => {
    const nextUrutan = (angketDetail?.butirs?.length || 0) + 1;
    setButirForm({
      id: null,
      bidang: filterBidangButir || "Pribadi",
      urutan: nextUrutan,
      pernyataan: "",
    });
    setIsButirModalOpen(true);
  };

  const openEditButirModal = (butir) => {
    setButirForm({
      id: butir.id,
      bidang: butir.bidang,
      urutan: butir.urutan,
      pernyataan: butir.pernyataan,
    });
    setIsButirModalOpen(true);
  };

  const handleSaveButir = async (e) => {
    e.preventDefault();
    if (!selectedAngketId) return;
    setSavingButir(true);
    const res = await saveAkpdButir({
      ...butirForm,
      angket_id: selectedAngketId,
    });
    setSavingButir(false);
    if (res.success) {
      setIsButirModalOpen(false);
      Swal.fire({ title: "Tersimpan", text: res.message, icon: "success", timer: 1200, showConfirmButton: false });
      await refreshDashboard(selectedAngketId);
    } else {
      Swal.fire("Gagal", res.message, "error");
    }
  };

  const handleDeleteButir = (butir) => {
    Swal.fire({
      title: "Hapus Butir Pernyataan?",
      text: butir.pernyataan,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#e11d48",
      cancelButtonColor: "#64748b",
      confirmButtonText: "Ya, Hapus",
      cancelButtonText: "Batal",
    }).then(async (result) => {
      if (result.isConfirmed) {
        const res = await deleteAkpdButir(butir.id);
        if (res.success) {
          await refreshDashboard(selectedAngketId);
        } else {
          Swal.fire("Gagal", res.message, "error");
        }
      }
    });
  };

  const handleSeedTemplate = () => {
    if (!selectedAngketId) return;
    Swal.fire({
      title: "Muat 32 Butir Template Standar?",
      text: "32 butir AKPD standar (4 bidang BK) akan ditambahkan ke angket ini.",
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#4f46e5",
      cancelButtonColor: "#64748b",
      confirmButtonText: "Ya, Muat Template",
      cancelButtonText: "Batal",
    }).then(async (result) => {
      if (result.isConfirmed) {
        const res = await seedAkpdTemplateButir(selectedAngketId);
        if (res.success) {
          Swal.fire({ title: "Berhasil", text: res.message, icon: "success", timer: 1500, showConfirmButton: false });
          await refreshDashboard(selectedAngketId);
        } else {
          Swal.fire("Gagal", res.message, "error");
        }
      }
    });
  };

  const handleOpenPdf = () => {
    if (!selectedAngketId) return;
    const params = new URLSearchParams({ angketId: String(selectedAngketId) });
    if (filterKelas) params.set("kelasId", filterKelas);
    window.open(`/api/bk/asesmen/pdf?${params.toString()}`, "_blank", "noopener,noreferrer");
  };

  const getWaLink = (number) => {
    if (!number) return null;
    let num = number.replace(/\D/g, "");
    if (num.startsWith("0")) num = "62" + num.substring(1);
    return `https://wa.me/${num}`;
  };

  const filteredResponden = useMemo(() => {
    if (!analysis) return [];
    const q = responSearch.trim().toLowerCase();
    const list = responMode === "sudah" ? analysis.respondenSiswa : analysis.belumMengisiSiswa;
    if (!q) return list;
    return list.filter((entry) => {
      const s = responMode === "sudah" ? entry.siswa : entry;
      return (
        s.nama?.toLowerCase().includes(q) ||
        s.nisn?.toLowerCase().includes(q) ||
        s.kelas?.nama?.toLowerCase().includes(q)
      );
    });
  }, [analysis, responMode, responSearch]);

  const filteredButirs = useMemo(() => {
    if (!angketDetail?.butirs) return [];
    if (!filterBidangButir) return angketDetail.butirs;
    return angketDetail.butirs.filter((b) => b.bidang === filterBidangButir);
  }, [angketDetail, filterBidangButir]);

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-[60vh]">
        <div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto pb-20 space-y-6 animate-in fade-in duration-300">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-md shrink-0">
            <FileSpreadsheet size={25} />
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-800 tracking-tight">Asesmen BK — AKPD</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Angket Kebutuhan Peserta Didik untuk pemetaan profil kebutuhan Pribadi, Sosial, Belajar, dan Karier.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            onClick={openTrashModal}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 bg-white hover:bg-rose-50 text-slate-700 hover:text-rose-700 border border-slate-200 hover:border-rose-200 text-sm font-bold rounded-xl shadow-sm transition-colors"
            title="Lihat angket yang dihapus & pulihkan"
          >
            <Trash2 size={16} />
            <span>Tong Sampah</span>
            {deletedCount > 0 && (
              <span className="px-1.5 py-0.5 text-[11px] font-bold bg-rose-100 text-rose-700 rounded-md">
                {deletedCount}
              </span>
            )}
          </button>
          {selectedAngketId && (
            <button
              onClick={handleOpenPdf}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-800 hover:bg-slate-900 text-white text-sm font-bold rounded-xl shadow-sm transition-colors"
            >
              <Printer size={16} /> Cetak Laporan PDF
            </button>
          )}
          <button
            onClick={openCreateAngketModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold rounded-xl shadow-sm shadow-emerald-200 transition-colors"
          >
            <Plus size={18} /> Buat Angket AKPD
          </button>
        </div>
      </div>

      {/* Selector Bar Angket */}
      {angkets.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-sm">
          <FileSpreadsheet size={44} className="mx-auto text-slate-300 mb-3" />
          <h3 className="text-lg font-bold text-slate-700">Belum Ada Angket AKPD</h3>
          <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
            Klik tombol <b>&ldquo;Buat Angket AKPD&rdquo;</b> di atas. Anda bisa langsung memakai 32 butir template AKPD standar 4 bidang BK atau menyusun butir sendiri.
          </p>
        </div>
      ) : (
        <>
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3 flex-1">
                <div className="w-full sm:min-w-[280px] sm:flex-1 max-w-xl">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Pilih Angket AKPD
                  </label>
                  <select
                    value={selectedAngketId || ""}
                    onChange={(e) => handleSelectAngket(e.target.value)}
                    className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm font-bold text-slate-800 bg-white outline-none focus:border-emerald-400"
                  >
                    {angkets.map((a) => {
                      const kelasInfo = formatTargetKelasText(a.target_kelas, kelasList, 2);
                      return (
                        <option key={a.id} value={a.id}>
                          {a.is_active ? "● [Aktif] " : "○ [Nonaktif] "}
                          {a.judul} {a.tahun_ajaran ? `(${a.tahun_ajaran})` : ""} •{" "}
                          {a.target_kelas ? `Kelas: ${kelasInfo}` : "Semua Kelas"} — {a._count?.respon || 0} Responden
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
                    className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 bg-white outline-none focus:border-emerald-400"
                  >
                    <option value="">Semua Kelas Sasaran</option>
                    {getTargetKelasList(angketDetail?.target_kelas, kelasList).map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.nama}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {angketDetail && (
                <div className="flex flex-wrap items-center gap-2 pt-2 lg:pt-4">
                  <button
                    onClick={handleToggleStatus}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-colors ${
                      angketDetail.is_active
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                        : "bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200"
                    }`}
                  >
                    <Power size={14} /> {angketDetail.is_active ? "Aktif (Klik Nonaktifkan)" : "Nonaktif (Klik Aktifkan)"}
                  </button>
                  <button
                    onClick={openEditAngketModal}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100 transition-colors"
                  >
                    <Edit2 size={14} /> Edit Info
                  </button>
                  <button
                    onClick={handleDeleteAngket}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 transition-colors"
                  >
                    <Trash2 size={14} /> Hapus
                  </button>
                </div>
              )}
            </div>

            {angketDetail && (
              <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 text-xs">
                <span className="font-bold text-slate-500 uppercase tracking-wider text-[10px] mr-1">
                  Sasaran Kelas:
                </span>
                {parseTargetKelasIds(angketDetail.target_kelas).length === 0 ? (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                    Semua Kelas
                  </span>
                ) : (
                  getTargetKelasList(angketDetail.target_kelas, kelasList).map((k) => (
                    <span
                      key={k.id}
                      className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200"
                    >
                      {k.nama}
                    </span>
                  ))
                )}
              </div>
            )}
          </div>

          {detailLoading || !analysis || !angketDetail ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
              <div className="w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
            </div>
          ) : (
            <>
              {/* Summary Metrics */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
                <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                  <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Partisipasi Siswa</div>
                  <div className="text-2xl md:text-3xl font-black text-emerald-700 mt-1">
                    {analysis.totalResponden} <span className="text-base font-bold text-slate-400">/ {analysis.totalTarget}</span>
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">{analysis.partisipasiPersen}% sudah mengisi</div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                  <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Belum Mengisi</div>
                  <div className="text-2xl md:text-3xl font-black text-amber-600 mt-1">{analysis.belumMengisiCount}</div>
                  <div className="text-xs text-slate-500 mt-0.5">Siswa sasaran belum mengisi</div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                  <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Jumlah Butir Angket</div>
                  <div className="text-2xl md:text-3xl font-black text-slate-800 mt-1">{angketDetail.butirs?.length || 0}</div>
                  <div className="text-xs text-slate-500 mt-0.5">Pernyataan 4 bidang BK</div>
                </div>

                <div className="bg-teal-50/70 rounded-2xl border border-teal-200 p-4 shadow-sm">
                  <div className="text-[11px] font-bold text-teal-700 uppercase tracking-wider">Bidang Prioritas Utama</div>
                  {(() => {
                    const top = [...analysis.bidangStats].sort((a, b) => b.persen - a.persen)[0];
                    return (
                      <>
                        <div className="text-2xl md:text-3xl font-black text-teal-800 mt-1">
                          {top && top.persen > 0 ? top.bidang : "-"}
                        </div>
                        <div className="text-xs text-teal-700 mt-0.5">
                          {top && top.persen > 0 ? `Tingkat kebutuhan ${top.persen}%` : "Menunggu responden"}
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>

              {/* Navigation Tabs */}
              <div className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-2xl border border-slate-200 shadow-sm">
                <button
                  onClick={() => setActiveTab("analisis")}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all ${
                    activeTab === "analisis" ? "bg-emerald-600 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <BarChart3 size={16} /> Hasil & Analisis Kebutuhan
                </button>
                <button
                  onClick={() => setActiveTab("butir")}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all ${
                    activeTab === "butir" ? "bg-teal-600 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <ListChecks size={16} /> Kelola Butir Pernyataan ({angketDetail.butirs?.length || 0})
                </button>
                <button
                  onClick={() => setActiveTab("responden")}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all ${
                    activeTab === "responden" ? "bg-slate-800 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <Users size={16} /> Data Responden ({analysis.totalResponden})
                </button>
              </div>

              {/* TAB 1: ANALISIS & GRAFIK */}
              {activeTab === "analisis" && (
                <div className="space-y-6">
                  {/* Chart & Ringkasan 4 Bidang */}
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                      <h3 className="text-base font-bold text-slate-800 mb-4">
                        Grafik Persentase Kebutuhan per Bidang Layanan BK (%)
                      </h3>
                      <div className="h-[260px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={analysis.bidangStats} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                            <XAxis dataKey="bidang" axisLine={false} tickLine={false} tick={{ fill: "#475569", fontSize: 12, fontWeight: 700 }} />
                            <YAxis domain={[0, 100]} axisLine={false} tickLine={false} tick={{ fill: "#64748b", fontSize: 12 }} unit="%" />
                            <RechartsTooltip
                              formatter={(value) => [`${value}%`, "Kebutuhan"]}
                              contentStyle={{ borderRadius: "12px", border: "1px solid #e2e8f0" }}
                            />
                            <Bar dataKey="persen" radius={[8, 8, 0, 0]} maxBarSize={64}>
                              {analysis.bidangStats.map((entry) => (
                                <Cell key={entry.bidang} fill={BIDANG_COLORS[entry.bidang] || "#0d9488"} />
                              ))}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
                      <h3 className="text-base font-bold text-slate-800 mb-2">Profil 4 Bidang Layanan</h3>
                      {analysis.bidangStats.map((b) => (
                        <div key={b.bidang} className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                          <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                            <span className="text-slate-700">Bidang {b.bidang} ({b.jumlahButir} butir)</span>
                            <span className="text-slate-900 font-black">{b.persen}%</span>
                          </div>
                          <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-500"
                              style={{ width: `${b.persen}%`, backgroundColor: BIDANG_COLORS[b.bidang] || "#0d9488" }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Tabel Prioritas Kebutuhan */}
                  <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                    <div className="p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50">
                      <div>
                        <h3 className="font-bold text-slate-800 text-base">
                          Prioritas Kebutuhan Peserta Didik & Rekomendasi Program BK
                        </h3>
                        <p className="text-xs text-slate-500">
                          Diurutkan dari butir dengan persentase jawaban &ldquo;Ya&rdquo; tertinggi ke terendah.
                        </p>
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-500 uppercase tracking-wider">
                            <th className="p-4 text-center w-14">Rank</th>
                            <th className="p-4 w-28">Bidang</th>
                            <th className="p-4">Butir Pernyataan Kebutuhan</th>
                            <th className="p-4 text-center w-28">Pemilih (Ya)</th>
                            <th className="p-4 text-center w-24">Persentase</th>
                            <th className="p-4 w-48">Rekomendasi Layanan</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-sm">
                          {analysis.prioritasButir.length === 0 ? (
                            <tr>
                              <td colSpan={6} className="p-10 text-center text-slate-400">
                                Belum ada butir pernyataan pada angket ini.
                              </td>
                            </tr>
                          ) : (
                            analysis.prioritasButir.map((b, idx) => (
                              <tr key={b.id} className="hover:bg-slate-50/70">
                                <td className="p-4 text-center font-black text-slate-600">#{idx + 1}</td>
                                <td className="p-4">
                                  <span className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${BIDANG_BADGE[b.bidang] || "bg-slate-100 text-slate-700"}`}>
                                    {b.bidang}
                                  </span>
                                </td>
                                <td className="p-4 text-slate-700 font-medium">{b.pernyataan}</td>
                                <td className="p-4 text-center font-bold text-slate-800">{b.yaCount} siswa</td>
                                <td className="p-4 text-center font-black text-slate-900">{b.persen}%</td>
                                <td className="p-4">
                                  <span className={`inline-flex px-2.5 py-1 rounded-lg text-xs font-bold border ${b.rekomendasi.badgeClass}`}>
                                    {b.rekomendasi.label}
                                  </span>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: KELOLA BUTIR PERNYATAAN */}
              {activeTab === "butir" && (
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                  <div className="p-4 md:p-5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={filterBidangButir}
                        onChange={(e) => setFilterBidangButir(e.target.value)}
                        className="px-3.5 py-2 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 bg-white outline-none focus:border-teal-400"
                      >
                        <option value="">Semua Bidang</option>
                        {AKPD_BIDANG_LIST.map((bd) => (
                          <option key={bd} value={bd}>
                            Bidang {bd}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {(angketDetail?.butirs?.length || 0) === 0 && (
                        <button
                          onClick={handleSeedTemplate}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-xl text-xs font-bold transition-colors"
                        >
                          <Sparkles size={14} /> Muat 32 Butir Template Standar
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
                        Belum ada butir pernyataan. Klik <b>&ldquo;Muat 32 Butir Template Standar&rdquo;</b> atau <b>&ldquo;Tambah Butir&rdquo;</b>.
                      </div>
                    ) : (
                      filteredButirs.map((b) => (
                        <div key={b.id} className="p-4 flex items-start justify-between gap-4 hover:bg-slate-50/60">
                          <div className="flex items-start gap-3">
                            <span className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 text-xs font-black flex items-center justify-center shrink-0">
                              {b.urutan}
                            </span>
                            <div>
                              <span className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold border mb-1 ${BIDANG_BADGE[b.bidang] || "bg-slate-100 text-slate-700"}`}>
                                Bidang {b.bidang}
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
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* TAB 3: DATA RESPONDEN & BELUM MENGISI */}
              {activeTab === "responden" && (
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                  <div className="p-4 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setResponMode("sudah")}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                          responMode === "sudah"
                            ? "bg-emerald-600 text-white"
                            : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        <CheckCircle2 size={13} className="inline mr-1" />
                        Sudah Mengisi ({analysis.totalResponden})
                      </button>
                      <button
                        onClick={() => setResponMode("belum")}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                          responMode === "belum"
                            ? "bg-amber-500 text-white"
                            : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        <AlertCircle size={13} className="inline mr-1" />
                        Belum Mengisi ({analysis.belumMengisiCount})
                      </button>
                    </div>

                    <div className="relative w-full sm:w-72">
                      <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Cari nama, NISN, kelas..."
                        value={responSearch}
                        onChange={(e) => setResponSearch(e.target.value)}
                        className="w-full pl-9 pr-8 py-2 border border-slate-200 rounded-xl text-xs font-medium bg-white outline-none focus:border-emerald-400"
                      />
                      {responSearch && (
                        <button
                          type="button"
                          onClick={() => setResponSearch("")}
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
                          {responMode === "sudah" ? (
                            <>
                              <th className="p-4 text-center">Pribadi</th>
                              <th className="p-4 text-center">Sosial</th>
                              <th className="p-4 text-center">Belajar</th>
                              <th className="p-4 text-center">Karier</th>
                              <th className="p-4 text-center">Total Ya</th>
                            </>
                          ) : (
                            <th className="p-4">Kontak WA Siswa / Ortu</th>
                          )}
                          <th className="p-4 text-center">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {filteredResponden.length === 0 ? (
                          <tr>
                            <td colSpan={responMode === "sudah" ? 8 : 4} className="p-10 text-center text-slate-400">
                              Tidak ada data siswa pada kategori ini.
                            </td>
                          </tr>
                        ) : responMode === "sudah" ? (
                          filteredResponden.map((r) => (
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
                              <td className="p-4 text-center font-bold text-teal-700">{r.perBidang.Pribadi}</td>
                              <td className="p-4 text-center font-bold text-indigo-700">{r.perBidang.Sosial}</td>
                              <td className="p-4 text-center font-bold text-amber-700">{r.perBidang.Belajar}</td>
                              <td className="p-4 text-center font-bold text-pink-700">{r.perBidang.Karier}</td>
                              <td className="p-4 text-center font-black text-slate-800">
                                {r.totalYa} / {r.totalButir}
                              </td>
                              <td className="p-4">
                                <div className="flex items-center justify-center gap-1.5">
                                  <button
                                    onClick={() => setSelectedResponSiswa(r)}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold rounded-lg"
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
                          ))
                        ) : (
                          filteredResponden.map((s) => (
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
                                      <PhoneCall size={12} /> WA Siswa ({s.hp})
                                    </a>
                                  )}
                                  {s.hp_ortu && (
                                    <a
                                      href={getWaLink(s.hp_ortu)}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-50 text-teal-700 border border-teal-200 text-xs font-bold"
                                    >
                                      <PhoneCall size={12} /> WA Ortu ({s.hp_ortu})
                                    </a>
                                  )}
                                  {!s.hp && !s.hp_ortu && <span className="text-xs text-slate-400">-</span>}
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

      {/* Modal Buat / Edit Angket AKPD */}
      {isAngketModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in"
          onClick={() => !savingAngket && setIsAngketModalOpen(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h3 className="font-bold text-slate-800 text-lg">
                {angketForm.id ? "Edit Informasi Angket AKPD" : "Buat Angket AKPD Baru"}
              </h3>
              <button
                type="button"
                onClick={() => !savingAngket && setIsAngketModalOpen(false)}
                className="w-8 h-8 rounded-full hover:bg-slate-200 flex items-center justify-center text-slate-500"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveAngket} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                  Judul Angket *
                </label>
                <input
                  type="text"
                  required
                  value={angketForm.judul}
                  onChange={(e) => setAngketForm({ ...angketForm, judul: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm font-bold outline-none focus:border-emerald-400"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                  Tahun Pelajaran
                </label>
                <input
                  type="text"
                  value={angketForm.tahun_ajaran}
                  onChange={(e) => setAngketForm({ ...angketForm, tahun_ajaran: e.target.value })}
                  placeholder="Contoh: 2025/2026"
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm font-medium outline-none focus:border-emerald-400"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                  Petunjuk / Deskripsi untuk Siswa
                </label>
                <textarea
                  rows={2}
                  value={angketForm.deskripsi}
                  onChange={(e) => setAngketForm({ ...angketForm, deskripsi: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm outline-none focus:border-emerald-400 resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                  Sasaran Kelas (Kosongkan = Semua Kelas)
                </label>
                <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto p-3 border border-slate-200 rounded-xl bg-slate-50">
                  {kelasList.map((k) => {
                    const checked = angketForm.target_kelas_ids.includes(k.id);
                    return (
                      <button
                        key={k.id}
                        type="button"
                        onClick={() => {
                          setAngketForm((prev) => ({
                            ...prev,
                            target_kelas_ids: checked
                              ? prev.target_kelas_ids.filter((id) => id !== k.id)
                              : [...prev.target_kelas_ids, k.id],
                          }));
                        }}
                        className={`px-3 py-1 rounded-lg text-xs font-bold border transition-colors ${
                          checked
                            ? "bg-emerald-600 text-white border-emerald-600"
                            : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        {k.nama}
                      </button>
                    );
                  })}
                </div>
              </div>

              {!angketForm.id && (
                <label className="flex items-center gap-2.5 p-3 rounded-xl bg-emerald-50 border border-emerald-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={angketForm.withDefaultTemplate}
                    onChange={(e) => setAngketForm({ ...angketForm, withDefaultTemplate: e.target.checked })}
                    className="w-4 h-4 accent-emerald-600"
                  />
                  <span className="text-xs font-bold text-emerald-900">
                    Otomatis isi dengan 32 butir template standar AKPD (Bidang Pribadi, Sosial, Belajar, Karier)
                  </span>
                </label>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={savingAngket}
                  onClick={() => setIsAngketModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-sm font-bold text-slate-600 bg-slate-100 hover:bg-slate-200"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingAngket}
                  className="px-5 py-2 rounded-xl text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50"
                >
                  {savingAngket ? "Menyimpan..." : "Simpan Angket"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Tambah / Edit Butir AKPD */}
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
                {butirForm.id ? "Edit Butir Pernyataan AKPD" : "Tambah Butir Pernyataan AKPD"}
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
                    Bidang Layanan *
                  </label>
                  <select
                    value={butirForm.bidang}
                    onChange={(e) => setButirForm({ ...butirForm, bidang: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 outline-none focus:border-teal-400"
                  >
                    {AKPD_BIDANG_LIST.map((bd) => (
                      <option key={bd} value={bd}>
                        Bidang {bd}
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
                  Pernyataan Kebutuhan *
                </label>
                <textarea
                  rows={3}
                  required
                  value={butirForm.pernyataan}
                  onChange={(e) => setButirForm({ ...butirForm, pernyataan: e.target.value })}
                  placeholder="Contoh: Saya merasa kesulitan mengatur waktu belajar di rumah."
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

      {/* Modal Detail Jawaban Siswa */}
      {selectedResponSiswa && angketDetail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in"
          onClick={() => setSelectedResponSiswa(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[88vh] flex flex-col border border-slate-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 border-b border-slate-100 bg-slate-50 flex items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-slate-800 text-lg">{selectedResponSiswa.siswa.nama}</h3>
                <p className="text-xs text-slate-500">
                  Kelas {selectedResponSiswa.siswa.kelas?.nama || "-"} • Memilih &ldquo;Ya&rdquo; pada {selectedResponSiswa.totalYa} dari {selectedResponSiswa.totalButir} butir
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedResponSiswa(null)}
                className="w-8 h-8 rounded-full hover:bg-slate-200 flex items-center justify-center text-slate-500"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-3">
              {selectedResponSiswa.yaButirIds.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-400">
                  Siswa ini menjawab &ldquo;Tidak&rdquo; pada seluruh butir angket.
                </div>
              ) : (
                angketDetail.butirs
                  .filter((b) => selectedResponSiswa.yaButirIds.includes(b.id))
                  .map((b) => (
                    <div key={b.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-3">
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border shrink-0 ${BIDANG_BADGE[b.bidang] || "bg-slate-100 text-slate-700"}`}>
                        {b.bidang}
                      </span>
                      <p className="text-sm font-medium text-slate-800">{b.pernyataan}</p>
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Tong Sampah AKPD */}
      {isTrashOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-rose-50/40">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center">
                  <Trash2 size={18} />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Tong Sampah Angket AKPD</h3>
                  <p className="text-xs text-slate-500">
                    Angket yang dihapus masih menyimpan seluruh butir &amp; jawaban siswa dan bisa dipulihkan kapan saja.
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
              ) : deletedAngkets.length === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                    <Trash2 size={22} />
                  </div>
                  <p className="text-sm font-semibold text-slate-700">Tong sampah kosong</p>
                  <p className="text-xs text-slate-500">Belum ada angket AKPD yang dihapus.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {deletedAngkets.map((item) => (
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
                          onClick={() => handleRestoreAngket(item)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors"
                        >
                          <RotateCcw size={14} /> Pulihkan
                        </button>
                        <button
                          onClick={() => handlePermanentDeleteAngket(item)}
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
