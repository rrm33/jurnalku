"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { getBkKelasBimbingan, saveBkKelasBimbingan } from "@/actions/pengaturan";
import {
  Settings,
  Users,
  Save,
  Check,
  Search,
  X,
  Info,
  CheckSquare,
  RotateCcw,
} from "lucide-react";
import Swal from "sweetalert2";

export default function PengaturanBkPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [namaGuru, setNamaGuru] = useState("");
  const [kelasList, setKelasList] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [search, setSearch] = useState("");

  useEffect(() => {
    let active = true;
    getBkKelasBimbingan().then((res) => {
      if (!active) return;
      if (!res.success) {
        Swal.fire({
          title: "Akses Ditolak",
          text: res.message || "Gagal memuat pengaturan BK.",
          icon: "error",
          confirmButtonColor: "#0d9488",
        }).then(() => {
          router.replace("/beranda-bk");
        });
        return;
      }
      setIsAdmin(Boolean(res.data.isAdmin));
      setNamaGuru(res.data.namaGuru || "Guru BK");
      setKelasList(res.data.kelasList || []);
      setSelectedIds(res.data.selectedKelasIds || []);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [router]);

  const filteredKelas = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return kelasList;
    return kelasList.filter((k) => k.nama?.toLowerCase().includes(q));
  }, [kelasList, search]);

  const toggleKelas = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    setSelectedIds(kelasList.map((k) => k.id));
  };

  const handleClearAll = () => {
    setSelectedIds([]);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    const res = await saveBkKelasBimbingan(selectedIds);
    setSaving(false);

    if (res.success) {
      Swal.fire({
        title: "Tersimpan",
        text: res.message,
        icon: "success",
        timer: 1600,
        showConfirmButton: false,
      });
    } else {
      Swal.fire("Gagal", res.message, "error");
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-[60vh]">
        <div className="w-10 h-10 border-4 border-teal-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto pb-20 space-y-6 animate-in fade-in duration-300">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-600 text-white flex items-center justify-center shadow-md shrink-0">
            <Settings size={26} />
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-800 tracking-tight">Pengaturan Kelas Bimbingan</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Pilih kelas yang menjadi binaan <b>{namaGuru}</b> pada Portal Layanan BK.
            </p>
          </div>
        </div>
        <div className="px-3.5 py-2 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 text-xs font-bold shrink-0">
          {selectedIds.length > 0
            ? `${selectedIds.length} dari ${kelasList.length} Kelas Dipilih`
            : "Semua Kelas Aktif"}
        </div>
      </div>

      {/* Info Box */}
      <div className="bg-teal-50/80 border border-teal-200 rounded-2xl p-4 flex items-start gap-3 text-xs text-teal-900 leading-relaxed">
        <Info size={18} className="text-teal-600 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p>
            Kelas bimbingan yang dipilih di sini akan otomatis memfilter data di{" "}
            <b>Beranda BK</b>, <b>Layanan BK</b>, <b>AKPD</b>, dan <b>Tes Bakat Minat</b> agar fokus pada siswa binaan Anda.
          </p>
          <p className="text-teal-700">
            Halaman <b>Data Siswa</b> dan <b>Maps Siswa</b> tetap menampilkan seluruh siswa sekolah. Jika tidak ada kelas yang dicentang, semua kelas akan ditampilkan.
            {isAdmin && " (Catatan: Sebagai Admin, tampilan Portal BK Anda tetap menampilkan semua kelas untuk pengawasan.)"}
          </p>
        </div>
      </div>

      {/* Form Checklist Kelas */}
      <form onSubmit={handleSave} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="relative flex-1 max-w-sm">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama kelas..."
              className="w-full pl-10 pr-9 py-2 bg-slate-50 border-2 border-slate-300 rounded-xl text-sm font-medium text-slate-800 outline-none focus:bg-white focus:border-teal-500"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X size={15} />
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleSelectAll}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
            >
              <CheckSquare size={14} /> Pilih Semua
            </button>
            <button
              type="button"
              onClick={handleClearAll}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 transition-colors"
            >
              <RotateCcw size={14} /> Kosongkan (Semua)
            </button>
          </div>
        </div>

        {filteredKelas.length === 0 ? (
          <div className="py-10 text-center text-slate-400 text-sm">
            Tidak ada kelas yang cocok dengan pencarian &ldquo;{search}&rdquo;.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {filteredKelas.map((k) => {
              const checked = selectedIds.includes(k.id);
              return (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => toggleKelas(k.id)}
                  className={`p-3.5 rounded-xl border-2 text-left flex items-center justify-between gap-2 transition-all ${
                    checked
                      ? "bg-teal-50 border-teal-500 text-teal-900 shadow-xs"
                      : "bg-slate-50 border-slate-200 hover:border-teal-300 text-slate-700"
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Users size={15} className={checked ? "text-teal-600 shrink-0" : "text-slate-400 shrink-0"} />
                    <span className="text-sm font-bold truncate">{k.nama}</span>
                  </div>
                  <div
                    className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                      checked ? "bg-teal-600 border-teal-600 text-white" : "bg-white border-slate-300"
                    }`}
                  >
                    {checked && <Check size={13} />}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        <div className="flex justify-end pt-4 border-t border-slate-100">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-2.5 bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold rounded-xl shadow-sm shadow-teal-200 disabled:opacity-50 transition-colors"
          >
            <Save size={16} />
            {saving ? "Menyimpan..." : "Simpan Kelas Bimbingan"}
          </button>
        </div>
      </form>
    </div>
  );
}
