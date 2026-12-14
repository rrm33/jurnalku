"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { getAdminPengaturan, saveAdminPengaturan } from "@/actions/pengaturan";
import { compressImageHighQuality } from "@/utils/image-compress";
import {
  Settings,
  Image as ImageIcon,
  Upload,
  Save,
  Trash2,
  Building2,
  Globe,
  FileText,
  UserCheck,
} from "lucide-react";
import Swal from "sweetalert2";

export default function PengaturanAdminPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    instansi: "PEMERINTAH PROVINSI JAWA TIMUR",
    dinas: "DINAS PENDIDIKAN",
    nama_sekolah: "SMKN NEGERI 6 JEMBER",
    alamat: "JL. PB. Sudirman No. 114 Telp. (0336)441347,Fax (0336)444493 Tanggul – Jember 68155",
    kontak: "Pos-el : smkn6.jember@yahoo.com, Laman : smkn6jember.sch.id",
    kota: "Jember",
    nama_kepsek: "Evi Silviana, S. Pd, M.M",
    nip_kepsek: "19750527 199903 2 005",
  });

  // Logo Web / Aplikasi
  const [logoWebFile, setLogoWebFile] = useState(null);
  const [logoWebPreview, setLogoWebPreview] = useState(null);
  const [removeLogoWeb, setRemoveLogoWeb] = useState(false);

  // Logo Sekolah / Kop Surat
  const [logoKopFile, setLogoKopFile] = useState(null);
  const [logoKopPreview, setLogoKopPreview] = useState(null);
  const [removeLogoKop, setRemoveLogoKop] = useState(false);

  useEffect(() => {
    let active = true;
    getAdminPengaturan().then((res) => {
      if (!active) return;
      if (!res.success) {
        Swal.fire({
          title: "Akses Ditolak",
          text: res.message || "Halaman Pengaturan hanya untuk Administrator.",
          icon: "error",
          confirmButtonColor: "#e11d48",
        }).then(() => {
          router.replace("/beranda");
        });
        return;
      }

      const d = res.data || {};
      setForm({
        instansi: d.instansi || "",
        dinas: d.dinas || "",
        nama_sekolah: d.nama_sekolah || "",
        alamat: d.alamat || "",
        kontak: d.kontak || "",
        kota: d.kota || "",
        nama_kepsek: d.nama_kepsek || "",
        nip_kepsek: d.nip_kepsek || "",
      });
      setLogoWebPreview(d.logo_web || null);
      setLogoKopPreview(d.logo_kop || null);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [router]);

  const handleSelectLogo = async (e, kind) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    try {
      const res = await compressImageHighQuality(file, {
        maxDimension: 600,
        quality: 0.92,
        preservePng: true,
      });
      const preview = URL.createObjectURL(res.file);
      if (kind === "web") {
        setLogoWebFile(res.file);
        setLogoWebPreview(preview);
        setRemoveLogoWeb(false);
      } else {
        setLogoKopFile(res.file);
        setLogoKopPreview(preview);
        setRemoveLogoKop(false);
      }
    } catch (err) {
      Swal.fire("Gagal Memproses Logo", err?.message || "Pastikan file berupa gambar PNG/JPG/WebP.", "error");
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);

    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => fd.append(k, v || ""));
    if (logoWebFile) fd.append("logo_web", logoWebFile);
    if (logoKopFile) fd.append("logo_kop", logoKopFile);
    if (removeLogoWeb) fd.append("remove_logo_web", "true");
    if (removeLogoKop) fd.append("remove_logo_kop", "true");

    const res = await saveAdminPengaturan(fd);
    setSaving(false);

    if (res.success) {
      setLogoWebFile(null);
      setLogoKopFile(null);
      setRemoveLogoWeb(false);
      setRemoveLogoKop(false);
      if (res.data) {
        setLogoWebPreview(res.data.logo_web || null);
        setLogoKopPreview(res.data.logo_kop || null);
      }
      window.dispatchEvent(new CustomEvent("refreshSchoolBranding"));
      Swal.fire({
        title: "Berhasil Disimpan",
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
        <div className="w-10 h-10 border-4 border-rose-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto pb-20 space-y-6 animate-in fade-in duration-300">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-rose-500 to-pink-600 text-white flex items-center justify-center shadow-md shrink-0">
            <Settings size={26} />
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-800 tracking-tight">Pengaturan Aplikasi &amp; Sekolah</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Kelola Logo Web (tampilan aplikasi), Logo Sekolah (khusus Kop Surat PDF), serta identitas sekolah &amp; Kepala Sekolah.
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Dua Logo Terpisah: Logo Web & Logo Sekolah */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Card 1: Logo Web / Aplikasi */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-rose-700 font-bold text-sm">
                <Globe size={18} />
                <h2>Logo Web / Aplikasi</h2>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Ditampilkan pada <b>sidebar menu</b> (Guru, BK, Siswa), <b>halaman depan</b>, dan <b>halaman login</b> web. Jika kosong, menggunakan ikon bawaan aplikasi.
              </p>
            </div>

            <div className="flex items-center gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
              <div className="w-20 h-20 rounded-2xl bg-white border border-slate-300 flex items-center justify-center overflow-hidden shrink-0 p-1.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={logoWebPreview || "/icon-512x512.png"}
                  alt="Preview Logo Web"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="flex-1 space-y-2">
                <div className="text-[11px] font-bold text-slate-600">
                  {logoWebPreview ? "Logo Web Kustom Aktif" : "Menggunakan Logo Bawaan"}
                </div>
                <div className="flex flex-wrap gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl cursor-pointer shadow-xs transition-colors">
                    <Upload size={14} /> Unggah Logo Web
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleSelectLogo(e, "web")}
                      className="hidden"
                    />
                  </label>
                  {logoWebPreview && (
                    <button
                      type="button"
                      onClick={() => {
                        setLogoWebFile(null);
                        setLogoWebPreview(null);
                        setRemoveLogoWeb(true);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-2 bg-white hover:bg-rose-50 text-rose-600 border border-rose-200 text-xs font-bold rounded-xl transition-colors"
                    >
                      <Trash2 size={13} /> Reset Default
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: Logo Sekolah / Kop Surat */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-teal-700 font-bold text-sm">
                <Building2 size={18} />
                <h2>Logo Sekolah / Kop Surat PDF</h2>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                <b>Terpisah dari logo web.</b> Khusus dicetak di sebelah kiri <b>Kop Surat</b> laporan resmi sekolah (seperti Laporan Pelaksanaan Layanan BK SMKN Negeri 6 Jember).
              </p>
            </div>

            <div className="flex items-center gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
              <div className="w-20 h-20 rounded-2xl bg-white border border-slate-300 flex items-center justify-center overflow-hidden shrink-0 p-1.5">
                {logoKopPreview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={logoKopPreview} alt="Preview Logo Sekolah" className="w-full h-full object-contain" />
                ) : (
                  <div className="text-center text-slate-400">
                    <ImageIcon size={24} className="mx-auto mb-0.5" />
                    <span className="text-[10px] font-semibold">Kosong</span>
                  </div>
                )}
              </div>
              <div className="flex-1 space-y-2">
                <div className="text-[11px] font-bold text-slate-600">
                  {logoKopPreview ? "Logo Sekolah / Pemprov Terpasang" : "Belum Ada Logo Kop Sekolah"}
                </div>
                <div className="flex flex-wrap gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-xl cursor-pointer shadow-xs transition-colors">
                    <Upload size={14} /> Unggah Logo Sekolah
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleSelectLogo(e, "kop")}
                      className="hidden"
                    />
                  </label>
                  {logoKopPreview && (
                    <button
                      type="button"
                      onClick={() => {
                        setLogoKopFile(null);
                        setLogoKopPreview(null);
                        setRemoveLogoKop(true);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-2 bg-white hover:bg-rose-50 text-rose-600 border border-rose-200 text-xs font-bold rounded-xl transition-colors"
                    >
                      <Trash2 size={13} /> Hapus
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Card 3: Identitas Kop Surat & Kepala Sekolah */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5">
          <div className="flex items-center gap-2 text-slate-800 font-bold text-base border-b border-slate-100 pb-3">
            <FileText size={18} className="text-slate-600" />
            <h2>Identitas Kop Surat &amp; Kepala Sekolah</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                Instansi / Pemerintah Provinsi
              </label>
              <input
                type="text"
                value={form.instansi}
                onChange={(e) => setForm({ ...form, instansi: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border-2 border-slate-300 rounded-xl text-sm font-semibold text-slate-800 outline-none focus:bg-white focus:border-rose-400"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                Dinas Pendidikan
              </label>
              <input
                type="text"
                value={form.dinas}
                onChange={(e) => setForm({ ...form, dinas: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border-2 border-slate-300 rounded-xl text-sm font-semibold text-slate-800 outline-none focus:bg-white focus:border-rose-400"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
              Nama Sekolah *
            </label>
            <input
              type="text"
              required
              value={form.nama_sekolah}
              onChange={(e) => setForm({ ...form, nama_sekolah: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-slate-50 border-2 border-slate-300 rounded-xl text-sm font-bold text-slate-800 outline-none focus:bg-white focus:border-rose-400"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
              Alamat &amp; Telepon Kop Surat
            </label>
            <input
              type="text"
              value={form.alamat}
              onChange={(e) => setForm({ ...form, alamat: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-slate-50 border-2 border-slate-300 rounded-xl text-sm text-slate-800 outline-none focus:bg-white focus:border-rose-400"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                Pos-el &amp; Laman Web Sekolah
              </label>
              <input
                type="text"
                value={form.kontak}
                onChange={(e) => setForm({ ...form, kontak: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border-2 border-slate-300 rounded-xl text-sm text-slate-800 outline-none focus:bg-white focus:border-rose-400"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                Kota Tanda Tangan
              </label>
              <input
                type="text"
                value={form.kota}
                onChange={(e) => setForm({ ...form, kota: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border-2 border-slate-300 rounded-xl text-sm font-semibold text-slate-800 outline-none focus:bg-white focus:border-rose-400"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100">
            <div className="flex items-center gap-2 text-slate-700 font-bold text-xs uppercase tracking-wider mb-3">
              <UserCheck size={15} /> Penanda Tangan Kepala Sekolah
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                  Nama Kepala Sekolah
                </label>
                <input
                  type="text"
                  value={form.nama_kepsek}
                  onChange={(e) => setForm({ ...form, nama_kepsek: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border-2 border-slate-300 rounded-xl text-sm font-semibold text-slate-800 outline-none focus:bg-white focus:border-rose-400"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                  NIP Kepala Sekolah
                </label>
                <input
                  type="text"
                  value={form.nip_kepsek}
                  onChange={(e) => setForm({ ...form, nip_kepsek: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border-2 border-slate-300 rounded-xl text-sm font-semibold text-slate-800 outline-none focus:bg-white focus:border-rose-400"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-3 border-t border-slate-100">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-6 py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold rounded-xl shadow-sm shadow-rose-200 disabled:opacity-50 transition-colors"
            >
              <Save size={16} />
              {saving ? "Menyimpan..." : "Simpan Pengaturan"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
