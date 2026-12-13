"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { getDashboardStats } from "@/actions/dashboard";
import { getSessionClient } from "@/actions/auth";
import { formatSapaanGuru } from "@/utils/greeting";
import {
  Users, BookOpen, Layers, HeartHandshake, Map, ClipboardList, Megaphone, FileSpreadsheet, Compass
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer
} from "recharts";

export default function DashboardBkPage() {
  const router = useRouter();
  const [stats, setStats] = useState(null);
  const [userInfo, setUserInfo] = useState({ nama: "", gender: null });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const [sess, res] = await Promise.all([getSessionClient(), getDashboardStats()]);
      const staff = res.success && res.data?.currentUser ? res.data.currentUser : sess;
      if (staff?.nama) {
        setUserInfo({ nama: staff.nama, gender: staff.gender || null });
      }
      if (res.success) setStats(res.data);
      setLoading(false);
    }
    load();
  }, []);

  if (loading) {
    return (
      <div className="p-6 md:p-8 flex items-center justify-center min-h-[80vh]">
        <div className="w-8 h-8 border-4 border-teal-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!stats) return null;

  return (
    <div className="max-w-7xl mx-auto space-y-6 md:space-y-8 animate-in fade-in duration-500 pb-10">
      {/* Header */}
      <div className="bg-gradient-to-br from-teal-600 via-emerald-600 to-cyan-700 rounded-2xl p-6 md:p-8 text-white shadow-lg">
        <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/20 rounded-full text-xs font-bold mb-3 border border-white/20">
          <HeartHandshake size={14} /> Portal Layanan Bimbingan Konseling
        </div>
        <h1 className="text-2xl md:text-3xl font-black tracking-tight">
          Selamat Datang{userInfo.nama ? `, ${formatSapaanGuru(userInfo.nama, userInfo.gender)}` : ""}!
        </h1>
        <p className="text-teal-50 mt-1.5 text-sm md:text-base max-w-2xl">
          Pantau data siswa, peta lokasi tempat tinggal, leger nilai, serta sampaikan pesan atau broadcast ke seluruh siswa dari satu tempat.
        </p>
      </div>

      {/* Ringkasan Statistik */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 md:gap-6">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center shrink-0">
            <Users size={24} />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Siswa</p>
            <h3 className="text-2xl md:text-3xl font-black text-slate-800">{stats.totalSiswa}</h3>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <Layers size={24} />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Kelas</p>
            <h3 className="text-2xl md:text-3xl font-black text-slate-800">{stats.totalKelas}</h3>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <BookOpen size={24} />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Mata Pelajaran</p>
            <h3 className="text-2xl md:text-3xl font-black text-slate-800">{stats.totalMapel}</h3>
          </div>
        </div>
      </div>

      {/* Akses Cepat Layanan BK */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 md:gap-4">
        <button
          onClick={() => router.push("/beranda-bk/layanan")}
          className="bg-teal-50/80 hover:border-teal-400 p-4 rounded-2xl border border-teal-200 shadow-sm text-left transition-all hover:shadow-md group"
        >
          <div className="w-10 h-10 rounded-xl bg-teal-600 text-white flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
            <HeartHandshake size={20} />
          </div>
          <h3 className="font-bold text-teal-900 text-sm">Layanan BK</h3>
          <p className="text-xs text-teal-700 mt-0.5">Catat konseling, agenda & poin</p>
        </button>

        <button
          onClick={() => router.push("/beranda-bk/asesmen")}
          className="bg-emerald-50/80 hover:border-emerald-400 p-4 rounded-2xl border border-emerald-200 shadow-sm text-left transition-all hover:shadow-md group"
        >
          <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
            <FileSpreadsheet size={20} />
          </div>
          <h3 className="font-bold text-emerald-900 text-sm">Asesmen AKPD</h3>
          <p className="text-xs text-emerald-700 mt-0.5">Angket kebutuhan peserta didik</p>
        </button>

        <button
          onClick={() => router.push("/beranda-bk/bakat-minat")}
          className="bg-indigo-50/80 hover:border-indigo-400 p-4 rounded-2xl border border-indigo-200 shadow-sm text-left transition-all hover:shadow-md group"
        >
          <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
            <Compass size={20} />
          </div>
          <h3 className="font-bold text-indigo-900 text-sm">Tes Bakat Minat</h3>
          <p className="text-xs text-indigo-700 mt-0.5">Pemetaan minat & bakat RIASEC</p>
        </button>

        <button
          onClick={() => router.push("/beranda-bk/siswa")}
          className="bg-white hover:border-teal-300 p-4 rounded-2xl border border-slate-200 shadow-sm text-left transition-all hover:shadow-md group"
        >
          <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
            <Users size={20} />
          </div>
          <h3 className="font-bold text-slate-800 text-sm">Data Siswa</h3>
          <p className="text-xs text-slate-500 mt-0.5">Lihat biodata & kontak WA</p>
        </button>

        <button
          onClick={() => router.push("/beranda-bk/maps")}
          className="bg-white hover:border-teal-300 p-4 rounded-2xl border border-slate-200 shadow-sm text-left transition-all hover:shadow-md group"
        >
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
            <Map size={20} />
          </div>
          <h3 className="font-bold text-slate-800 text-sm">Maps Siswa</h3>
          <p className="text-xs text-slate-500 mt-0.5">Peta lokasi tempat tinggal</p>
        </button>

        <button
          onClick={() => router.push("/beranda-bk/leger")}
          className="bg-white hover:border-teal-300 p-4 rounded-2xl border border-slate-200 shadow-sm text-left transition-all hover:shadow-md group"
        >
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
            <ClipboardList size={20} />
          </div>
          <h3 className="font-bold text-slate-800 text-sm">Leger Nilai</h3>
          <p className="text-xs text-slate-500 mt-0.5">Pantau capaian nilai siswa</p>
        </button>

        <button
          onClick={() => router.push("/beranda-bk/broadcast")}
          className="bg-white hover:border-teal-300 p-4 rounded-2xl border border-slate-200 shadow-sm text-left transition-all hover:shadow-md group"
        >
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
            <Megaphone size={20} />
          </div>
          <h3 className="font-bold text-slate-800 text-sm">Broadcast</h3>
          <p className="text-xs text-slate-500 mt-0.5">Kirim pengumuman ke siswa</p>
        </button>
      </div>

      {/* Grafik Distribusi Siswa per Kelas */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <h3 className="text-lg font-bold text-slate-800 mb-6">Distribusi Siswa per Kelas</h3>
        <div className="h-[300px] w-full">
          {stats.siswaPerKelas.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.siswaPerKelas} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: "#64748b", fontSize: 12 }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: "#64748b", fontSize: 12 }} />
                <RechartsTooltip
                  cursor={{ fill: "#f8fafc" }}
                  contentStyle={{ borderRadius: "12px", border: "none", boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)" }}
                />
                <Bar dataKey="total" fill="#0d9488" radius={[4, 4, 0, 0]} maxBarSize={50} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="w-full h-full flex items-center justify-center text-slate-400">Belum ada data kelas</div>
          )}
        </div>
      </div>
    </div>
  );
}
