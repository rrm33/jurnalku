"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { getBkDashboardStats } from "@/actions/dashboard";
import { getSessionClient } from "@/actions/auth";
import { formatSapaanGuru } from "@/utils/greeting";
import {
  Users,
  HeartHandshake,
  Map,
  ClipboardList,
  Megaphone,
  FileSpreadsheet,
  Compass,
  CalendarClock,
  AlertTriangle,
  Award,
  MessageSquare,
  ChevronRight,
  Calendar,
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

const BIDANG_COLORS = {
  Pribadi: "#0d9488",
  Sosial: "#6366f1",
  Belajar: "#f59e0b",
  Karier: "#ec4899",
};

export default function DashboardBkPage() {
  const router = useRouter();
  const [stats, setStats] = useState(null);
  const [userInfo, setUserInfo] = useState({ nama: "", gender: null, nip: null });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([getSessionClient(), getBkDashboardStats()]).then(([sess, res]) => {
      if (!active) return;
      const staff = res.success && res.data?.currentUser ? res.data.currentUser : sess;
      if (staff?.nama) {
        setUserInfo({ nama: staff.nama, gender: staff.gender || null, nip: staff.nip || null });
      }
      if (res.success) setStats(res.data);
      setLoading(false);
    });
    return () => {
      active = false;
    };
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
    <div className="max-w-7xl mx-auto space-y-6 md:space-y-8 animate-in fade-in duration-500 pb-16">
      {/* Header Banner */}
      <div className="bg-gradient-to-br from-teal-600 via-emerald-600 to-cyan-700 rounded-2xl p-6 md:p-8 text-white shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/20 rounded-full text-xs font-bold mb-3 border border-white/20">
            <HeartHandshake size={14} /> Portal Layanan Bimbingan Konseling
          </div>
          <h1 className="text-2xl md:text-3xl font-black tracking-tight">
            Selamat Datang{userInfo.nama ? `, ${formatSapaanGuru(userInfo.nama, userInfo.gender, userInfo.nip)}` : ""}!
          </h1>
          <p className="text-teal-50 mt-1.5 text-sm md:text-base max-w-2xl">
            Pantau layanan konseling, agenda tindak lanjut, hasil asesmen AKPD &amp; Tes Bakat Minat, serta perkembangan siswa dari satu tempat.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 bg-white/10 backdrop-blur-md px-4 py-3 rounded-2xl border border-white/20 shrink-0">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-teal-100">Siswa Terpantau</div>
            <div className="text-xl font-black">{stats.totalSiswa} Siswa</div>
          </div>
          <div className="w-px h-8 bg-white/20"></div>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-teal-100">Rombel</div>
            <div className="text-xl font-black">{stats.totalKelas} Kelas</div>
          </div>
        </div>
      </div>

      {/* Ringkasan Statistik Khusus BK */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-5">
        <button
          onClick={() => router.push("/beranda-bk/layanan")}
          className="bg-white hover:border-teal-300 p-4 md:p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-3 md:gap-4 text-left transition-all hover:shadow-md"
        >
          <div className="w-11 h-11 md:w-12 md:h-12 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center shrink-0">
            <HeartHandshake size={22} />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] md:text-xs font-bold text-slate-400 uppercase tracking-wider">Layanan BK</p>
            <h3 className="text-2xl md:text-3xl font-black text-slate-800">{stats.totalLayanan}</h3>
            <p className="text-[11px] text-teal-600 font-semibold truncate">{stats.layananBulanIni} layanan bulan ini</p>
          </div>
        </button>

        <button
          onClick={() => router.push("/beranda-bk/layanan")}
          className="bg-amber-50/60 hover:border-amber-400 p-4 md:p-5 rounded-2xl border border-amber-200 shadow-sm flex items-center gap-3 md:gap-4 text-left transition-all hover:shadow-md"
        >
          <div className="w-11 h-11 md:w-12 md:h-12 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
            <CalendarClock size={22} />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] md:text-xs font-bold text-amber-700 uppercase tracking-wider">Agenda Aktif</p>
            <h3 className="text-2xl md:text-3xl font-black text-amber-900">{stats.totalAgendaAktif}</h3>
            <p className="text-[11px] text-amber-700 font-semibold truncate">Perlu tindak lanjut / jadwal</p>
          </div>
        </button>

        <div className="bg-rose-50/50 p-4 md:p-5 rounded-2xl border border-rose-200 shadow-sm flex items-center gap-3 md:gap-4">
          <div className="w-11 h-11 md:w-12 md:h-12 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
            <AlertTriangle size={22} />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] md:text-xs font-bold text-rose-600 uppercase tracking-wider">Pelanggaran</p>
            <h3 className="text-2xl md:text-3xl font-black text-rose-800">{stats.totalPelanggaran}</h3>
            <p className="text-[11px] text-rose-600 font-semibold truncate">Total -{stats.totalPoinPelanggaran} poin</p>
          </div>
        </div>

        <div className="bg-emerald-50/50 p-4 md:p-5 rounded-2xl border border-emerald-200 shadow-sm flex items-center gap-3 md:gap-4">
          <div className="w-11 h-11 md:w-12 md:h-12 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
            <Award size={22} />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] md:text-xs font-bold text-emerald-600 uppercase tracking-wider">Prestasi Siswa</p>
            <h3 className="text-2xl md:text-3xl font-black text-emerald-800">{stats.totalPrestasi}</h3>
            <p className="text-[11px] text-emerald-600 font-semibold truncate">Catatan penghargaan tercatat</p>
          </div>
        </div>
      </div>

      {/* Grafik Statistik Layanan BK + Widget Agenda & Tindak Lanjut */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white p-5 md:p-6 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div>
              <h3 className="text-base md:text-lg font-bold text-slate-800">Sebaran Layanan BK per Kategori</h3>
              <p className="text-xs text-slate-500">Rekap seluruh pencatatan konseling, pelanggaran, prestasi, home visit &amp; pemanggilan.</p>
            </div>
          </div>

          <div className="h-[260px] w-full">
            {stats.totalLayanan > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.layananPerKategori} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: "#475569", fontSize: 11, fontWeight: 700 }} />
                  <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: "#64748b", fontSize: 12 }} />
                  <RechartsTooltip
                    cursor={{ fill: "#f8fafc" }}
                    formatter={(val) => [`${val} catatan`, "Jumlah"]}
                    contentStyle={{ borderRadius: "12px", border: "1px solid #e2e8f0" }}
                  />
                  <Bar dataKey="total" radius={[8, 8, 0, 0]} maxBarSize={50}>
                    {stats.layananPerKategori.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 text-sm">
                <HeartHandshake size={32} className="mb-2 text-slate-300" />
                Belum ada catatan layanan BK tercatat.
              </div>
            )}
          </div>
        </div>

        {/* Agenda Mendatang / Perlu Tindak Lanjut */}
        <div className="bg-white p-5 md:p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
              <CalendarClock size={18} className="text-amber-500" /> Agenda &amp; Tindak Lanjut
            </h3>
            <button
              onClick={() => router.push("/beranda-bk/layanan")}
              className="text-xs font-bold text-teal-600 hover:text-teal-700 inline-flex items-center gap-0.5"
            >
              Lihat Semua <ChevronRight size={14} />
            </button>
          </div>

          {stats.upcomingAgendas.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8 text-slate-400 text-xs">
              <Calendar size={28} className="mb-2 text-slate-300" />
              Semua kasus &amp; jadwal layanan sudah selesai ditangani.
            </div>
          ) : (
            <div className="space-y-2.5 flex-1">
              {stats.upcomingAgendas.map((item) => (
                <button
                  key={item.id}
                  onClick={() => router.push(`/beranda-bk/siswa/${item.siswa_id}/catatan`)}
                  className="w-full p-3 rounded-xl bg-slate-50 hover:bg-teal-50/70 border border-slate-100 hover:border-teal-200 text-left transition-colors"
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-bold text-slate-800 truncate">
                      {item.siswa?.nama || "-"} ({item.siswa?.kelas?.nama || "-"})
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                        item.status === "Dijadwalkan"
                          ? "bg-indigo-100 text-indigo-700"
                          : item.status === "Perlu Tindak Lanjut"
                          ? "bg-amber-100 text-amber-700"
                          : "bg-blue-100 text-blue-700"
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 truncate font-medium">{item.judul}</div>
                  <div className="text-[10px] text-slate-400 mt-1">
                    {new Date(item.tanggal).toLocaleDateString("id-ID", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}{" "}
                    • {item.kategori}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Ringkasan Asesmen AKPD & Tes Bakat Minat */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Ringkasan AKPD Aktif */}
        <div className="bg-white p-5 md:p-6 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                <FileSpreadsheet size={18} className="text-emerald-600" /> Statistik Asesmen AKPD
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {stats.akpdSummary ? stats.akpdSummary.judul : "Belum ada angket AKPD aktif"}
              </p>
            </div>
            <button
              onClick={() => router.push("/beranda-bk/asesmen")}
              className="text-xs font-bold text-emerald-700 hover:underline shrink-0"
            >
              Buka AKPD
            </button>
          </div>

          {stats.akpdSummary ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs bg-emerald-50 border border-emerald-100 px-3.5 py-2.5 rounded-xl">
                <span className="font-bold text-emerald-900">Partisipasi Responden</span>
                <span className="font-black text-emerald-700">
                  {stats.akpdSummary.totalResponden} / {stats.akpdSummary.totalTarget} siswa ({stats.akpdSummary.partisipasiPersen}%)
                </span>
              </div>
              <div className="space-y-2">
                {stats.akpdSummary.bidangStats.map((b) => (
                  <div key={b.bidang}>
                    <div className="flex justify-between text-xs font-bold mb-1">
                      <span className="text-slate-700">Bidang {b.bidang}</span>
                      <span className="text-slate-900">{b.persen}%</span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${b.persen}%`, backgroundColor: BIDANG_COLORS[b.bidang] || "#0d9488" }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="py-8 text-center text-xs text-slate-400">
              Buat angket AKPD aktif untuk melihat profil kebutuhan siswa di sini.
            </div>
          )}
        </div>

        {/* Ringkasan Tes Bakat Minat Aktif */}
        <div className="bg-white p-5 md:p-6 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                <Compass size={18} className="text-indigo-600" /> Statistik Tes Bakat &amp; Minat (RIASEC)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {stats.bakatMinatSummary ? stats.bakatMinatSummary.judul : "Belum ada tes bakat minat aktif"}
              </p>
            </div>
            <button
              onClick={() => router.push("/beranda-bk/bakat-minat")}
              className="text-xs font-bold text-indigo-700 hover:underline shrink-0"
            >
              Buka Tes
            </button>
          </div>

          {stats.bakatMinatSummary ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs bg-indigo-50 border border-indigo-100 px-3.5 py-2.5 rounded-xl">
                <span className="font-bold text-indigo-900">Partisipasi Peserta</span>
                <span className="font-black text-indigo-700">
                  {stats.bakatMinatSummary.totalResponden} / {stats.bakatMinatSummary.totalTarget} siswa ({stats.bakatMinatSummary.partisipasiPersen}%)
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {stats.bakatMinatSummary.dimensiStats.map((d) => (
                  <div key={d.code} className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="flex items-center justify-between mb-1">
                      <span
                        className="w-6 h-6 rounded-md text-white text-[11px] font-black flex items-center justify-center"
                        style={{ backgroundColor: d.color }}
                      >
                        {d.code}
                      </span>
                      <span className="text-xs font-black text-slate-800">{d.jumlahDominan} siswa</span>
                    </div>
                    <div className="text-[11px] font-bold text-slate-700 truncate">{d.nama}</div>
                    <div className="text-[10px] text-slate-500">Rata-rata {d.rataPersen}%</div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="py-8 text-center text-xs text-slate-400">
              Buat Tes Bakat &amp; Minat aktif untuk melihat peta minat siswa RIASEC di sini.
            </div>
          )}
        </div>
      </div>

      {/* Akses Cepat Layanan BK (8 Kartu Simetris) */}
      <div>
        <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-3">Akses Cepat Layanan &amp; Data BK</h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 md:gap-4">
          <button
            onClick={() => router.push("/beranda-bk/layanan")}
            className="bg-teal-50/80 hover:border-teal-400 p-4 rounded-2xl border border-teal-200 shadow-sm text-left transition-all hover:shadow-md group"
          >
            <div className="w-10 h-10 rounded-xl bg-teal-600 text-white flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
              <HeartHandshake size={20} />
            </div>
            <h3 className="font-bold text-teal-900 text-sm">Layanan BK</h3>
            <p className="text-xs text-teal-700 mt-0.5">Catat konseling, agenda &amp; poin</p>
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
            <p className="text-xs text-indigo-700 mt-0.5">Pemetaan minat &amp; bakat RIASEC</p>
          </button>

          <button
            onClick={() => router.push("/beranda-bk/siswa")}
            className="bg-white hover:border-teal-300 p-4 rounded-2xl border border-slate-200 shadow-sm text-left transition-all hover:shadow-md group"
          >
            <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
              <Users size={20} />
            </div>
            <h3 className="font-bold text-slate-800 text-sm">Data Siswa</h3>
            <p className="text-xs text-slate-500 mt-0.5">Lihat biodata &amp; kontak WA</p>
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
            onClick={() => router.push("/beranda-bk/chat")}
            className="bg-white hover:border-teal-300 p-4 rounded-2xl border border-slate-200 shadow-sm text-left transition-all hover:shadow-md group"
          >
            <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
              <MessageSquare size={20} />
            </div>
            <h3 className="font-bold text-slate-800 text-sm">Pesan (Chat)</h3>
            <p className="text-xs text-slate-500 mt-0.5">Komunikasi langsung siswa</p>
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
      </div>
    </div>
  );
}
