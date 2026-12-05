"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { getDaftarPenilaian, toggleActiveTugas, updateDeadlineMasal } from "@/actions/penilaian";
import { CheckSquare, Clock, ChevronRight, CheckCircle2, CalendarClock, X } from "lucide-react";
import Link from "next/link";
import Countdown from "@/components/Countdown";
import Swal from "sweetalert2";

export default function DaftarPenilaianPage() {
  const router = useRouter();
  const [dataList, setDataList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedFilterKelas, setSelectedFilterKelas] = useState("");
  const [showDeadlineModal, setShowDeadlineModal] = useState(false);
  const [bulkDeadline, setBulkDeadline] = useState("");
  const [clearDeadline, setClearDeadline] = useState(false);
  const [updatingDeadline, setUpdatingDeadline] = useState(false);

  useEffect(() => {
    const saved = sessionStorage.getItem('penilaian_filter_kelas');
    if (saved) setSelectedFilterKelas(saved);
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    const res = await getDaftarPenilaian();
    if (res.success) {
      setDataList(res.data);
    }
    setLoading(false);
  };

  const handleToggleActive = async (e, item) => {
    e.stopPropagation();
    if (!item.rpp_is_active) {
      Swal.fire(
        "RPP Sedang Nonaktif",
        "Penilaian otomatis nonaktif karena RPP terkait berstatus Nonaktif. Aktifkan RPP terlebih dahulu di Daftar RPP.",
        "info"
      );
      return;
    }

    const res = await toggleActiveTugas(item.tugas_id, item.tugas_is_active);
    if (res.success) {
      window.dispatchEvent(new Event('refreshNotifs'));
      fetchData();
    } else {
      Swal.fire("Gagal", res.message || "Gagal mengubah status penilaian.", "error");
    }
  };

  const getKelasColor = (nama) => {
    if (!nama) return "bg-slate-100 text-slate-600 border-slate-200";
    const colors = [
      "bg-blue-50 text-blue-700 border-blue-200",
      "bg-indigo-50 text-indigo-700 border-indigo-200",
      "bg-violet-50 text-violet-700 border-violet-200",
      "bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200",
      "bg-rose-50 text-rose-700 border-rose-200",
      "bg-orange-50 text-orange-700 border-orange-200",
      "bg-amber-50 text-amber-700 border-amber-200",
      "bg-emerald-50 text-emerald-700 border-emerald-200",
      "bg-teal-50 text-teal-700 border-teal-200",
      "bg-cyan-50 text-cyan-700 border-cyan-200"
    ];
    let hash = 0;
    for (let i = 0; i < nama.length; i++) {
      hash = nama.charCodeAt(i) + ((hash << 5) - hash);
    }
    return colors[Math.abs(hash) % colors.length];
  };

  const formatDate = (dateString) => {
    if (!dateString) return "-";
    const date = new Date(dateString);
    return date.toLocaleDateString('id-ID', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }) + ' WIB';
  };

  const filteredDataList = dataList.filter(
    (item) => selectedFilterKelas === "" || item.kelas_nama === selectedFilterKelas
  );

  const openDeadlineModal = () => {
    const nowWib = new Date(Date.now() + 7 * 60 * 60 * 1000);
    const defaultDate = nowWib.toISOString().slice(0, 10) + "T23:59";
    setBulkDeadline(defaultDate);
    setClearDeadline(false);
    setShowDeadlineModal(true);
  };

  const handleBulkDeadlineSubmit = async (e) => {
    e.preventDefault();
    if (filteredDataList.length === 0) return;

    if (!clearDeadline && !bulkDeadline) {
      Swal.fire("Peringatan", "Pilih tanggal dan jam deadline terlebih dahulu.", "warning");
      return;
    }

    const filterLabel = selectedFilterKelas === "" ? "Semua Kelas" : `Kelas ${selectedFilterKelas}`;
    const deadlineLabel = clearDeadline
      ? "Tanpa Batas Waktu (Dihapus)"
      : formatDate(new Date(bulkDeadline + "+07:00"));

    const confirm = await Swal.fire({
      title: "Ubah Semua Deadline?",
      html: `Tindakan ini akan mengubah tenggat waktu <b>${filteredDataList.length} tugas</b> (${filterLabel}) menjadi:<br/><b class="text-rose-600">${deadlineLabel}</b>`,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Ya, Terapkan",
      cancelButtonText: "Batal",
      confirmButtonColor: "#e11d48"
    });

    if (!confirm.isConfirmed) return;

    setUpdatingDeadline(true);
    const tugasIds = filteredDataList.map((item) => item.tugas_id).filter(Boolean);
    const res = await updateDeadlineMasal(tugasIds, clearDeadline ? null : bulkDeadline);
    setUpdatingDeadline(false);

    if (res.success) {
      setShowDeadlineModal(false);
      Swal.fire("Berhasil!", `Deadline ${res.count} tugas berhasil diperbarui.`, "success");
      fetchData();
    } else {
      Swal.fire("Gagal", res.message || "Gagal memperbarui deadline.", "error");
    }
  };

  return (
    <div className="max-w-5xl mx-auto pb-16 animate-in fade-in zoom-in-95 duration-500">
      
      <header className="mb-8 flex flex-col md:flex-row md:justify-between md:items-end gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Daftar Penilaian Tugas</h2>
          <p className="text-slate-500 mt-1">Pilih tugas KBM yang ingin Anda nilai.</p>
        </div>
        
        {/* Filter Kelas & Aksi Massal */}
        {!loading && dataList.length > 0 && (
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full md:w-auto">
            <select 
              value={selectedFilterKelas}
              onChange={(e) => {
                 setSelectedFilterKelas(e.target.value);
                 sessionStorage.setItem('penilaian_filter_kelas', e.target.value);
              }}
              className="w-full sm:w-56 bg-white border border-slate-200 text-slate-700 px-4 py-2.5 rounded-xl font-semibold shadow-sm focus:outline-none focus:ring-2 focus:ring-pink-100"
            >
              <option value="">Semua Kelas</option>
              {Array.from(new Set(dataList.map(item => item.kelas_nama))).sort().map(kelasNama => (
                <option key={kelasNama} value={kelasNama}>{kelasNama}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={openDeadlineModal}
              disabled={filteredDataList.length === 0}
              className="flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white text-sm font-bold rounded-xl shadow-sm transition-colors whitespace-nowrap"
            >
              <CalendarClock size={16} />
              Ubah Semua Deadline
            </button>
          </div>
        )}
      </header>

      {loading ? (
        <div className="flex justify-center items-center min-h-[40vh]">
          <div className="w-10 h-10 border-4 border-pink-500 border-t-transparent rounded-full animate-spin"></div>
        </div>
      ) : dataList.length === 0 ? (
        <div className="bg-white border border-slate-200 border-dashed rounded-3xl p-16 flex flex-col items-center justify-center text-center shadow-sm">
          <div className="w-20 h-20 bg-slate-50 text-slate-400 rounded-full flex items-center justify-center mb-6">
            <CheckSquare size={40} />
          </div>
          <h1 className="text-2xl font-bold text-slate-800 mb-2">Belum Ada Tugas</h1>
          <p className="text-slate-500 max-w-md mb-6">Anda belum memberikan tugas apa pun di dalam KBM (RPP) yang Anda buat.</p>
          <Link href="/beranda/rpp" className="px-6 py-3 bg-pink-600 hover:bg-pink-700 text-white rounded-xl font-bold transition-colors shadow-md shadow-pink-200">
            Buat KBM & Tugas Baru
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredDataList.map((item) => {
              const isComplete = item.totalDinilai >= item.totalMengerjakan && item.totalMengerjakan > 0;
              const progressPercent = item.totalMengerjakan > 0 ? Math.round((item.totalDinilai / item.totalMengerjakan) * 100) : 0;
              
              // Tiga status warna (atau abu-abu jika nonaktif): Belum ada = merah, Sedang proses = kuning/amber, Selesai semua = hijau
              const statusColor = !item.is_penilaian_active
                ? 'bg-slate-300'
                : item.totalDinilai === 0
                ? 'bg-rose-500'
                : isComplete
                ? 'bg-emerald-500'
                : 'bg-amber-500';
              
              return (
              <div 
                key={item.id} 
                onClick={() => router.push(`/beranda/penilaian/${item.id}?source=penilaian`)}
                className={`border border-slate-200 rounded-2xl p-5 hover:border-pink-300 hover:shadow-md cursor-pointer transition-all group flex flex-col md:flex-row gap-6 md:items-center relative overflow-hidden ${!item.is_penilaian_active ? 'bg-slate-50/70 opacity-75' : 'bg-white'}`}
              >
                {/* Decoration */}
                <div className={`absolute top-0 left-0 w-1.5 h-full ${statusColor}`}></div>

                <div className="flex-1 min-w-0 pl-2 flex items-start gap-4">
                  
                  <div className="w-12 h-12 bg-pink-50 text-pink-600 rounded-2xl flex flex-col items-center justify-center shrink-0 shadow-inner mt-1">
                    <span className="text-xs font-semibold uppercase tracking-wider">Pert</span>
                    <span className="text-lg font-bold leading-none">{item.pertemuan_ke}</span>
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      <span className="px-2.5 py-0.5 bg-rose-50 text-rose-700 text-[10px] font-bold rounded-md uppercase tracking-wider">{item.mapel_nama}</span>
                      <span className={`px-2.5 py-0.5 text-[10px] font-bold rounded-md uppercase tracking-wider border ${getKelasColor(item.kelas_nama)}`}>{item.kelas_nama}</span>
                      {!item.rpp_is_active ? (
                        <button
                          type="button"
                          onClick={(e) => handleToggleActive(e, item)}
                          className="px-2.5 py-0.5 rounded-md bg-red-50 text-red-600 hover:bg-red-100 text-[10px] font-bold border border-red-100 transition-colors"
                          title="RPP sedang nonaktif sehingga penilaian ikut nonaktif"
                        >
                          Nonaktif (RPP Nonaktif)
                        </button>
                      ) : item.tugas_is_active ? (
                        <button
                          type="button"
                          onClick={(e) => handleToggleActive(e, item)}
                          className="px-2.5 py-0.5 rounded-md bg-blue-50 text-blue-600 hover:bg-blue-100 text-[10px] font-bold border border-blue-100 transition-colors"
                          title="Klik untuk menonaktifkan penilaian & menyembunyikan tugas dari siswa serta leger"
                        >
                          Aktif (Terlihat)
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => handleToggleActive(e, item)}
                          className="px-2.5 py-0.5 rounded-md bg-red-50 text-red-600 hover:bg-red-100 text-[10px] font-bold border border-red-100 transition-colors"
                          title="Klik untuk mengaktifkan kembali penilaian & tugas"
                        >
                          Nonaktif (Sembunyi)
                        </button>
                      )}
                      {isComplete && (
                        <span className="flex items-center gap-1 px-2 py-0.5 bg-emerald-50 text-emerald-700 text-[10px] font-bold rounded-md uppercase tracking-wider border border-emerald-100">
                          <CheckCircle2 size={12} /> Selesai Dinilai
                        </span>
                      )}
                    </div>
                  <h3 className="text-lg font-bold text-slate-800 group-hover:text-pink-600 transition-colors truncate">{item.tugas_judul}</h3>
                  <div className="flex items-center gap-2 mt-2 text-xs font-semibold text-slate-500">
                    <Clock size={14} className="text-slate-400" /> 
                    Tenggat: {formatDate(item.deadline)}
                  </div>
                  {item.deadline && (
                    <div className="mt-3">
                      <Countdown deadline={item.deadline} size="normal" />
                    </div>
                  )}
                </div>
                </div>

                <div className="shrink-0 flex gap-6 items-center border-t md:border-t-0 md:border-l border-slate-100 pt-4 md:pt-0 pl-0 md:pl-6 w-full md:w-auto">
                  
                  <div className="flex flex-col gap-1 w-24">
                     <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Terkumpul</span>
                     <span className="text-sm font-black text-slate-700">{item.totalMengerjakan} / {item.totalSiswa}</span>
                  </div>

                  <div className="flex flex-col gap-1 w-24">
                     <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Dinilai</span>
                     <div className="flex items-center gap-2">
                       <span className="text-sm font-black text-slate-700">{item.totalDinilai}</span>
                       <div className="w-full bg-slate-100 rounded-full h-1.5 flex-1">
                         <div className={`h-1.5 rounded-full ${statusColor}`} style={{ width: `${progressPercent}%` }}></div>
                       </div>
                     </div>
                  </div>
                  
                  <div className="hidden md:flex w-10 h-10 rounded-full bg-slate-50 items-center justify-center text-slate-400 group-hover:bg-pink-50 group-hover:text-pink-600 transition-colors">
                    <ChevronRight size={20} />
                  </div>
                </div>

              </div>
             );
          })}
        </div>
      )}

      {/* Modal Ubah Semua Deadline */}
      {showDeadlineModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in"
          onClick={() => !updatingDeadline && setShowDeadlineModal(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center">
                  <CalendarClock size={18} />
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 text-base">Ubah Semua Deadline</h3>
                  <p className="text-xs text-slate-500">
                    Target: <span className="font-bold text-rose-600">{selectedFilterKelas === "" ? "Semua Kelas" : `Kelas ${selectedFilterKelas}`}</span> ({filteredDataList.length} tugas)
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={updatingDeadline}
                onClick={() => setShowDeadlineModal(false)}
                className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-200 hover:bg-slate-300 text-slate-600 transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleBulkDeadlineSubmit} className="p-6 space-y-5">
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">
                  Batas Waktu Pengumpulan Baru (WIB)
                </label>
                <input
                  type="datetime-local"
                  value={bulkDeadline}
                  disabled={clearDeadline || updatingDeadline}
                  onChange={(e) => setBulkDeadline(e.target.value)}
                  required={!clearDeadline}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-rose-400 focus:ring-2 focus:ring-rose-100 transition-all font-medium text-slate-700 disabled:opacity-50"
                />
              </div>

              <label className="flex items-center gap-2.5 cursor-pointer p-3 rounded-xl bg-slate-50 border border-slate-200 hover:bg-slate-100/70 transition-colors">
                <input
                  type="checkbox"
                  checked={clearDeadline}
                  disabled={updatingDeadline}
                  onChange={(e) => setClearDeadline(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                />
                <span className="text-xs font-bold text-slate-700">
                  Hapus batas waktu (tanpa deadline)
                </span>
              </label>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={updatingDeadline}
                  onClick={() => setShowDeadlineModal(false)}
                  className="px-4 py-2.5 rounded-xl font-bold text-sm text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={updatingDeadline}
                  className="px-5 py-2.5 rounded-xl font-bold text-sm text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 transition-colors shadow-sm shadow-rose-200"
                >
                  {updatingDeadline ? "Menyimpan..." : "Terapkan Deadline"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
