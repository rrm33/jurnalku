"use client";

import { useState, useEffect, Suspense } from "react";
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation";
import { getCatatanBkBySiswa, saveCatatanBk, deleteCatatanBk } from "@/actions/catatan-bk";
import { BK_KATEGORI_LIST, BK_STATUS_LIST, getBkKategoriMeta } from "@/utils/bk-categories";
import {
  ArrowLeft, Plus, Edit2, Trash2, Award, AlertTriangle, MessageCircle,
  Home, PhoneCall, FileText, Printer, Search, X, Calendar, UserCheck, CheckCircle2, Clock
} from "lucide-react";
import Swal from "sweetalert2";

const KATEGORI_LIST = BK_KATEGORI_LIST;

const STATUS_LIST = BK_STATUS_LIST;

function CatatanBkSiswaContent() {
  const params = useParams();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const siswaId = params?.id;
  const baseBackPath = pathname?.startsWith("/beranda-bk") ? "/beranda-bk/siswa" : "/beranda/master/siswa";
  const backQuery = searchParams.get("back");
  const backPath = backQuery ? `${baseBackPath}?${backQuery}` : baseBackPath;

  const [siswa, setSiswa] = useState(null);
  const [catatanList, setCatatanList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterKategori, setFilterKategori] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [search, setSearch] = useState("");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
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

  const fetchData = async (showLoader = true) => {
    if (showLoader) setLoading(true);
    const res = await getCatatanBkBySiswa(siswaId);
    if (!res.success) {
      Swal.fire({
        title: "Akses Ditolak / Gagal",
        text: res.message || "Gagal memuat catatan BK.",
        icon: "error",
        confirmButtonColor: "#0d9488",
      }).then(() => {
        router.replace(backPath);
      });
      return;
    }
    setSiswa(res.data.siswa);
    setCatatanList(res.data.catatanList || []);
    setLoading(false);
  };

  useEffect(() => {
    if (!siswaId) return;
    let active = true;
    getCatatanBkBySiswa(siswaId).then((res) => {
      if (!active) return;
      if (!res.success) {
        Swal.fire({
          title: "Akses Ditolak / Gagal",
          text: res.message || "Gagal memuat catatan BK.",
          icon: "error",
          confirmButtonColor: "#0d9488",
        }).then(() => {
          router.replace(backPath);
        });
        return;
      }
      setSiswa(res.data.siswa);
      setCatatanList(res.data.catatanList || []);
      setLoading(false);
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [siswaId]);

  const getWaLink = (number) => {
    if (!number) return null;
    let num = number.replace(/\D/g, "");
    if (num.startsWith("0")) num = "62" + num.substring(1);
    return `https://wa.me/${num}`;
  };

  const openAddModal = () => {
    const todayWib = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
    setFormData({
      id: null,
      kategori: "Konseling Individu",
      judul: "",
      deskripsi: "",
      poin: 0,
      tindakan: "",
      status: "Selesai",
      tanggal: todayWib,
    });
    setIsModalOpen(true);
  };

  const openEditModal = (item) => {
    const tglStr = item.tanggal
      ? new Date(new Date(item.tanggal).getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10);
    setFormData({
      id: item.id,
      kategori: item.kategori || "Konseling Individu",
      judul: item.judul || "",
      deskripsi: item.deskripsi || "",
      poin: item.poin || 0,
      tindakan: item.tindakan || "",
      status: item.status || "Selesai",
      tanggal: tglStr,
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    const res = await saveCatatanBk({
      ...formData,
      siswa_id: siswaId,
    });
    setSaving(false);

    if (res.success) {
      setIsModalOpen(false);
      Swal.fire("Berhasil", res.message, "success");
      fetchData();
    } else {
      Swal.fire("Gagal", res.message || "Gagal menyimpan catatan BK.", "error");
    }
  };

  const handleDelete = async (id) => {
    const confirm = await Swal.fire({
      title: "Hapus Catatan BK?",
      text: "Catatan dan poin terkait pada riwayat ini akan dihapus permanen.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Ya, Hapus",
      cancelButtonText: "Batal",
      confirmButtonColor: "#e11d48",
    });

    if (confirm.isConfirmed) {
      const res = await deleteCatatanBk(id, siswaId);
      if (res.success) {
        Swal.fire("Terhapus!", res.message, "success");
        fetchData();
      } else {
        Swal.fire("Gagal", res.message || "Gagal menghapus catatan.", "error");
      }
    }
  };

  const handlePrintPDF = () => {
    const url = `/api/bk/catatan/pdf?siswaId=${encodeURIComponent(siswaId)}`;
    window.open(url, "_blank", "noopener,noreferrer");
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

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-[60vh]">
        <div className="w-10 h-10 border-4 border-teal-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!siswa) return null;

  const totalPelanggaranPoin = catatanList
    .filter((c) => c.kategori === "Pelanggaran")
    .reduce((acc, c) => acc + (c.poin || 0), 0);
  const totalPrestasiPoin = catatanList
    .filter((c) => c.kategori === "Prestasi")
    .reduce((acc, c) => acc + (c.poin || 0), 0);
  const skorBersih = totalPrestasiPoin - totalPelanggaranPoin;

  const filteredList = catatanList.filter((item) => {
    const matchKat = !filterKategori || item.kategori === filterKategori;
    const matchStatus = !filterStatus || item.status === filterStatus;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      (item.judul && item.judul.toLowerCase().includes(q)) ||
      (item.deskripsi && item.deskripsi.toLowerCase().includes(q)) ||
      (item.tindakan && item.tindakan.toLowerCase().includes(q));
    return matchKat && matchStatus && matchSearch;
  });

  return (
    <div className="max-w-5xl mx-auto pb-20 space-y-6 animate-in fade-in duration-300">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={() => router.push(backPath)}
          className="inline-flex items-center gap-2 text-slate-500 hover:text-teal-700 font-bold text-sm transition-colors"
        >
          <ArrowLeft size={18} /> Kembali ke Data Siswa
        </button>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handlePrintPDF}
            className="inline-flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs md:text-sm font-bold rounded-xl shadow-sm transition-colors"
          >
            <Printer size={16} /> Cetak PDF Catatan BK
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-2 px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs md:text-sm font-bold rounded-xl shadow-sm shadow-teal-200 transition-colors"
          >
            <Plus size={16} /> Tambah Catatan BK
          </button>
        </div>
      </div>

      {/* Header Profil Siswa */}
      <div className="bg-gradient-to-r from-teal-600 to-emerald-700 rounded-2xl p-6 text-white shadow-md flex flex-col md:flex-row items-center gap-6">
        <div className="w-20 h-20 rounded-full bg-white/20 border-2 border-white overflow-hidden flex items-center justify-center shrink-0">
          {siswa.foto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={siswa.foto} alt={siswa.nama} className="w-full h-full object-cover" />
          ) : (
            <span className="text-2xl font-black">{siswa.nama?.charAt(0).toUpperCase()}</span>
          )}
        </div>
        <div className="flex-1 text-center md:text-left">
          <div className="text-xs font-bold uppercase tracking-wider text-teal-100 mb-1">
            Buku Catatan Bimbingan Konseling (BK)
          </div>
          <h1 className="text-2xl font-black">{siswa.nama}</h1>
          <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 text-xs font-semibold text-teal-50 mt-2">
            <span className="bg-white/20 px-2.5 py-1 rounded-lg">NISN: {siswa.nisn}</span>
            {siswa.nis && <span className="bg-white/20 px-2.5 py-1 rounded-lg">NIS: {siswa.nis}</span>}
            <span className="bg-white/20 px-2.5 py-1 rounded-lg">Kelas: {siswa.kelas?.nama || "-"}</span>
            <span className="bg-white/20 px-2.5 py-1 rounded-lg">Status: {siswa.status || "Aktif"}</span>
          </div>
        </div>
        <div className="flex flex-wrap justify-center gap-2 shrink-0">
          {siswa.hp && (
            <a
              href={getWaLink(siswa.hp)}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-2 bg-white text-emerald-700 hover:bg-emerald-50 rounded-xl text-xs font-bold shadow-sm transition-colors"
            >
              WA Siswa: {siswa.hp}
            </a>
          )}
          {siswa.hp_ortu && (
            <a
              href={getWaLink(siswa.hp_ortu)}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-2 bg-amber-400 text-slate-900 hover:bg-amber-300 rounded-xl text-xs font-bold shadow-sm transition-colors"
            >
              WA Ortu: {siswa.hp_ortu}
            </a>
          )}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Total Catatan</p>
          <h3 className="text-2xl font-black text-slate-800 mt-1">{catatanList.length}</h3>
        </div>
        <div className="bg-rose-50/70 p-4 rounded-2xl border border-rose-200 shadow-sm">
          <p className="text-[11px] font-bold text-rose-500 uppercase tracking-wider">Poin Pelanggaran</p>
          <h3 className="text-2xl font-black text-rose-700 mt-1">-{totalPelanggaranPoin}</h3>
        </div>
        <div className="bg-emerald-50/70 p-4 rounded-2xl border border-emerald-200 shadow-sm">
          <p className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider">Poin Prestasi</p>
          <h3 className="text-2xl font-black text-emerald-700 mt-1">+{totalPrestasiPoin}</h3>
        </div>
        <div className="bg-teal-50/70 p-4 rounded-2xl border border-teal-200 shadow-sm">
          <p className="text-[11px] font-bold text-teal-600 uppercase tracking-wider">Skor Poin Bersih</p>
          <h3 className={`text-2xl font-black mt-1 ${skorBersih < 0 ? "text-rose-600" : "text-teal-800"}`}>
            {skorBersih > 0 ? `+${skorBersih}` : skorBersih}
          </h3>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari judul, kronologi, atau tindak lanjut..."
            className="w-full pl-10 pr-9 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:bg-white focus:border-teal-400"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              title="Bersihkan"
            >
              <X size={15} />
            </button>
          )}
        </div>
        <select
          value={filterKategori}
          onChange={(e) => setFilterKategori(e.target.value)}
          className="px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-700 outline-none focus:border-teal-400"
        >
          <option value="">Semua Kategori</option>
          {KATEGORI_LIST.map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-700 outline-none focus:border-teal-400"
        >
          <option value="">Semua Status</option>
          {STATUS_LIST.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {/* Daftar Catatan BK */}
      {filteredList.length === 0 ? (
        <div className="bg-white border border-slate-200 border-dashed rounded-2xl p-12 text-center">
          <FileText size={36} className="mx-auto text-slate-300 mb-3" />
          <h3 className="font-bold text-slate-700 text-lg">Belum Ada Catatan BK</h3>
          <p className="text-slate-500 text-sm mt-1 mb-5">
            Belum ada riwayat prestasi, pelanggaran, bimbingan, atau tindak lanjut yang sesuai filter.
          </p>
          <button
            onClick={openAddModal}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold rounded-xl shadow-sm transition-colors"
          >
            <Plus size={16} /> Tambah Catatan Pertama
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredList.map((item) => {
            const style = getKategoriStyle(item.kategori);
            return (
              <div
                key={item.id}
                className={`bg-white border border-slate-200 border-l-4 ${style.border} rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border ${style.badge}`}>
                      {style.icon} {item.kategori}
                    </span>
                    {item.poin > 0 && (
                      <span
                        className={`px-2.5 py-1 rounded-lg text-xs font-black border ${
                          item.kategori === "Pelanggaran"
                            ? "bg-rose-600 text-white border-rose-600"
                            : item.kategori === "Prestasi"
                            ? "bg-emerald-600 text-white border-emerald-600"
                            : "bg-slate-700 text-white border-slate-700"
                        }`}
                      >
                        {item.kategori === "Pelanggaran" ? `-${item.poin}` : item.kategori === "Prestasi" ? `+${item.poin}` : item.poin} Poin
                      </span>
                    )}
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border ${
                        item.status === "Selesai"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : item.status === "Perlu Tindak Lanjut"
                          ? "bg-amber-50 text-amber-700 border-amber-200"
                          : item.status === "Dijadwalkan"
                          ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                          : "bg-blue-50 text-blue-700 border-blue-200"
                      }`}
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

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => window.open(`/api/bk/layanan/detail/pdf?id=${item.id}`, "_blank", "noopener,noreferrer")}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold rounded-lg shadow-xs transition-colors"
                      title="Cetak Laporan Pelaksanaan Layanan (PDF)"
                    >
                      <Printer size={13} /> Cetak PDF
                    </button>
                    {item.kelas_id && !item.siswa_id ? (
                      <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-bold">
                        Klasikal Kelas {item.kelas?.nama || ""}
                      </span>
                    ) : (
                      <>
                        <button
                          onClick={() => openEditModal(item)}
                          className="p-2 text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                          title="Edit Catatan"
                        >
                          <Edit2 size={16} />
                        </button>
                        <button
                          onClick={() => handleDelete(item.id)}
                          className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                          title="Hapus Catatan"
                        >
                          <Trash2 size={16} />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <h3 className="text-base md:text-lg font-bold text-slate-800 mb-2">{item.judul}</h3>
                <p className="text-sm text-slate-600 whitespace-pre-wrap leading-relaxed bg-slate-50 p-3.5 rounded-xl border border-slate-100">
                  {item.deskripsi}
                </p>

                {item.tindakan && item.tindakan.trim() !== "" && (
                  <div className="mt-3 p-3.5 rounded-xl bg-teal-50/60 border border-teal-100">
                    <span className="text-[11px] font-bold text-teal-700 uppercase tracking-wider block mb-1">
                      Tindak Lanjut / Penanganan:
                    </span>
                    <p className="text-sm text-teal-900 whitespace-pre-wrap">{item.tindakan}</p>
                  </div>
                )}

                <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400 font-medium">
                  <span className="inline-flex items-center gap-1.5">
                    <UserCheck size={13} /> Dicatat oleh: <b className="text-slate-600">{item.guru?.nama || "-"}</b>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Tambah / Edit Catatan BK */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in"
          onClick={() => !saving && setIsModalOpen(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50 sticky top-0 z-10">
              <h3 className="font-bold text-slate-800 text-lg">
                {formData.id ? "Edit Catatan BK" : "Tambah Catatan BK"}
              </h3>
              <button
                type="button"
                disabled={saving}
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-200 hover:bg-slate-300 text-slate-600"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 bg-white">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Tanggal *
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.tanggal}
                    onChange={(e) => setFormData({ ...formData, tanggal: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border-2 border-slate-300 rounded-xl text-sm font-medium text-slate-800 outline-none focus:bg-white focus:border-teal-500 focus:ring-2 focus:ring-teal-100 transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Kategori *
                  </label>
                  <select
                    required
                    value={formData.kategori}
                    onChange={(e) => setFormData({ ...formData, kategori: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border-2 border-slate-300 rounded-xl text-sm font-bold text-slate-800 outline-none focus:bg-white focus:border-teal-500 focus:ring-2 focus:ring-teal-100 transition-colors"
                  >
                    {KATEGORI_LIST.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Poin (Opsional, 0 jika konseling biasa)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formData.poin}
                    onChange={(e) => setFormData({ ...formData, poin: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border-2 border-slate-300 rounded-xl text-sm font-bold text-slate-800 outline-none focus:bg-white focus:border-teal-500 focus:ring-2 focus:ring-teal-100 transition-colors"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    {formData.kategori === "Pelanggaran"
                      ? "Akan dihitung sebagai pengurang skor (-)."
                      : formData.kategori === "Prestasi"
                      ? "Akan dihitung sebagai penambah skor (+)."
                      : "Poin pencatatan tambahan."}
                  </p>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Status Penanganan *
                  </label>
                  <select
                    required
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border-2 border-slate-300 rounded-xl text-sm font-bold text-slate-800 outline-none focus:bg-white focus:border-teal-500 focus:ring-2 focus:ring-teal-100 transition-colors"
                  >
                    {STATUS_LIST.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Judul Catatan *
                </label>
                <input
                  type="text"
                  required
                  value={formData.judul}
                  onChange={(e) => setFormData({ ...formData, judul: e.target.value })}
                  placeholder="Contoh: Terlambat masuk sekolah / Juara 1 LKS / Konseling Karir"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border-2 border-slate-300 rounded-xl text-sm font-semibold text-slate-800 placeholder:text-slate-400 outline-none focus:bg-white focus:border-teal-500 focus:ring-2 focus:ring-teal-100 transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Uraian / Kronologi / Isi Bimbingan *
                </label>
                <textarea
                  required
                  rows={4}
                  value={formData.deskripsi}
                  onChange={(e) => setFormData({ ...formData, deskripsi: e.target.value })}
                  placeholder="Tuliskan detail kronologi kejadian, hasil konseling, atau prestasi yang diraih..."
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
                  placeholder="Contoh: Surat pernyataan, pemanggilan orang tua, pendampingan berkala..."
                  className="w-full px-3.5 py-2.5 bg-slate-50 border-2 border-slate-300 rounded-xl text-sm text-slate-800 placeholder:text-slate-400 outline-none focus:bg-white focus:border-teal-500 focus:ring-2 focus:ring-teal-100 resize-none transition-colors"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl font-bold text-sm text-slate-600 bg-slate-100 hover:bg-slate-200"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2.5 rounded-xl font-bold text-sm text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-50 shadow-sm shadow-teal-200"
                >
                  {saving ? "Menyimpan..." : "Simpan Catatan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CatatanBkSiswaPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center items-center min-h-[60vh]">
          <div className="w-10 h-10 border-4 border-teal-500 border-t-transparent rounded-full animate-spin"></div>
        </div>
      }
    >
      <CatatanBkSiswaContent />
    </Suspense>
  );
}
