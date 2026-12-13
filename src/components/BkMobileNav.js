"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Home, Users, ClipboardList, Menu, X, Map, BookOpen, LogOut,
  Megaphone, User, Crop, MessageSquare, ArrowLeftRight, HeartHandshake, FileSpreadsheet, Compass
} from "lucide-react";

export default function BkMobileNav({ currentUser, onLogout }) {
  const router = useRouter();
  const pathname = usePathname();
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const isAdmin = currentUser?.role === "admin" || currentUser?.id === 1;

  const handleNav = (path) => {
    setIsMoreOpen(false);
    router.push(path);
  };

  const isActive = (path) => {
    if (path === "/beranda-bk") return pathname === "/beranda-bk";
    return pathname.startsWith(path);
  };

  const getIconClass = (path) =>
    isActive(path)
      ? "text-teal-600 scale-110 transition-all duration-300 drop-shadow-md"
      : "text-slate-400 group-hover:text-teal-500 transition-all duration-300";

  const getLabelClass = (path) =>
    isActive(path)
      ? "text-teal-600 font-bold opacity-100"
      : "text-slate-500 font-medium opacity-80 group-hover:opacity-100";

  return (
    <>
      <div className="h-20 md:hidden w-full" />

      {/* Main Bottom Nav */}
      <div className="md:hidden fixed bottom-0 left-0 w-full bg-white/90 backdrop-blur-xl border-t border-slate-200/50 shadow-[0_-4px_20px_-10px_rgba(0,0,0,0.1)] z-50 px-2 pb-safe pt-2">
        <div className="flex justify-between items-center max-w-md mx-auto">
          <button onClick={() => handleNav("/beranda-bk")} className="group flex flex-col items-center justify-center w-1/5 py-1 relative">
            <Home size={22} className={getIconClass("/beranda-bk")} strokeWidth={isActive("/beranda-bk") ? 2.5 : 2} />
            <span className={`text-[10px] mt-1 ${getLabelClass("/beranda-bk")}`}>Home</span>
            {isActive("/beranda-bk") && <span className="absolute -top-2 w-8 h-1 bg-teal-500 rounded-b-full"></span>}
          </button>

          <button onClick={() => handleNav("/beranda-bk/siswa")} className="group flex flex-col items-center justify-center w-1/5 py-1 relative">
            <Users size={22} className={getIconClass("/beranda-bk/siswa")} strokeWidth={isActive("/beranda-bk/siswa") ? 2.5 : 2} />
            <span className={`text-[10px] mt-1 ${getLabelClass("/beranda-bk/siswa")}`}>Siswa</span>
            {isActive("/beranda-bk/siswa") && <span className="absolute -top-2 w-8 h-1 bg-teal-500 rounded-b-full"></span>}
          </button>

          <button onClick={() => handleNav("/beranda-bk/leger")} className="group flex flex-col items-center justify-center w-1/5 py-1 relative">
            <ClipboardList size={22} className={getIconClass("/beranda-bk/leger")} strokeWidth={isActive("/beranda-bk/leger") ? 2.5 : 2} />
            <span className={`text-[10px] mt-1 ${getLabelClass("/beranda-bk/leger")}`}>Leger</span>
            {isActive("/beranda-bk/leger") && <span className="absolute -top-2 w-8 h-1 bg-teal-500 rounded-b-full"></span>}
          </button>

          <button onClick={() => handleNav("/beranda-bk/chat")} className="group flex flex-col items-center justify-center w-1/5 py-1 relative">
            <MessageSquare size={22} className={getIconClass("/beranda-bk/chat")} strokeWidth={isActive("/beranda-bk/chat") ? 2.5 : 2} />
            <span className={`text-[10px] mt-1 ${getLabelClass("/beranda-bk/chat")}`}>Pesan</span>
            {isActive("/beranda-bk/chat") && <span className="absolute -top-2 w-8 h-1 bg-teal-500 rounded-b-full"></span>}
          </button>

          <button onClick={() => setIsMoreOpen(true)} className="group flex flex-col items-center justify-center w-1/5 py-1 relative">
            <Menu size={22} className="text-slate-400 group-hover:text-teal-500 transition-colors" />
            <span className="text-[10px] mt-1 text-slate-500 font-medium">Lainnya</span>
          </button>
        </div>
      </div>

      {/* More Bottom Sheet */}
      {isMoreOpen && (
        <div className="md:hidden fixed inset-0 z-[60]">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity animate-in fade-in" onClick={() => setIsMoreOpen(false)}></div>

          <div className="absolute bottom-0 left-0 w-full bg-white rounded-t-3xl shadow-2xl animate-in slide-in-from-bottom-full duration-300 ease-out flex flex-col max-h-[85vh]">
            <div className="w-full flex justify-center pt-3 pb-1" onClick={() => setIsMoreOpen(false)}>
              <div className="w-12 h-1.5 bg-slate-200 rounded-full"></div>
            </div>

            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center">
              <h2 className="font-bold text-slate-800 text-lg">Menu Layanan BK</h2>
              <button onClick={() => setIsMoreOpen(false)} className="p-1.5 bg-slate-100 text-slate-500 rounded-full hover:bg-slate-200 transition-colors">
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-2 pb-safe">
              <button onClick={() => handleNav("/beranda-bk/layanan")} className="w-full flex items-center gap-4 px-4 py-3 bg-teal-50 hover:bg-teal-100 rounded-2xl transition-colors text-left">
                <div className="w-10 h-10 bg-white rounded-xl shadow-sm flex items-center justify-center text-teal-600">
                  <HeartHandshake size={18} />
                </div>
                <div className="flex-1">
                  <h3 className="font-bold text-teal-900 text-sm">Layanan BK</h3>
                  <p className="text-xs text-teal-700">Catat layanan, agenda & poin siswa</p>
                </div>
              </button>

              <button onClick={() => handleNav("/beranda-bk/asesmen")} className="w-full flex items-center gap-4 px-4 py-3 bg-emerald-50 hover:bg-emerald-100 rounded-2xl transition-colors text-left">
                <div className="w-10 h-10 bg-white rounded-xl shadow-sm flex items-center justify-center text-emerald-600">
                  <FileSpreadsheet size={18} />
                </div>
                <div className="flex-1">
                  <h3 className="font-bold text-emerald-900 text-sm">Asesmen BK (AKPD)</h3>
                  <p className="text-xs text-emerald-700">Angket kebutuhan & profil siswa</p>
                </div>
              </button>

              <button onClick={() => handleNav("/beranda-bk/bakat-minat")} className="w-full flex items-center gap-4 px-4 py-3 bg-indigo-50 hover:bg-indigo-100 rounded-2xl transition-colors text-left">
                <div className="w-10 h-10 bg-white rounded-xl shadow-sm flex items-center justify-center text-indigo-600">
                  <Compass size={18} />
                </div>
                <div className="flex-1">
                  <h3 className="font-bold text-indigo-900 text-sm">Tes Bakat Minat</h3>
                  <p className="text-xs text-indigo-700">Pemetaan minat & bakat RIASEC</p>
                </div>
              </button>

              <button onClick={() => handleNav("/beranda-bk/maps")} className="w-full flex items-center gap-4 px-4 py-3 bg-slate-50 hover:bg-teal-50 rounded-2xl transition-colors text-left">
                <div className="w-10 h-10 bg-white rounded-xl shadow-sm flex items-center justify-center text-teal-600">
                  <Map size={18} />
                </div>
                <div className="flex-1">
                  <h3 className="font-bold text-slate-700 text-sm">Maps Siswa</h3>
                  <p className="text-xs text-slate-500">Peta lokasi tempat tinggal siswa</p>
                </div>
              </button>

              <button onClick={() => handleNav("/beranda-bk/kelas")} className="w-full flex items-center gap-4 px-4 py-3 bg-slate-50 hover:bg-teal-50 rounded-2xl transition-colors text-left">
                <div className="w-10 h-10 bg-white rounded-xl shadow-sm flex items-center justify-center text-teal-600">
                  <BookOpen size={18} />
                </div>
                <div className="flex-1">
                  <h3 className="font-bold text-slate-700 text-sm">Data Kelas</h3>
                  <p className="text-xs text-slate-500">Daftar rombongan belajar</p>
                </div>
              </button>

              <button onClick={() => handleNav("/beranda-bk/mapel")} className="w-full flex items-center gap-4 px-4 py-3 bg-slate-50 hover:bg-teal-50 rounded-2xl transition-colors text-left">
                <div className="w-10 h-10 bg-white rounded-xl shadow-sm flex items-center justify-center text-teal-600">
                  <BookOpen size={18} />
                </div>
                <div className="flex-1">
                  <h3 className="font-bold text-slate-700 text-sm">Data Mapel</h3>
                  <p className="text-xs text-slate-500">Daftar mata pelajaran</p>
                </div>
              </button>

              <button onClick={() => handleNav("/beranda-bk/broadcast")} className="w-full flex items-center gap-4 px-4 py-3 bg-slate-50 hover:bg-teal-50 rounded-2xl transition-colors text-left">
                <div className="w-10 h-10 bg-white rounded-xl shadow-sm flex items-center justify-center text-indigo-600">
                  <Megaphone size={18} />
                </div>
                <div className="flex-1">
                  <h3 className="font-bold text-slate-700 text-sm">Broadcast</h3>
                  <p className="text-xs text-slate-500">Pengumuman ke semua siswa</p>
                </div>
              </button>

              <button onClick={() => handleNav("/beranda-bk/resize")} className="w-full flex items-center gap-4 px-4 py-3 bg-slate-50 hover:bg-teal-50 rounded-2xl transition-colors text-left">
                <div className="w-10 h-10 bg-white rounded-xl shadow-sm flex items-center justify-center text-teal-600">
                  <Crop size={18} />
                </div>
                <div className="flex-1">
                  <h3 className="font-bold text-slate-700 text-sm">Alat Produktivitas</h3>
                  <p className="text-xs text-slate-500">Kompres & resize gambar/PDF</p>
                </div>
              </button>

              <button onClick={() => handleNav("/beranda-bk/profil")} className="w-full flex items-center gap-4 px-4 py-3 bg-slate-50 hover:bg-teal-50 rounded-2xl transition-colors text-left">
                <div className="w-10 h-10 bg-white rounded-xl shadow-sm flex items-center justify-center text-teal-600">
                  <User size={18} />
                </div>
                <div className="flex-1">
                  <h3 className="font-bold text-slate-700 text-sm">Profil Saya</h3>
                  <p className="text-xs text-slate-500">Edit data diri & ganti password</p>
                </div>
              </button>

              {isAdmin && (
                <button onClick={() => handleNav("/beranda")} className="w-full flex items-center gap-4 px-4 py-3 bg-rose-50 hover:bg-rose-100 rounded-2xl transition-colors text-left">
                  <div className="w-10 h-10 bg-white rounded-xl shadow-sm flex items-center justify-center text-rose-600">
                    <ArrowLeftRight size={18} />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-bold text-rose-700 text-sm">Pindah ke Jurnal Mengajar</h3>
                    <p className="text-xs text-rose-500">Kembali ke dashboard utama Admin</p>
                  </div>
                </button>
              )}

              <div className="h-2 border-b border-slate-100 mb-2"></div>

              <button onClick={onLogout} className="w-full flex items-center gap-4 px-4 py-3 bg-red-50 hover:bg-red-100 text-red-600 rounded-2xl transition-colors text-left mb-6">
                <div className="w-10 h-10 bg-white/50 rounded-xl flex items-center justify-center text-red-500">
                  <LogOut size={18} />
                </div>
                <div className="flex-1">
                  <h3 className="font-bold text-sm">Keluar Sistem</h3>
                  <p className="text-xs opacity-80">Akhiri sesi Anda</p>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
