"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath, unstable_noStore as noStore } from "next/cache";
import { getSessionFromCookies, isBkOrAdminSession } from "@/lib/session";
import { DEFAULT_SEKOLAH_KOP, getSekolahKopConfig } from "@/lib/bk-kop";
import { saveImageToUploads, deleteUploadIfOwned } from "@/lib/upload-helper";
import { parseTargetKelasIds } from "@/utils/bk-categories";

function isAdminSession(session) {
  return Boolean(session && (session.role === "admin" || session.id === 1));
}

export async function getPublicBranding() {
  noStore();
  try {
    const cfg = await getSekolahKopConfig(prisma);
    return {
      success: true,
      data: {
        logo_web: cfg.logo_web || null,
        nama_sekolah: cfg.nama_sekolah || DEFAULT_SEKOLAH_KOP.nama_sekolah,
      },
    };
  } catch {
    return {
      success: true,
      data: {
        logo_web: null,
        nama_sekolah: DEFAULT_SEKOLAH_KOP.nama_sekolah,
      },
    };
  }
}

export async function getAdminPengaturan() {
  noStore();
  try {
    const session = await getSessionFromCookies();
    if (!isAdminSession(session)) {
      return { success: false, message: "Akses ditolak: Hanya Administrator yang dapat mengakses Pengaturan." };
    }

    const cfg = await getSekolahKopConfig(prisma);
    return {
      success: true,
      data: JSON.parse(JSON.stringify(cfg)),
    };
  } catch (error) {
    console.error("Error getAdminPengaturan:", error);
    return { success: false, message: "Gagal memuat pengaturan aplikasi & sekolah." };
  }
}

export async function saveAdminPengaturan(formData) {
  try {
    const session = await getSessionFromCookies();
    if (!isAdminSession(session)) {
      return { success: false, message: "Akses ditolak: Hanya Administrator yang dapat mengubah pengaturan." };
    }

    const instansi = (formData.get("instansi") || "").toString().trim() || DEFAULT_SEKOLAH_KOP.instansi;
    const dinas = (formData.get("dinas") || "").toString().trim() || DEFAULT_SEKOLAH_KOP.dinas;
    const nama_sekolah = (formData.get("nama_sekolah") || "").toString().trim() || DEFAULT_SEKOLAH_KOP.nama_sekolah;
    const alamat = (formData.get("alamat") || "").toString().trim() || DEFAULT_SEKOLAH_KOP.alamat;
    const kontak = (formData.get("kontak") || "").toString().trim() || null;
    const kota = (formData.get("kota") || "").toString().trim() || DEFAULT_SEKOLAH_KOP.kota;
    const nama_kepsek = (formData.get("nama_kepsek") || "").toString().trim() || DEFAULT_SEKOLAH_KOP.nama_kepsek;
    const nip_kepsek = (formData.get("nip_kepsek") || "").toString().trim() || DEFAULT_SEKOLAH_KOP.nip_kepsek;

    const removeLogoKop = formData.get("remove_logo_kop") === "true";
    const removeLogoWeb = formData.get("remove_logo_web") === "true";

    const existing = await prisma.pengaturanSekolah.findUnique({ where: { id: 1 } });
    let logo_kop = existing?.logo_kop || null;
    let logo_web = existing?.logo_web || null;

    const logoKopFile = formData.get("logo_kop");
    if (logoKopFile && typeof logoKopFile.arrayBuffer === "function" && logoKopFile.size > 0) {
      const saved = await saveImageToUploads(logoKopFile, "sekolah");
      if (saved) {
        if (logo_kop && logo_kop !== saved) {
          await deleteUploadIfOwned(logo_kop, "/uploads/sekolah/");
        }
        logo_kop = saved;
      }
    } else if (removeLogoKop && logo_kop) {
      await deleteUploadIfOwned(logo_kop, "/uploads/sekolah/");
      logo_kop = null;
    }

    const logoWebFile = formData.get("logo_web");
    if (logoWebFile && typeof logoWebFile.arrayBuffer === "function" && logoWebFile.size > 0) {
      const saved = await saveImageToUploads(logoWebFile, "sekolah");
      if (saved) {
        if (logo_web && logo_web !== saved) {
          await deleteUploadIfOwned(logo_web, "/uploads/sekolah/");
        }
        logo_web = saved;
      }
    } else if (removeLogoWeb && logo_web) {
      await deleteUploadIfOwned(logo_web, "/uploads/sekolah/");
      logo_web = null;
    }

    const saved = await prisma.pengaturanSekolah.upsert({
      where: { id: 1 },
      create: {
        id: 1,
        instansi,
        dinas,
        nama_sekolah,
        alamat,
        kontak,
        kota,
        logo_kop,
        logo_web,
        nama_kepsek,
        nip_kepsek,
      },
      update: {
        instansi,
        dinas,
        nama_sekolah,
        alamat,
        kontak,
        kota,
        logo_kop,
        logo_web,
        nama_kepsek,
        nip_kepsek,
      },
    });

    revalidatePath("/");
    revalidatePath("/login");
    revalidatePath("/beranda");
    revalidatePath("/beranda/pengaturan");
    revalidatePath("/beranda-bk");
    revalidatePath("/beranda-bk/layanan");
    revalidatePath("/beranda/layanan-bk");
    revalidatePath("/beranda-siswa");

    return {
      success: true,
      message: "Pengaturan Logo Web, Logo Sekolah, & Kop Surat berhasil disimpan.",
      data: JSON.parse(JSON.stringify(saved)),
    };
  } catch (error) {
    console.error("Error saveAdminPengaturan:", error);
    return { success: false, message: "Gagal menyimpan pengaturan." };
  }
}

export async function getBkKelasBimbingan() {
  noStore();
  try {
    const session = await getSessionFromCookies();
    if (!isBkOrAdminSession(session)) {
      return { success: false, message: "Akses ditolak: Hanya Guru BK dan Administrator." };
    }

    const guruId = parseInt(session.id, 10);
    const [guru, kelasList] = await Promise.all([
      prisma.guru.findUnique({
        where: { id: guruId },
        select: { id: true, nama: true, role: true, kelas_bimbingan: true },
      }),
      prisma.kelas.findMany({
        select: { id: true, nama: true },
        orderBy: [{ nama: "asc" }],
      }),
    ]);

    return {
      success: true,
      data: {
        isAdmin: isAdminSession(session),
        namaGuru: guru?.nama || session.nama || "Guru BK",
        selectedKelasIds: parseTargetKelasIds(guru?.kelas_bimbingan),
        kelasList: JSON.parse(JSON.stringify(kelasList)),
      },
    };
  } catch (error) {
    console.error("Error getBkKelasBimbingan:", error);
    return { success: false, message: "Gagal memuat pengaturan kelas bimbingan." };
  }
}

export async function saveBkKelasBimbingan(kelasIds) {
  try {
    const session = await getSessionFromCookies();
    if (!isBkOrAdminSession(session)) {
      return { success: false, message: "Akses ditolak." };
    }

    const guruId = parseInt(session.id, 10);
    const cleanIds = Array.isArray(kelasIds)
      ? [...new Set(kelasIds.map((x) => parseInt(x, 10)).filter((x) => !Number.isNaN(x)))]
      : [];

    await prisma.guru.update({
      where: { id: guruId },
      data: {
        kelas_bimbingan: cleanIds.length > 0 ? cleanIds.join(",") : null,
      },
    });

    revalidatePath("/beranda-bk");
    revalidatePath("/beranda-bk/pengaturan");
    revalidatePath("/beranda-bk/layanan");
    revalidatePath("/beranda-bk/asesmen");
    revalidatePath("/beranda-bk/bakat-minat");

    return {
      success: true,
      message:
        cleanIds.length > 0
          ? `Kelas bimbingan berhasil disimpan (${cleanIds.length} kelas dipilih).`
          : "Kelas bimbingan dikosongkan. Semua kelas akan ditampilkan.",
    };
  } catch (error) {
    console.error("Error saveBkKelasBimbingan:", error);
    return { success: false, message: "Gagal menyimpan pengaturan kelas bimbingan." };
  }
}
