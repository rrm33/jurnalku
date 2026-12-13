import { NextResponse } from 'next/server';

function safeParseSession(raw) {
  if (!raw) return null;
  try {
    return JSON.parse(decodeURIComponent(raw));
  } catch {
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }
}

export function middleware(request) {
  const sessionCookie = request.cookies.get('session');
  const path = request.nextUrl.pathname;

  // Izinkan akses ke API dan aset statis
  if (
    path.startsWith('/api') || 
    path.startsWith('/_next') || 
    path.startsWith('/uploads') || 
    path === '/favicon.ico' ||
    path.includes('.')
  ) {
    return NextResponse.next();
  }

  const session = sessionCookie ? safeParseSession(sessionCookie.value) : null;
  const isBerandaGuru = path === '/beranda' || path.startsWith('/beranda/');
  const isBerandaBk = path === '/beranda-bk' || path.startsWith('/beranda-bk/');
  const isBerandaSiswa = path === '/beranda-siswa' || path.startsWith('/beranda-siswa/');

  // Jika belum login, redirect ke /login saat mencoba akses beranda mana pun
  if (!session && (isBerandaGuru || isBerandaBk || isBerandaSiswa)) {
    return NextResponse.redirect(new URL('/login', request.nextUrl));
  }

  if (session) {
    const isAdmin = session.role === 'admin' || session.id === 1;
    const isGuru = session.role === 'guru';
    const isBk = session.role === 'bk';
    const isSiswa = session.role === 'siswa';

    // Role SISWA hanya boleh di /beranda-siswa
    if (isSiswa && (isBerandaGuru || isBerandaBk)) {
      return NextResponse.redirect(new URL('/beranda-siswa', request.nextUrl));
    }

    // Role BK hanya boleh di /beranda-bk
    if (isBk && (isBerandaGuru || isBerandaSiswa)) {
      return NextResponse.redirect(new URL('/beranda-bk', request.nextUrl));
    }

    // Role GURU (bukan admin) hanya boleh di /beranda dan tidak boleh akses halaman khusus admin
    if (isGuru && !isAdmin) {
      if (isBerandaBk || isBerandaSiswa) {
        return NextResponse.redirect(new URL('/beranda', request.nextUrl));
      }
      if (path.startsWith('/beranda/master/ajuan-profil') || path.startsWith('/beranda/informasi') || path.startsWith('/beranda/master/user') || path.startsWith('/beranda/layanan-bk') || path.startsWith('/beranda/asesmen-bk') || path.startsWith('/beranda/bakat-minat-bk') || /^\/beranda\/master\/siswa\/[^/]+\/catatan/.test(path)) {
        return NextResponse.redirect(new URL('/beranda', request.nextUrl));
      }
    }

    // Role ADMIN bisa akses /beranda dan /beranda-bk, tapi tidak ke /beranda-siswa
    if (isAdmin && isBerandaSiswa) {
      return NextResponse.redirect(new URL('/beranda', request.nextUrl));
    }

    // Jika sudah login, cegah masuk halaman login atau root ('/'), langsung lempar ke beranda masing-masing
    if (path === '/' || path === '/login') {
      if (isBk) {
        return NextResponse.redirect(new URL('/beranda-bk', request.nextUrl));
      }
      if (isGuru || isAdmin) {
        return NextResponse.redirect(new URL('/beranda', request.nextUrl));
      }
      if (isSiswa) {
        return NextResponse.redirect(new URL('/beranda-siswa', request.nextUrl));
      }
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'],
};
