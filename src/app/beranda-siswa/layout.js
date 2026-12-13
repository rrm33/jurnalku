"use client";

import { useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { BookOpen, LogOut, Home, ClipboardList, User, Menu, X, Crop, Bell, FileSpreadsheet } from "lucide-react";
import DbIndicator from "@/components/DbIndicator";
import StudentMobileNav from "@/components/StudentMobileNav";
import PwaInstallButton from "@/components/PwaInstallButton";
import PushSubscriber from "@/components/PushSubscriber";
import { logout } from "@/actions/auth";
import { getNewTugasCount } from "@/actions/tugas-siswa";
import { getAjuanStatusSiswa } from "@/actions/profil-siswa";
import { getActiveAkpdCountSiswa } from "@/actions/akpd";
import { getActiveBakatMinatCountSiswa } from "@/actions/bakat-minat";
import Swal from "sweetalert2";

export default function BerandaSiswaLayout({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [newTugasCount, setNewTugasCount] = useState(0);
  const [akpdCount, setAkpdCount] = useState(0);
  const [ajuanStatus, setAjuanStatus] = useState(null);

  useEffect(() => {
    async function fetchData() {
      const [count, ajuanInfo, akpdPending, bakatPending] = await Promise.all([
        getNewTugasCount(),
        getAjuanStatusSiswa(),
        getActiveAkpdCountSiswa(),
        getActiveBakatMinatCountSiswa(),
      ]);
      setNewTugasCount(count);
      setAjuanStatus(ajuanInfo?.status || null);
      setAkpdCount((akpdPending || 0) + (bakatPending || 0));

      if (pathname === "/beranda-siswa" && count > 0) {
        Swal.fire({
          title: 'Ada Tugas Baru!',
          html: `Kamu memiliki <b>${count}</b> tugas/materi yang belum diselesaikan.<br>Silakan periksa menu Materi.`,
          icon: 'info',
          confirmButtonColor: '#10b981',
          confirmButtonText: 'Baik, Mengerti'
        });
      }
    }
    fetchData();
  }, [pathname]);

  const handleLogout = () => {
    Swal.fire({
      title: 'Keluar?',
      text: "Anda akan keluar dari Dasbor Siswa.",
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#10b981',
      cancelButtonColor: '#f43f5e',
      confirmButtonText: 'Ya, Keluar',
      cancelButtonText: 'Batal'
    }).then(async (result) => {
      if (result.isConfirmed) {
        await logout();
        router.push("/login");
      }
    });
  };

  const handleNavigation = (path) => {
    setIsSidebarOpen(false);
    router.push(path);
  };

  const isActive = (path) => pathname === path;

  const getMenuClass = (path) => {
    return isActive(path) 
      ? "w-full flex items-center gap-3 px-4 py-2.5 bg-green-50 text-green-700 rounded-xl font-medium transition-colors"
      : "w-full flex items-center gap-3 px-4 py-2.5 text-slate-600 hover:bg-slate-50 rounded-xl font-medium transition-colors";
  };

  return (
    <div className="flex flex-col md:flex-row relative w-full min-h-screen overflow-x-clip">
      {/* Topbar Mobile dengan Tombol Hamburger */}
      <header className="md:hidden sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 px-3.5 py-2.5 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setIsSidebarOpen(true)}
            className="relative p-2 -ml-1 rounded-xl text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 transition-colors"
            aria-label="Buka menu siswa"
          >
            <Menu size={22} />
            {(newTugasCount > 0 || akpdCount > 0) && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full"></span>
            )}
          </button>
          <img src="/icon.png" alt="Logo Jurnalku" className="w-8 h-8 object-contain shrink-0" />
          <div className="min-w-0">
            <h1 className="font-bold text-slate-800 text-sm leading-tight truncate">Jurnal Siswa</h1>
            <p className="text-[10px] font-semibold text-emerald-600 uppercase tracking-wider truncate">Siswa Area</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => handleNavigation("/beranda-siswa/profil")}
          className="w-8 h-8 rounded-full bg-green-100 text-green-700 flex items-center justify-center font-bold text-xs shrink-0"
          title="Lihat Profil"
        >
          S
        </button>
      </header>

      {/* Overlay Mobile Drawer */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-40 md:hidden animate-in fade-in duration-200"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Sidebar Navigasi Siswa (Slide-over Drawer di HP, Sticky di Desktop) */}
      <aside
        className={`fixed md:sticky top-0 left-0 z-50 w-72 md:w-64 bg-white border-r border-slate-200 shadow-2xl md:shadow-sm flex flex-col h-[100dvh] transition-transform duration-300 ease-out ${
          isSidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        }`}
      >
        <div className="p-6 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src="/icon.png" alt="Logo Jurnalku" className="w-10 h-10 object-contain drop-shadow-sm" />
            <div>
              <h1 className="font-bold text-slate-800 text-lg leading-tight">Jurnal</h1>
              <p className="text-xs text-slate-500">Siswa Area</p>
            </div>
          </div>
          <button onClick={() => setIsSidebarOpen(false)} className="md:hidden p-2 text-slate-400 hover:bg-slate-100 rounded-lg">
            <X size={20} />
          </button>
        </div>

        <DbIndicator />
        
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 mt-2 px-4">Menu Siswa</div>
          <button onClick={() => handleNavigation("/beranda-siswa")} className={getMenuClass("/beranda-siswa")}>
            <Home size={18} /> Beranda
          </button>
          
          <button onClick={() => handleNavigation("/beranda-siswa/tugas")} className={`${getMenuClass("/beranda-siswa/tugas")} justify-between`}>
            <div className="flex items-center gap-3">
              <ClipboardList size={18} /> Materi
            </div>
            {newTugasCount > 0 && (
              <span className="bg-red-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full shadow-sm">
                {newTugasCount}
              </span>
            )}
          </button>
          
          <button onClick={() => handleNavigation("/beranda-siswa/leger")} className={getMenuClass("/beranda-siswa/leger")}>
            <ClipboardList size={18} /> Leger Nilai
          </button>

          <button onClick={() => handleNavigation("/beranda-siswa/asesmen")} className={`${getMenuClass("/beranda-siswa/asesmen")} justify-between`}>
            <div className="flex items-center gap-3">
              <FileSpreadsheet size={18} /> Asesmen BK
            </div>
            {akpdCount > 0 && (
              <span className="bg-amber-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full shadow-sm">
                {akpdCount}
              </span>
            )}
          </button>

          <button onClick={() => handleNavigation("/beranda-siswa/chat")} className={getMenuClass("/beranda-siswa/chat")}>
            <User size={18} /> Pesan (Chat)
          </button>
          
          <button onClick={() => handleNavigation("/beranda-siswa/broadcast")} className={getMenuClass("/beranda-siswa/broadcast")}>
            <Bell size={18} /> Pengumuman
          </button>
          
          <button onClick={() => handleNavigation("/beranda-siswa/resize")} className={getMenuClass("/beranda-siswa/resize")}>
            <Crop size={18} /> Alat Produktivitas
          </button>
        </nav>

        <div className="p-4 border-t border-slate-100 bg-white">
          <button 
            onClick={() => handleNavigation("/beranda-siswa/profil")}
            className="w-full flex items-center text-left gap-3 px-4 py-3 bg-slate-50 hover:bg-green-50 hover:ring-1 ring-green-100 rounded-xl mb-3 transition-all cursor-pointer group"
          >
            <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center text-green-600 font-bold shrink-0 group-hover:bg-green-600 group-hover:text-white transition-colors">
              S
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-slate-800 truncate group-hover:text-green-700">Akun Siswa</p>
              <p className="text-xs text-slate-500 truncate group-hover:text-green-500">Lihat Profil</p>
            </div>
            {ajuanStatus === 'DITOLAK' && (
              <span className="bg-red-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full shadow-sm shrink-0">
                !
              </span>
            )}
          </button>
          <button onClick={handleLogout} className="w-full flex items-center gap-3 px-4 py-3 text-rose-600 hover:bg-rose-50 rounded-xl font-medium transition-colors">
            <LogOut size={18} /> Keluar
          </button>
        </div>
      </aside>

      {/* Konten Utama */}
      <main className="flex-1 min-w-0 p-3 sm:p-4 md:p-6 w-full">
        {children}
        <PushSubscriber />
      </main>

      {/* Floating PWA Install Button */}
      <PwaInstallButton />

      {/* Bottom Nav for Mobile */}
      <StudentMobileNav newTugasCount={newTugasCount} ajuanStatus={ajuanStatus} akpdCount={akpdCount} onLogout={handleLogout} />
    </div>
  );
}
