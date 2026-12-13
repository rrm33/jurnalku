"use client";

import { useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen, Users, LogOut, User, Megaphone, Home, Map,
  ClipboardList, Crop, MessageSquare, ArrowLeftRight, HeartHandshake, FileSpreadsheet, Compass, Menu, X
} from "lucide-react";
import DbIndicator from "@/components/DbIndicator";
import BkMobileNav from "@/components/BkMobileNav";
import PwaInstallButton from "@/components/PwaInstallButton";
import { CollapsibleSidebarGroup, useSidebarGroupState } from "@/components/CollapsibleSidebarGroup";
import { logout, getSessionClient } from "@/actions/auth";
import Swal from "sweetalert2";

export default function BerandaBkLayout({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const isAdmin = currentUser?.role === "admin" || currentUser?.id === 1;
  const { groupState, toggleGroup } = useSidebarGroupState("bk_sidebar_groups", {
    utama: true,
    layanan: true,
    data: true,
    komunikasi: true,
    akun: true,
  });

  useEffect(() => {
    async function loadUserSession() {
      const sess = await getSessionClient();
      if (sess) setCurrentUser(sess);
    }
    loadUserSession();
    window.addEventListener("refreshUserSession", loadUserSession);
    return () => {
      window.removeEventListener("refreshUserSession", loadUserSession);
    };
  }, []);

  const handleLogout = () => {
    Swal.fire({
      title: "Apakah Anda yakin?",
      text: "Anda akan keluar dari sesi ini.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#0d9488",
      cancelButtonColor: "#e11d48",
      confirmButtonText: "Ya, Keluar!",
      cancelButtonText: "Batal",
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

  const isActive = (path) => {
    if (path === "/beranda-bk") {
      return pathname === "/beranda-bk";
    }
    return pathname.startsWith(path);
  };

  const getMenuClass = (path) => {
    return isActive(path)
      ? "w-full flex items-center gap-3 px-4 py-3 bg-teal-50 text-teal-700 rounded-xl font-semibold transition-all border-l-4 border-teal-400 rounded-l-none"
      : "w-full flex items-center gap-3 px-4 py-3 text-slate-500 hover:bg-teal-50/50 hover:text-teal-600 rounded-xl font-medium transition-colors border-l-4 border-transparent rounded-l-none";
  };

  return (
    <div className="flex flex-col md:flex-row relative w-full min-h-screen overflow-x-clip">
      {/* Topbar Mobile dengan Tombol Hamburger */}
      <header className="md:hidden sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-teal-100 px-3.5 py-2.5 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setIsSidebarOpen(true)}
            className="p-2 -ml-1 rounded-xl text-slate-700 hover:bg-teal-50 hover:text-teal-700 transition-colors"
            aria-label="Buka menu layanan BK"
          >
            <Menu size={22} />
          </button>
          <img src="/icon-512x512.png" alt="Logo Jurnalku" className="w-8 h-8 object-contain shrink-0" />
          <div className="min-w-0">
            <h1 className="font-bold text-slate-800 text-sm leading-tight truncate">Layanan BK</h1>
            <p className="text-[10px] font-semibold text-teal-600 uppercase tracking-wider truncate">
              {currentUser?.role === "admin" ? "Administrator" : "Guru BK"}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => handleNavigation("/beranda-bk/profil")}
          className="shrink-0"
          title="Profil Saya"
        >
          {currentUser?.foto ? (
            <img
              src={currentUser.foto}
              alt={currentUser.nama || "User"}
              className="w-8 h-8 rounded-full object-cover border border-teal-200"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-teal-100 text-teal-700 flex items-center justify-center font-bold text-xs">
              {(currentUser?.nama || "B").charAt(0).toUpperCase()}
            </div>
          )}
        </button>
      </header>

      {/* Overlay Mobile Drawer */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-40 md:hidden animate-in fade-in duration-200"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Sidebar Navigasi BK (Slide-over Drawer di HP, Sticky di Desktop) */}
      <aside
        className={`fixed md:sticky top-0 left-0 z-50 w-72 md:w-64 bg-white border-r border-teal-50 shadow-2xl md:shadow-sm flex flex-col h-[100dvh] transition-transform duration-300 ease-out ${
          isSidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        }`}
      >
        <div className="p-6 border-b border-teal-50/60 flex items-center justify-between bg-white relative overflow-hidden">
          <div className="flex items-center gap-3 relative z-10">
            <img src="/icon-512x512.png" alt="Logo Jurnalku" className="w-10 h-10 object-contain drop-shadow-sm" />
            <div>
              <h1 className="font-bold text-slate-700 text-lg leading-tight tracking-wide">Jurnal</h1>
              <p className="text-[11px] font-semibold text-teal-600 uppercase tracking-widest">Layanan BK</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsSidebarOpen(false)}
            className="md:hidden p-2 text-teal-500 hover:bg-teal-50 rounded-lg transition-colors relative z-10"
            aria-label="Tutup menu"
          >
            <X size={20} />
          </button>
        </div>

        <DbIndicator />

        <nav className="flex-1 p-3.5 space-y-2 overflow-y-auto styled-scrollbar">
          <CollapsibleSidebarGroup
            title="Utama"
            isOpen={groupState.utama}
            onToggle={() => toggleGroup("utama")}
            accent="teal"
          >
            <button onClick={() => handleNavigation("/beranda-bk")} className={getMenuClass("/beranda-bk")}>
              <Home size={18} /> Beranda
            </button>
          </CollapsibleSidebarGroup>

          <CollapsibleSidebarGroup
            title="Layanan BK"
            isOpen={groupState.layanan}
            onToggle={() => toggleGroup("layanan")}
            accent="teal"
          >
            <button onClick={() => handleNavigation("/beranda-bk/layanan")} className={getMenuClass("/beranda-bk/layanan")}>
              <HeartHandshake size={18} /> Layanan BK
            </button>

            <button onClick={() => handleNavigation("/beranda-bk/asesmen")} className={getMenuClass("/beranda-bk/asesmen")}>
              <FileSpreadsheet size={18} /> Asesmen BK (AKPD)
            </button>

            <button onClick={() => handleNavigation("/beranda-bk/bakat-minat")} className={getMenuClass("/beranda-bk/bakat-minat")}>
              <Compass size={18} /> Tes Bakat Minat
            </button>
          </CollapsibleSidebarGroup>

          <CollapsibleSidebarGroup
            title="Data Sekolah"
            isOpen={groupState.data}
            onToggle={() => toggleGroup("data")}
            accent="teal"
          >
            <button onClick={() => handleNavigation("/beranda-bk/siswa")} className={getMenuClass("/beranda-bk/siswa")}>
              <Users size={18} /> Data Siswa
            </button>

            <button onClick={() => handleNavigation("/beranda-bk/maps")} className={getMenuClass("/beranda-bk/maps")}>
              <Map size={18} /> Maps Siswa
            </button>

            <button onClick={() => handleNavigation("/beranda-bk/kelas")} className={getMenuClass("/beranda-bk/kelas")}>
              <BookOpen size={18} /> Data Kelas
            </button>

            <button onClick={() => handleNavigation("/beranda-bk/mapel")} className={getMenuClass("/beranda-bk/mapel")}>
              <BookOpen size={18} /> Data Mapel
            </button>

            <button onClick={() => handleNavigation("/beranda-bk/leger")} className={getMenuClass("/beranda-bk/leger")}>
              <ClipboardList size={18} /> Leger Nilai
            </button>
          </CollapsibleSidebarGroup>

          <CollapsibleSidebarGroup
            title="Komunikasi"
            isOpen={groupState.komunikasi}
            onToggle={() => toggleGroup("komunikasi")}
            accent="teal"
          >
            <button onClick={() => handleNavigation("/beranda-bk/chat")} className={getMenuClass("/beranda-bk/chat")}>
              <MessageSquare size={18} /> Pesan
            </button>

            <button onClick={() => handleNavigation("/beranda-bk/broadcast")} className={getMenuClass("/beranda-bk/broadcast")}>
              <Megaphone size={18} /> Broadcast
            </button>
          </CollapsibleSidebarGroup>

          <CollapsibleSidebarGroup
            title="Alat & Akun"
            isOpen={groupState.akun}
            onToggle={() => toggleGroup("akun")}
            accent="teal"
          >
            <button onClick={() => handleNavigation("/beranda-bk/resize")} className={getMenuClass("/beranda-bk/resize")}>
              <Crop size={18} /> Alat Produktivitas
            </button>

            <button onClick={() => handleNavigation("/beranda-bk/profil")} className={getMenuClass("/beranda-bk/profil")}>
              <User size={18} /> Profil Saya
            </button>
          </CollapsibleSidebarGroup>
        </nav>

        <div className="p-4 border-t border-teal-50 bg-white">
          {isAdmin && (
            <button
              onClick={() => handleNavigation("/beranda")}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-xl mb-2.5 transition-colors font-bold text-xs border border-rose-200"
              title="Kembali ke Portal Jurnal Mengajar"
            >
              <ArrowLeftRight size={16} /> Portal Jurnal Mengajar
            </button>
          )}
          <button
            onClick={() => handleNavigation("/beranda-bk/profil")}
            className="w-full flex items-center gap-3 px-3 py-2.5 bg-slate-50 hover:bg-teal-50 rounded-xl mb-3 transition-colors cursor-pointer text-left group border border-slate-100 hover:border-teal-100"
            title="Klik untuk mengedit profil"
          >
            {currentUser?.foto ? (
              <img
                src={currentUser.foto}
                alt={currentUser.nama || "User"}
                className="w-9 h-9 rounded-full object-cover border border-teal-200 shadow-sm shrink-0"
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-teal-100 text-teal-700 flex items-center justify-center font-bold text-sm shrink-0">
                {(currentUser?.nama || "B").charAt(0).toUpperCase()}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-slate-700 truncate group-hover:text-teal-700 transition-colors">
                {currentUser?.nama || "Guru BK"}
              </p>
              <p className="text-[11px] text-slate-500 capitalize truncate">
                {currentUser?.role === "admin" ? "Administrator" : "Guru BK"}
              </p>
            </div>
          </button>
          <button onClick={handleLogout} className="w-full flex items-center gap-3 px-4 py-3 text-rose-600 hover:bg-rose-50 rounded-xl font-medium transition-colors border border-transparent hover:border-rose-100">
            <LogOut size={18} /> Keluar Sistem
          </button>
        </div>
      </aside>

      {/* Konten Utama */}
      <main className="flex-1 min-w-0 p-3 sm:p-4 md:p-6 w-full">
        {children}
      </main>

      <PwaInstallButton />
      <BkMobileNav currentUser={currentUser} onLogout={handleLogout} />
    </div>
  );
}
