"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath, unstable_noStore as noStore } from "next/cache";
import { getSessionFromCookies, isBkOrAdminSession } from "@/lib/session";

export async function getCatatanBkBySiswa(siswaId) {
  noStore();
  try {
    const session = await getSessionFromCookies();
    if (!isBkOrAdminSession(session)) {
      return { success: false, message: "Akses ditolak: Hanya Guru BK dan Administrator yang dapat mengakses catatan BK." };
    }

    const parsedSiswaId = parseInt(siswaId);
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
        guru: { select: { id: true, nama: true, role: true } },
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

    const parsedSiswaId = parseInt(data.siswa_id);
    if (Number.isNaN(parsedSiswaId)) {
      return { success: false, message: "Siswa tidak valid." };
    }

    const kategori = (data.kategori || "").trim();
    const judul = (data.judul || "").trim();
    const deskripsi = (data.deskripsi || "").trim();
    const tindakan = data.tindakan ? data.tindakan.trim() : null;
    const status = (data.status || "Selesai").trim();
    const poin = Math.max(0, parseInt(data.poin) || 0);
    const tanggal = data.tanggal ? new Date(data.tanggal + "T00:00:00+07:00") : new Date();

    if (!kategori || !judul || !deskripsi) {
      return { success: false, message: "Kategori, judul, dan deskripsi catatan wajib diisi." };
    }

    const payload = {
      siswa_id: parsedSiswaId,
      guru_id: parseInt(session.id),
      kategori,
      judul,
      deskripsi,
      poin,
      tindakan,
      status,
      tanggal: Number.isNaN(tanggal.getTime()) ? new Date() : tanggal,
    };

    if (data.id) {
      await prisma.catatanBk.update({
        where: { id: parseInt(data.id) },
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

    await prisma.catatanBk.delete({
      where: { id: parseInt(id) },
    });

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

    const [catatanList, siswaList, kelasList] = await Promise.all([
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
          guru: { select: { id: true, nama: true, role: true } },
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
    ]);

    return {
      success: true,
      data: {
        catatanList: JSON.parse(JSON.stringify(catatanList)),
        siswaList: JSON.parse(JSON.stringify(siswaList)),
        kelasList: JSON.parse(JSON.stringify(kelasList)),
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

    const kategori = (data.kategori || "").trim();
    const judul = (data.judul || "").trim();
    const deskripsi = (data.deskripsi || "").trim();
    const tindakan = data.tindakan ? data.tindakan.trim() : null;
    const status = (data.status || "Selesai").trim();
    const poin = Math.max(0, parseInt(data.poin) || 0);
    const tanggal = data.tanggal ? new Date(data.tanggal + "T00:00:00+07:00") : new Date();
    const validTanggal = Number.isNaN(tanggal.getTime()) ? new Date() : tanggal;

    if (!kategori || !judul || !deskripsi) {
      return { success: false, message: "Kategori, judul, dan deskripsi layanan wajib diisi." };
    }

    const isKlasikalKelas = kategori === "Bimbingan Klasikal" && data.kelas_id !== undefined && data.kelas_id !== null && String(data.kelas_id).trim() !== "";

    if (isKlasikalKelas) {
      const parsedKelasId = parseInt(data.kelas_id, 10);
      if (Number.isNaN(parsedKelasId)) {
        return { success: false, message: "Pilih kelas sasaran terlebih dahulu." };
      }

      if (data.id) {
        await prisma.catatanBk.update({
          where: { id: parseInt(data.id) },
          data: {
            siswa_id: null,
            kelas_id: parsedKelasId,
            guru_id: parseInt(session.id),
            kategori,
            judul,
            deskripsi,
            poin,
            tindakan,
            status,
            tanggal: validTanggal,
          },
        });
      } else {
        await prisma.catatanBk.create({
          data: {
            siswa_id: null,
            kelas_id: parsedKelasId,
            guru_id: parseInt(session.id),
            kategori,
            judul,
            deskripsi,
            poin,
            tindakan,
            status,
            tanggal: validTanggal,
          },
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
      const parsedSiswaId = parseInt(data.siswa_ids?.[0] ?? data.siswa_id);
      if (Number.isNaN(parsedSiswaId)) {
        return { success: false, message: "Pilih siswa terlebih dahulu." };
      }

      await prisma.catatanBk.update({
        where: { id: parseInt(data.id) },
        data: {
          siswa_id: parsedSiswaId,
          kelas_id: null,
          guru_id: parseInt(session.id),
          kategori,
          judul,
          deskripsi,
          poin,
          tindakan,
          status,
          tanggal: validTanggal,
        },
      });

      revalidatePath(`/beranda/master/siswa/${parsedSiswaId}/catatan`);
      revalidatePath(`/beranda-bk/siswa/${parsedSiswaId}/catatan`);
      revalidatePath("/beranda-bk/layanan");
      revalidatePath("/beranda/layanan-bk");

      return { success: true, message: "Catatan layanan BK berhasil diperbarui." };
    }

    const rawIds = Array.isArray(data.siswa_ids) ? data.siswa_ids : [data.siswa_id];
    const targetIds = [...new Set(rawIds.map((id) => parseInt(id)).filter((id) => !Number.isNaN(id)))];

    if (targetIds.length === 0) {
      return { success: false, message: "Pilih minimal satu siswa terlebih dahulu." };
    }

    await prisma.catatanBk.createMany({
      data: targetIds.map((sid) => ({
        siswa_id: sid,
        guru_id: parseInt(session.id),
        kategori,
        judul,
        deskripsi,
        poin,
        tindakan,
        status,
        tanggal: validTanggal,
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
