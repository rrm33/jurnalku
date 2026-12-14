"use server";

import fs from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";
import { prisma } from "@/lib/prisma";
import { revalidatePath, unstable_noStore as noStore } from "next/cache";
import { getSessionFromCookies, isBkOrAdminSession } from "@/lib/session";
import {
  DEFAULT_SEKOLAH_KOP,
  getSekolahKopConfig,
  parseFotoKegiatanList,
  inferSemesterFromDate,
  inferTahunAjaranFromDate,
} from "@/lib/bk-kop";

const ALLOWED_IMAGE_EXT = new Set([".jpg", ".jpeg", ".png", ".webp"]);

async function saveImageToUploads(file, subFolder) {
  if (!file || typeof file.arrayBuffer !== "function" || file.size === 0) {
    return null;
  }

  const rawExt = path.extname(file.name || "").toLowerCase();
  const ext = ALLOWED_IMAGE_EXT.has(rawExt) ? rawExt : ".jpg";
  const filename = `${Date.now()}-${randomUUID().slice(0, 8)}${ext}`;
  const uploadDir = path.join(process.cwd(), "public", "uploads", subFolder);
  await fs.mkdir(uploadDir, { recursive: true });

  const buffer = Buffer.from(await file.arrayBuffer());
  await fs.writeFile(path.join(uploadDir, filename), buffer);

  return `/uploads/${subFolder}/${filename}`;
}

async function deleteUploadIfOwned(urlPath, expectedPrefix, checkCatatanReference = false) {
  if (!urlPath || typeof urlPath !== "string" || !urlPath.startsWith(expectedPrefix)) {
    return;
  }
  const safeName = path.basename(urlPath);
  if (checkCatatanReference) {
    const refCount = await prisma.catatanBk.count({
      where: { foto_kegiatan: { contains: safeName } },
    });
    if (refCount > 0) return;
  }
  const fullPath = path.join(process.cwd(), "public", expectedPrefix.replace(/^\/+/, ""), safeName);
  try {
    await fs.unlink(fullPath);
  } catch {
    // Abaikan jika file sudah tidak ada
  }
}

function buildCatatanFields(data, guruId) {
  const kategori = (data.kategori || "").trim();
  const judul = (data.judul || "").trim();
  const deskripsi = (data.deskripsi || "").trim();
  const tindakan = data.tindakan ? String(data.tindakan).trim() : null;
  const status = (data.status || "Selesai").trim();
  const poin = Math.max(0, parseInt(data.poin, 10) || 0);
  const tanggal = data.tanggal ? new Date(`${data.tanggal}T00:00:00+07:00`) : new Date();
  const validTanggal = Number.isNaN(tanggal.getTime()) ? new Date() : tanggal;

  const fotoList = parseFotoKegiatanList(data.foto_kegiatan).filter((u) =>
    u.startsWith("/uploads/layanan-bk/")
  );

  return {
    kategori,
    judul,
    deskripsi,
    valid: Boolean(kategori && judul && deskripsi),
    fields: {
      guru_id: guruId,
      kategori,
      judul,
      deskripsi,
      poin,
      tindakan: tindakan || null,
      status,
      tanggal: validTanggal,
      pertemuan_ke: Math.max(1, parseInt(data.pertemuan_ke, 10) || 1),
      waktu: (data.waktu || "").trim() || "40 menit",
      bidang_layanan: (data.bidang_layanan || "").trim().toUpperCase() || "PRIBADI",
      pendekatan: data.pendekatan ? String(data.pendekatan).trim() || null : null,
      diagnosis: data.diagnosis ? String(data.diagnosis).trim() || null : null,
      follow_up: data.follow_up ? String(data.follow_up).trim() || null : null,
      semester: (data.semester || "").trim().toUpperCase() || inferSemesterFromDate(validTanggal),
      tahun_ajaran: (data.tahun_ajaran || "").trim() || inferTahunAjaranFromDate(validTanggal),
      foto_kegiatan: fotoList.length > 0 ? JSON.stringify(fotoList) : null,
    },
  };
}

export async function uploadLayananBkFotos(formData) {
  try {
    const session = await getSessionFromCookies();
    if (!isBkOrAdminSession(session)) {
      return { success: false, message: "Akses ditolak." };
    }

    const files = formData.getAll("foto").filter((f) => f && typeof f.arrayBuffer === "function" && f.size > 0);
    if (files.length === 0) {
      return { success: false, message: "Tidak ada file foto yang diunggah." };
    }

    const urls = [];
    for (const file of files) {
      const savedUrl = await saveImageToUploads(file, "layanan-bk");
      if (savedUrl) urls.push(savedUrl);
    }

    return { success: true, urls };
  } catch (error) {
    console.error("Error uploadLayananBkFotos:", error);
    return { success: false, message: "Gagal menyimpan foto kegiatan ke server." };
  }
}

export async function savePengaturanKopBk(formData) {
  try {
    const session = await getSessionFromCookies();
    if (!isBkOrAdminSession(session)) {
      return { success: false, message: "Akses ditolak." };
    }

    const instansi = (formData.get("instansi") || "").toString().trim() || DEFAULT_SEKOLAH_KOP.instansi;
    const dinas = (formData.get("dinas") || "").toString().trim() || DEFAULT_SEKOLAH_KOP.dinas;
    const nama_sekolah = (formData.get("nama_sekolah") || "").toString().trim() || DEFAULT_SEKOLAH_KOP.nama_sekolah;
    const alamat = (formData.get("alamat") || "").toString().trim() || DEFAULT_SEKOLAH_KOP.alamat;
    const kontak = (formData.get("kontak") || "").toString().trim() || null;
    const kota = (formData.get("kota") || "").toString().trim() || DEFAULT_SEKOLAH_KOP.kota;
    const nama_kepsek = (formData.get("nama_kepsek") || "").toString().trim() || DEFAULT_SEKOLAH_KOP.nama_kepsek;
    const nip_kepsek = (formData.get("nip_kepsek") || "").toString().trim() || DEFAULT_SEKOLAH_KOP.nip_kepsek;
    const removeLogo = formData.get("remove_logo") === "true";

    const existing = await prisma.pengaturanSekolah.findUnique({ where: { id: 1 } });
    let logo_kop = existing?.logo_kop || null;

    const logoFile = formData.get("logo_kop");
    if (logoFile && typeof logoFile.arrayBuffer === "function" && logoFile.size > 0) {
      const newLogo = await saveImageToUploads(logoFile, "sekolah");
      if (newLogo) {
        if (logo_kop && logo_kop !== newLogo) {
          await deleteUploadIfOwned(logo_kop, "/uploads/sekolah/");
        }
        logo_kop = newLogo;
      }
    } else if (removeLogo && logo_kop) {
      await deleteUploadIfOwned(logo_kop, "/uploads/sekolah/");
      logo_kop = null;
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
        nama_kepsek,
        nip_kepsek,
      },
    });

    revalidatePath("/beranda-bk/layanan");
    revalidatePath("/beranda/layanan-bk");

    return {
      success: true,
      message: "Pengaturan Kop Surat & Kepala Sekolah berhasil disimpan.",
      data: JSON.parse(JSON.stringify(saved)),
    };
  } catch (error) {
    console.error("Error savePengaturanKopBk:", error);
    return { success: false, message: "Gagal menyimpan pengaturan Kop Surat." };
  }
}

export async function getCatatanBkBySiswa(siswaId) {
  noStore();
  try {
    const session = await getSessionFromCookies();
    if (!isBkOrAdminSession(session)) {
      return { success: false, message: "Akses ditolak: Hanya Guru BK dan Administrator yang dapat mengakses catatan BK." };
    }

    const parsedSiswaId = parseInt(siswaId, 10);
    if (Number.isNaN(parsedSiswaId)) {
      return { success: false, message: "ID siswa tidak valid." };
    }

    const siswa = await prisma.siswa.findUnique({
      where: { id: parsedSiswaId },
      include: { kelas: true },
    });

    if (!siswa) {
      return { success: false, message: "Data siswa tidak ditemukan." };
    }

    const catatanList = await prisma.catatanBk.findMany({
      where: {
        OR: [
          { siswa_id: parsedSiswaId },
          { kelas_id: siswa.kelas_id },
        ],
      },
      include: {
        guru: { select: { id: true, nama: true, nip: true, role: true } },
        kelas: { select: { id: true, nama: true } },
      },
      orderBy: [{ tanggal: "desc" }, { created_at: "desc" }],
    });

    return {
      success: true,
      data: {
        siswa: JSON.parse(JSON.stringify(siswa)),
        catatanList: JSON.parse(JSON.stringify(catatanList)),
      },
    };
  } catch (error) {
    console.error("Error getCatatanBkBySiswa:", error);
    return { success: false, message: "Terjadi kesalahan saat mengambil catatan BK." };
  }
}

export async function saveCatatanBk(data) {
  try {
    const session = await getSessionFromCookies();
    if (!isBkOrAdminSession(session)) {
      return { success: false, message: "Akses ditolak: Hanya Guru BK dan Administrator yang dapat menyimpan catatan BK." };
    }

    const parsedSiswaId = parseInt(data.siswa_id, 10);
    if (Number.isNaN(parsedSiswaId)) {
      return { success: false, message: "Siswa tidak valid." };
    }

    const built = buildCatatanFields(data, parseInt(session.id, 10));
    if (!built.valid) {
      return { success: false, message: "Kategori, judul, dan deskripsi catatan wajib diisi." };
    }

    const payload = {
      ...built.fields,
      siswa_id: parsedSiswaId,
      kelas_id: null,
    };

    if (data.id) {
      await prisma.catatanBk.update({
        where: { id: parseInt(data.id, 10) },
        data: payload,
      });
    } else {
      await prisma.catatanBk.create({
        data: payload,
      });
    }

    revalidatePath(`/beranda/master/siswa/${parsedSiswaId}/catatan`);
    revalidatePath(`/beranda-bk/siswa/${parsedSiswaId}/catatan`);
    revalidatePath("/beranda-bk/layanan");
    revalidatePath("/beranda/layanan-bk");

    return { success: true, message: data.id ? "Catatan BK berhasil diperbarui." : "Catatan BK berhasil ditambahkan." };
  } catch (error) {
    console.error("Error saveCatatanBk:", error);
    return { success: false, message: "Gagal menyimpan catatan BK." };
  }
}

export async function deleteCatatanBk(id, siswaId) {
  try {
    const session = await getSessionFromCookies();
    if (!isBkOrAdminSession(session)) {
      return { success: false, message: "Akses ditolak: Hanya Guru BK dan Administrator yang dapat menghapus catatan BK." };
    }

    const parsedId = parseInt(id, 10);
    const existing = await prisma.catatanBk.findUnique({
      where: { id: parsedId },
      select: { foto_kegiatan: true },
    });

    await prisma.catatanBk.delete({
      where: { id: parsedId },
    });

    for (const fotoUrl of parseFotoKegiatanList(existing?.foto_kegiatan)) {
      await deleteUploadIfOwned(fotoUrl, "/uploads/layanan-bk/", true);
    }

    if (siswaId) {
      revalidatePath(`/beranda/master/siswa/${siswaId}/catatan`);
      revalidatePath(`/beranda-bk/siswa/${siswaId}/catatan`);
    }
    revalidatePath("/beranda-bk/layanan");
    revalidatePath("/beranda/layanan-bk");

    return { success: true, message: "Catatan BK berhasil dihapus." };
  } catch (error) {
    console.error("Error deleteCatatanBk:", error);
    return { success: false, message: "Gagal menghapus catatan BK." };
  }
}

export async function getLayananBkOverview() {
  noStore();
  try {
    const session = await getSessionFromCookies();
    if (!isBkOrAdminSession(session)) {
      return { success: false, message: "Akses ditolak: Hanya Guru BK dan Administrator yang dapat mengakses Layanan BK." };
    }

    const [catatanList, siswaList, kelasList, sekolahKop, activeTa] = await Promise.all([
      prisma.catatanBk.findMany({
        include: {
          siswa: {
            select: {
              id: true,
              nisn: true,
              nama: true,
              hp: true,
              hp_ortu: true,
              foto: true,
              kelas_id: true,
              kelas: { select: { id: true, nama: true } },
            },
          },
          kelas: { select: { id: true, nama: true } },
          guru: { select: { id: true, nama: true, nip: true, role: true } },
        },
        orderBy: [{ tanggal: "desc" }, { created_at: "desc" }],
      }),
      prisma.siswa.findMany({
        select: {
          id: true,
          nisn: true,
          nama: true,
          hp: true,
          hp_ortu: true,
          foto: true,
          kelas_id: true,
          kelas: { select: { id: true, nama: true } },
        },
        orderBy: [{ nama: "asc" }],
      }),
      prisma.kelas.findMany({
        select: { id: true, nama: true },
        orderBy: [{ nama: "asc" }],
      }),
      getSekolahKopConfig(prisma),
      prisma.tahunPelajaran.findFirst({
        where: { is_active: true },
        select: { nama: true },
      }),
    ]);

    return {
      success: true,
      data: {
        catatanList: JSON.parse(JSON.stringify(catatanList)),
        siswaList: JSON.parse(JSON.stringify(siswaList)),
        kelasList: JSON.parse(JSON.stringify(kelasList)),
        sekolahKop: JSON.parse(JSON.stringify(sekolahKop)),
        defaultTahunAjaran: activeTa?.nama || inferTahunAjaranFromDate(),
      },
    };
  } catch (error) {
    console.error("Error getLayananBkOverview:", error);
    return { success: false, message: "Gagal memuat data Layanan BK." };
  }
}

export async function saveLayananBkBatch(data) {
  try {
    const session = await getSessionFromCookies();
    if (!isBkOrAdminSession(session)) {
      return { success: false, message: "Akses ditolak: Hanya Guru BK dan Administrator yang dapat menyimpan layanan BK." };
    }

    const built = buildCatatanFields(data, parseInt(session.id, 10));
    if (!built.valid) {
      return { success: false, message: "Kategori, judul, dan uraian layanan wajib diisi." };
    }

    // Jika mode edit menghapus foto lama yang sudah tidak dipakai, bersihkan file lama pada disk
    if (data.id) {
      const existing = await prisma.catatanBk.findUnique({
        where: { id: parseInt(data.id, 10) },
        select: { foto_kegiatan: true },
      });
      const oldFotos = parseFotoKegiatanList(existing?.foto_kegiatan);
      const nextFotos = new Set(parseFotoKegiatanList(built.fields.foto_kegiatan));
      for (const oldUrl of oldFotos) {
        if (!nextFotos.has(oldUrl)) {
          await deleteUploadIfOwned(oldUrl, "/uploads/layanan-bk/", true);
        }
      }
    }

    const isKlasikalKelas =
      built.kategori === "Bimbingan Klasikal" &&
      data.kelas_id !== undefined &&
      data.kelas_id !== null &&
      String(data.kelas_id).trim() !== "";

    if (isKlasikalKelas) {
      const parsedKelasId = parseInt(data.kelas_id, 10);
      if (Number.isNaN(parsedKelasId)) {
        return { success: false, message: "Pilih kelas sasaran terlebih dahulu." };
      }

      const payload = {
        ...built.fields,
        siswa_id: null,
        kelas_id: parsedKelasId,
      };

      if (data.id) {
        await prisma.catatanBk.update({
          where: { id: parseInt(data.id, 10) },
          data: payload,
        });
      } else {
        await prisma.catatanBk.create({
          data: payload,
        });
      }

      revalidatePath("/beranda-bk/layanan");
      revalidatePath("/beranda/layanan-bk");
      revalidatePath("/beranda-bk");

      return {
        success: true,
        message: data.id ? "Layanan Bimbingan Klasikal berhasil diperbarui." : "Layanan Bimbingan Klasikal berhasil disimpan.",
      };
    }

    if (data.id) {
      const parsedSiswaId = parseInt(data.siswa_ids?.[0] ?? data.siswa_id, 10);
      if (Number.isNaN(parsedSiswaId)) {
        return { success: false, message: "Pilih siswa terlebih dahulu." };
      }

      await prisma.catatanBk.update({
        where: { id: parseInt(data.id, 10) },
        data: {
          ...built.fields,
          siswa_id: parsedSiswaId,
          kelas_id: null,
        },
      });

      revalidatePath(`/beranda/master/siswa/${parsedSiswaId}/catatan`);
      revalidatePath(`/beranda-bk/siswa/${parsedSiswaId}/catatan`);
      revalidatePath("/beranda-bk/layanan");
      revalidatePath("/beranda/layanan-bk");

      return { success: true, message: "Catatan layanan BK berhasil diperbarui." };
    }

    const rawIds = Array.isArray(data.siswa_ids) ? data.siswa_ids : [data.siswa_id];
    const targetIds = [...new Set(rawIds.map((id) => parseInt(id, 10)).filter((id) => !Number.isNaN(id)))];

    if (targetIds.length === 0) {
      return { success: false, message: "Pilih minimal satu siswa terlebih dahulu." };
    }

    await prisma.catatanBk.createMany({
      data: targetIds.map((sid) => ({
        ...built.fields,
        siswa_id: sid,
        kelas_id: null,
      })),
    });

    for (const sid of targetIds) {
      revalidatePath(`/beranda/master/siswa/${sid}/catatan`);
      revalidatePath(`/beranda-bk/siswa/${sid}/catatan`);
    }
    revalidatePath("/beranda-bk/layanan");
    revalidatePath("/beranda/layanan-bk");

    return {
      success: true,
      message:
        targetIds.length > 1
          ? `Catatan layanan BK berhasil disimpan untuk ${targetIds.length} siswa.`
          : "Catatan layanan BK berhasil ditambahkan.",
    };
  } catch (error) {
    console.error("Error saveLayananBkBatch:", error);
    return { success: false, message: "Gagal menyimpan layanan BK." };
  }
}
