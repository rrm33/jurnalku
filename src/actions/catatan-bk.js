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
      where: { siswa_id: parsedSiswaId },
      include: {
        guru: { select: { id: true, nama: true, role: true } },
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

    return { success: true, message: "Catatan BK berhasil dihapus." };
  } catch (error) {
    console.error("Error deleteCatatanBk:", error);
    return { success: false, message: "Gagal menghapus catatan BK." };
  }
}
