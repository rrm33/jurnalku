"use client";

import { useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { BookOpen, Users, LogOut, FileText, User, Menu, X, Megaphone, Home, Map, CheckSquare, ClipboardList, Crop, UserCog, HeartHandshake, Calendar, MessageSquare, FileSpreadsheet, Compass } from "lucide-react";
import DbIndicator from "@/components/DbIndicator";
import TeacherMobileNav from "@/components/TeacherMobileNav";
import PwaInstallButton from "@/components/PwaInstallButton";
import { CollapsibleSidebarGroup, useSidebarGroupState } from "@/components/CollapsibleSidebarGroup";
import { logout, getSessionClient } from "@/actions/auth";
import { getAdminNotifications } from "@/actions/notifications";
import Swal from "sweetalert2";

export default function BerandaLayout({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [notifications, setNotifications] = useState({ ajuan: 0, penilaian: 0 });
  const [currentUser, setCurrentUser] = useState(null);
  const isAdmin = currentUser?.role === "admin" || currentUser?.id === 1;
  const { groupState, toggleGroup } = useSidebarGroupState("guru_sidebar_groups", {
    utama: true,
    pembelajaran: true,
    bimbingan: true,
    master: true,
    komunikasi: true,
    akun: true,
  });

  useEffect(() => {
    async function loadUserSession() {
      const sess = await getSessionClient();
      if (sess) setCurrentUser(sess);
    }
    loadUserSession();
    window.addEventListener('refreshUserSession', loadUserSession);
    return () => {
      window.removeEventListener('refreshUserSession', loadUserSession);
    };
  }, []);

  useEffect(() => {
    async function fetchNotifs() {
      const data = await getAdminNotifications();
      if (data) {
        setNotifications(data);
        
        // Tampilkan modal info jika berada di beranda dan ada notifikasi
        if (pathname === "/beranda" && (data.ajuan > 0 || data.penilaian > 0)) {
          let msg = [];
          if (data.penilaian > 0) msg.push(`<b>${data.penilaian}</b> tugas menunggu dinilai`);
          if (data.ajuan > 0) msg.push(`<b>${data.ajuan}</b> ajuan profil`);
          
          Swal.fire({
            title: 'Informasi Baru!',
            html: `Saat ini terdapat:<br><br>${msg.join('<br>')}`,
            icon: 'info',
            confirmButtonColor: '#10b981',
            confirmButtonText: 'Tutup'
          });
        }
      }
    }
    fetchNotifs();

    const handleUpdate = () => fetchNotifs();
    window.addEventListener('refreshNotifs', handleUpdate);
    const interval = setInterval(fetchNotifs, 30000); // Poll every 30s
    return () => {
      window.removeEventListener('refreshNotifs', handleUpdate);
      clearInterval(interval);
    };
  }, [pathname]);

  const handleLogout = () => {
    Swal.fire({
      title: 'Apakah Anda yakin?',
      text: "Anda akan keluar dari sesi ini.",
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Ya, Keluar!',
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

  const isActive = (path) => {
    if (path === "/beranda") {
      return pathname === "/beranda"; // Khusus beranda (daftar RPP)
    }
    return pathname.startsWith(path);
  };

  const getMenuClass = (path) => {
    return isActive(path) 
      ? "w-full flex items-center gap-3 px-4 py-3 bg-rose-50 text-rose-600 rounded-xl font-semibold transition-all border-l-4 border-rose-300 rounded-l-none"
      : "w-full flex items-center gap-3 px-4 py-3 text-slate-500 hover:bg-rose-50/50 hover:text-rose-400 rounded-xl font-medium transition-colors border-l-4 border-transparent rounded-l-none";
  };

  return (
    <div className="flex flex-col md:flex-row relative w-full min-h-screen overflow-x-clip">
      {/* Topbar Mobile dengan Tombol Hamburger */}
      <header className="md:hidden sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-rose-100 px-3.5 py-2.5 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setIsSidebarOpen(true)}
            className="relative p-2 -ml-1 rounded-xl text-slate-700 hover:bg-rose-50 hover:text-rose-600 transition-colors"
            aria-label="Buka menu navigasi"
          >
            <Menu size={22} />
            {(notifications.penilaian > 0 || (isAdmin && notifications.ajuan > 0)) && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full"></span>
            )}
          </button>
          <img src="/icon-512x512.png" alt="Logo Jurnalku" className="w-8 h-8 object-contain shrink-0" />
          <div className="min-w-0">
            <h1 className="font-bold text-slate-800 text-sm leading-tight truncate">Jurnal Mengajar</h1>
            <p className="text-[10px] font-semibold text-rose-500 uppercase tracking-wider truncate">
              {isAdmin ? "Administrator" : "Guru Pengajar"}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => handleNavigation("/beranda/profil")}
          className="shrink-0"
          title="Profil Saya"
        >
          {currentUser?.foto ? (
            <img
              src={currentUser.foto}
              alt={currentUser.nama || "User"}
              className="w-8 h-8 rounded-full object-cover border border-rose-200"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center font-bold text-xs">
              {(currentUser?.nama || "G").charAt(0).toUpperCase()}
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

      {/* Sidebar Navigasi (Slide-over Drawer di HP, Sticky di Desktop) */}
      <aside
        className={`fixed md:sticky top-0 left-0 z-50 w-72 md:w-64 bg-white border-r border-rose-50 shadow-2xl md:shadow-sm flex flex-col h-[100dvh] transition-transform duration-300 ease-out ${
          isSidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        }`}
      >
        <div className="p-6 border-b border-rose-50/50 flex items-center justify-between bg-white relative overflow-hidden">
          <div className="flex items-center gap-3 relative z-10">
            <img src="/icon-512x512.png" alt="Logo Jurnalku" className="w-10 h-10 object-contain drop-shadow-sm" />
            <div>
              <h1 className="font-bold text-slate-700 text-lg leading-tight tracking-wide">Jurnal</h1>
              <p className="text-[11px] font-semibold text-rose-400 uppercase tracking-widest">Mengajar Pro</p>
            </div>
          </div>
          <button onClick={() => setIsSidebarOpen(false)} className="md:hidden p-2 text-rose-300 hover:bg-rose-50 hover:text-rose-500 rounded-lg transition-colors relative z-10">
            <X size={20} />
          </button>
        </div>

        <DbIndicator />
        
        <nav className="flex-1 p-3.5 space-y-2 overflow-y-auto styled-scrollbar">
          <CollapsibleSidebarGroup
            title="Utama"
            isOpen={groupState.utama}
            onToggle={() => toggleGroup("utama")}
          >
            <button onClick={() => handleNavigation("/beranda")} className={getMenuClass("/beranda")}>
              <Home size={18} /> Beranda
            </button>
          </CollapsibleSidebarGroup>

          <CollapsibleSidebarGroup
            title="Pembelajaran"
            isOpen={groupState.pembelajaran}
            onToggle={() => toggleGroup("pembelajaran")}
            badgeCount={notifications.penilaian}
          >
            <button onClick={() => handleNavigation("/beranda/rpp")} className={getMenuClass("/beranda/rpp")}>
              <FileText size={18} /> Daftar RPP
            </button>

            <button onClick={() => handleNavigation("/beranda/penilaian")} className={`${getMenuClass("/beranda/penilaian")} justify-between`}>
              <div className="flex items-center gap-3">
                <CheckSquare size={18} /> Penilaian
              </div>
              {notifications.penilaian > 0 && (
                <span className="bg-red-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full shadow-sm">
                  {notifications.penilaian}
                </span>
              )}
            </button>

            <button onClick={() => handleNavigation("/beranda/leger")} className={getMenuClass("/beranda/leger")}>
              <ClipboardList size={18} /> Leger Nilai
            </button>
          </CollapsibleSidebarGroup>

          {isAdmin && (
            <CollapsibleSidebarGroup
              title="Bimbingan & Informasi"
              isOpen={groupState.bimbingan}
              onToggle={() => toggleGroup("bimbingan")}
              badgeCount={notifications.ajuan}
            >
              <button onClick={() => handleNavigation("/beranda/layanan-bk")} className={getMenuClass("/beranda/layanan-bk")}>
                <HeartHandshake size={18} /> Layanan BK
              </button>

              <button onClick={() => handleNavigation("/beranda/asesmen-bk")} className={getMenuClass("/beranda/asesmen-bk")}>
                <FileSpreadsheet size={18} /> Asesmen BK (AKPD)
              </button>

              <button onClick={() => handleNavigation("/beranda/bakat-minat-bk")} className={getMenuClass("/beranda/bakat-minat-bk")}>
                <Compass size={18} /> Tes Bakat Minat
              </button>

              <button onClick={() => handleNavigation("/beranda/informasi")} className={getMenuClass("/beranda/informasi")}>
                <Megaphone size={18} /> Informasi
              </button>

              <button onClick={() => handleNavigation("/beranda/master/ajuan-profil")} className={`${getMenuClass("/beranda/master/ajuan-profil")} justify-between`}>
                <div className="flex items-center gap-3">
                  <ClipboardList size={18} /> Ajuan Profil
                </div>
                {notifications.ajuan > 0 && (
                  <span className="bg-red-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full shadow-sm">
                    {notifications.ajuan}
                  </span>
                )}
              </button>
            </CollapsibleSidebarGroup>
          )}

          <CollapsibleSidebarGroup
            title="Data Master"
            isOpen={groupState.master}
            onToggle={() => toggleGroup("master")}
          >
            <button onClick={() => handleNavigation("/beranda/master/siswa")} className={getMenuClass("/beranda/master/siswa")}>
              <Users size={18} /> Data Siswa
            </button>

            <button onClick={() => handleNavigation("/beranda/maps")} className={getMenuClass("/beranda/maps")}>
              <Map size={18} /> Maps Siswa
            </button>

            <button onClick={() => handleNavigation("/beranda/master/kelas")} className={getMenuClass("/beranda/master/kelas")}>
              <BookOpen size={18} /> Data Kelas
            </button>

            <button onClick={() => handleNavigation("/beranda/master/mapel")} className={getMenuClass("/beranda/master/mapel")}>
              <BookOpen size={18} /> Mata Pelajaran
            </button>

            <button onClick={() => handleNavigation("/beranda/master/tahun-pelajaran")} className={getMenuClass("/beranda/master/tahun-pelajaran")}>
              <Calendar size={18} /> Tahun Pelajaran
            </button>

            {isAdmin && (
              <button onClick={() => handleNavigation("/beranda/master/user")} className={getMenuClass("/beranda/master/user")}>
                <UserCog size={18} /> Kelola User
              </button>
            )}
          </CollapsibleSidebarGroup>

          <CollapsibleSidebarGroup
            title="Komunikasi"
            isOpen={groupState.komunikasi}
            onToggle={() => toggleGroup("komunikasi")}
          >
            <button onClick={() => handleNavigation("/beranda/chat")} className={getMenuClass("/beranda/chat")}>
              <MessageSquare size={18} /> Pesan (Chat)
            </button>

            <button onClick={() => handleNavigation("/beranda/broadcast")} className={getMenuClass("/beranda/broadcast")}>
              <Megaphone size={18} /> Pesan Broadcast
            </button>
          </CollapsibleSidebarGroup>

          <CollapsibleSidebarGroup
            title="Alat & Akun"
            isOpen={groupState.akun}
            onToggle={() => toggleGroup("akun")}
          >
            <button onClick={() => handleNavigation("/beranda/resize")} className={getMenuClass("/beranda/resize")}>
              <Crop size={18} /> Alat Produktivitas
            </button>

            <button onClick={() => handleNavigation("/beranda/profil")} className={getMenuClass("/beranda/profil")}>
              <User size={18} /> Profil Saya
            </button>
          </CollapsibleSidebarGroup>
        </nav>

        <div className="p-4 border-t border-rose-50 bg-white">
          {isAdmin && (
            <button
              onClick={() => handleNavigation("/beranda-bk")}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 bg-teal-50 hover:bg-teal-100 text-teal-700 rounded-xl mb-2.5 transition-colors font-bold text-xs border border-teal-200"
              title="Beralih ke Portal Layanan BK"
            >
              <HeartHandshake size={16} /> Portal Layanan BK
            </button>
          )}
          <button 
            onClick={() => handleNavigation("/beranda/profil")} 
            className="w-full flex items-center gap-3 px-3 py-2.5 bg-slate-50 hover:bg-rose-50 rounded-xl mb-3 transition-colors cursor-pointer text-left group border border-slate-100 hover:border-rose-100"
            title="Klik untuk mengedit profil"
          >
            {currentUser?.foto ? (
              <img 
                src={currentUser.foto} 
                alt={currentUser.nama || "User"} 
                className="w-9 h-9 rounded-full object-cover border border-rose-200 shadow-sm shrink-0" 
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center font-bold text-sm shrink-0">
                {(currentUser?.nama || "G").charAt(0).toUpperCase()}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-slate-700 truncate group-hover:text-rose-600 transition-colors">
                {currentUser?.nama || "Akun Guru"}
              </p>
              <p className="text-[11px] text-slate-500 capitalize truncate">
                {currentUser?.role === "admin" ? "Administrator" : "Guru Pengajar"}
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

      {/* Floating PWA Install Button */}
      <PwaInstallButton />

      {/* Bottom Nav for Mobile */}
      <TeacherMobileNav notifications={notifications} currentUser={currentUser} onLogout={handleLogout} />
    </div>
  );
}
