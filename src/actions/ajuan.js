"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { getSessionFromCookies, isAdminSession } from "@/lib/session";

async function checkAdmin() {
  const session = await getSessionFromCookies();
  return isAdminSession(session);
}

export async function getAjuanMenunggu() {
  try {
    if (!(await checkAdmin())) return [];
    return await prisma.ajuanProfilSiswa.findMany({
      where: { status: "MENUNGGU" },
      include: {
        siswa: {
          select: { nama: true, nisn: true, kelas: { select: { nama: true } } }
        }
      },
      orderBy: { created_at: "asc" }
    });
  } catch (error) {
    console.error("Error getAjuanMenunggu:", error);
    return [];
  }
}

export async function getAllAjuanSiswa() {
  try {
    if (!(await checkAdmin())) return [];
    // Ambil langsung dari tabel ajuan agar pasti dapat datanya
    const ajuans = await prisma.ajuanProfilSiswa.findMany({
      include: {
        siswa: { select: { id: true, nama: true, nisn: true, kelas: { select: { nama: true } } } }
      },
      orderBy: { created_at: "desc" }
    });

    // Kelompokkan berdasarkan Siswa
    const studentMap = new Map();
    for (const aj of ajuans) {
      if (!aj.siswa) continue; // Skip jika siswa tidak ditemukan
      
      if (!studentMap.has(aj.siswa_id)) {
        studentMap.set(aj.siswa_id, {
          id: aj.siswa.id,
          nama: aj.siswa.nama,
          nisn: aj.siswa.nisn,
          kelas: aj.siswa.kelas,
          ajuanProfil: []
        });
      }
      
      // Bersihkan object siswa dari dalam aj untuk menghindari redundansi
      const { siswa, ...ajuanData } = aj;
      studentMap.get(aj.siswa_id).ajuanProfil.push(ajuanData);
    }

    const students = Array.from(studentMap.values());

    // Urutkan siswa: yang punya ajuan MENUNGGU ditaruh paling atas
    const sortedStudents = students.sort((a, b) => {
      const aHasPending = a.ajuanProfil.some(aj => aj.status === "MENUNGGU");
      const bHasPending = b.ajuanProfil.some(aj => aj.status === "MENUNGGU");
      if (aHasPending && !bHasPending) return -1;
      if (!aHasPending && bHasPending) return 1;
      
      // Jika sama-sama punya atau tidak punya pending, urutkan berdasarkan ajuan terbaru
      const aLatest = a.ajuanProfil[0]?.created_at || 0;
      const bLatest = b.ajuanProfil[0]?.created_at || 0;
      return new Date(bLatest) - new Date(aLatest);
    });

    // Wajib diserialisasi karena Next.js Server Actions (React 18) menolak raw Prisma object
    return JSON.parse(JSON.stringify(sortedStudents));
  } catch (error) {
    console.error("Error getAllAjuanSiswa:", error);
    return [];
  }
}

function safeParseJson(raw) {
  if (!raw) return {};
  try {
    return JSON.parse(raw) || {};
  } catch {
    return {};
  }
}

function normalizeFieldValue(key, val) {
  if (val === undefined || val === null || val === "") return null;
  if (key === "tgl_lahir") {
    const d = val instanceof Date ? val : new Date(val);
    return Number.isNaN(d.getTime()) ? null : d.toISOString().split("T")[0];
  }
  return val;
}

function formatForPrismaUpdate(key, val) {
  if (val === undefined || val === null) return null;
  if (key === "tgl_lahir") {
    const d = val instanceof Date ? val : new Date(val);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return val;
}

export async function approveAjuan(ajuanId) {
  try {
    if (!(await checkAdmin())) {
      return { success: false, message: "Akses ditolak: Hanya Administrator yang dapat menyetujui ajuan profil." };
    }
    const ajuan = await prisma.ajuanProfilSiswa.findUnique({ where: { id: ajuanId } });
    if (!ajuan) throw new Error("Ajuan tidak ditemukan.");
    if (ajuan.status !== "MENUNGGU") throw new Error("Ajuan ini sudah diproses sebelumnya.");

    const currentSiswa = await prisma.siswa.findUnique({ where: { id: ajuan.siswa_id } });
    if (!currentSiswa) throw new Error("Data siswa tidak ditemukan.");

    const dataPerubahan = safeParseJson(ajuan.data_perubahan);
    
    // Pastikan data_perubahan tidak menyimpan nilai mentah yang salah format & simpan snapshot data sebelumnya
    const sanitizedData = {};
    const dataSebelum = {};
    for (const key in dataPerubahan) {
      sanitizedData[key] = formatForPrismaUpdate(key, dataPerubahan[key]);
      const prevVal = currentSiswa[key];
      dataSebelum[key] = prevVal instanceof Date ? prevVal.toISOString() : (prevVal ?? null);
    }

    // Gunakan transaksi untuk update siswa dan ubah status ajuan beserta snapshot data sebelum perubahan
    await prisma.$transaction([
      prisma.siswa.update({
        where: { id: ajuan.siswa_id },
        data: sanitizedData
      }),
      prisma.ajuanProfilSiswa.update({
        where: { id: ajuanId },
        data: {
          status: "DISETUJUI",
          data_sebelum: JSON.stringify(dataSebelum)
        }
      })
    ]);

    revalidatePath("/beranda/master/ajuan-profil");
    revalidatePath("/beranda/master/siswa");
    revalidatePath("/beranda-siswa/profil");
    
    return { success: true, message: "Ajuan disetujui, profil siswa berhasil diperbarui." };
  } catch (error) {
    console.error("Error approveAjuan:", error);
    
    // Penanganan khusus jika melanggar unique constraint (misal: email, nisn, nik sudah dipakai)
    if (error.code === 'P2002') {
      let field = 'Data unik';
      if (error.meta && error.meta.target) {
        field = Array.isArray(error.meta.target) ? error.meta.target.join(', ') : error.meta.target;
      }
      return { 
        success: false, 
        message: `Gagal menyetujui ajuan: ${field} yang diajukan sudah digunakan oleh siswa lain. Minta siswa untuk merevisi ajuannya.` 
      };
    }
    
    return { success: false, message: error.message || "Terjadi kesalahan saat menyetujui ajuan." };
  }
}

export async function cancelApproveAjuan(ajuanId) {
  try {
    if (!(await checkAdmin())) {
      return { success: false, message: "Akses ditolak: Hanya Administrator yang dapat membatalkan persetujuan." };
    }
    const ajuan = await prisma.ajuanProfilSiswa.findUnique({ where: { id: ajuanId } });
    if (!ajuan) throw new Error("Ajuan tidak ditemukan.");
    if (ajuan.status !== "DISETUJUI") throw new Error("Hanya ajuan yang berstatus DISETUJUI yang dapat dibatalkan.");

    const currentSiswa = await prisma.siswa.findUnique({ where: { id: ajuan.siswa_id } });
    if (!currentSiswa) throw new Error("Data siswa tidak ditemukan.");

    const dataPerubahan = safeParseJson(ajuan.data_perubahan);
    const dataSebelum = ajuan.data_sebelum ? safeParseJson(ajuan.data_sebelum) : null;

    // Ambil ajuan DISETUJUI lainnya milik siswa ini untuk menjaga konsistensi riwayat & fallback data lama
    const otherApproved = await prisma.ajuanProfilSiswa.findMany({
      where: {
        siswa_id: ajuan.siswa_id,
        status: "DISETUJUI",
        id: { not: ajuanId }
      },
      orderBy: { updated_at: "desc" }
    });

    const parsedOthers = otherApproved.map((item) => ({
      id: item.id,
      perubahan: safeParseJson(item.data_perubahan),
      sebelum: item.data_sebelum ? safeParseJson(item.data_sebelum) : null,
      sebelumModified: false
    }));

    const revertData = {};
    const unrevertedFields = [];

    for (const key of Object.keys(dataPerubahan)) {
      const hasKnownPrev = dataSebelum !== null && Object.prototype.hasOwnProperty.call(dataSebelum, key);
      const isCurrentlyActive =
        normalizeFieldValue(key, currentSiswa[key]) === normalizeFieldValue(key, dataPerubahan[key]);

      if (isCurrentlyActive) {
        if (hasKnownPrev) {
          revertData[key] = formatForPrismaUpdate(key, dataSebelum[key]);
        } else {
          // Fallback untuk riwayat lama yang belum memiliki snapshot data_sebelum:
          // cari pengajuan DISETUJUI lain yang pernah mengubah kolom ini
          const prevApproved = parsedOthers.find((o) =>
            Object.prototype.hasOwnProperty.call(o.perubahan, key)
          );
          if (prevApproved) {
            revertData[key] = formatForPrismaUpdate(key, prevApproved.perubahan[key]);
          } else {
            unrevertedFields.push(key);
          }
        }
      } else if (hasKnownPrev) {
        // Jika kolom ini sudah ditimpa ajuan lain setelahnya, perbarui rantai data_sebelum milik ajuan tersebut
        for (const other of parsedOthers) {
          if (
            other.sebelum &&
            Object.prototype.hasOwnProperty.call(other.sebelum, key) &&
            normalizeFieldValue(key, other.sebelum[key]) === normalizeFieldValue(key, dataPerubahan[key])
          ) {
            other.sebelum[key] = dataSebelum[key];
            other.sebelumModified = true;
          }
        }
      }
    }

    const operations = [];

    if (Object.keys(revertData).length > 0) {
      operations.push(
        prisma.siswa.update({
          where: { id: ajuan.siswa_id },
          data: revertData
        })
      );
    }

    for (const other of parsedOthers) {
      if (other.sebelumModified) {
        operations.push(
          prisma.ajuanProfilSiswa.update({
            where: { id: other.id },
            data: { data_sebelum: JSON.stringify(other.sebelum) }
          })
        );
      }
    }

    operations.push(
      prisma.ajuanProfilSiswa.update({
        where: { id: ajuanId },
        data: {
          status: "MENUNGGU",
          data_sebelum: null
        }
      })
    );

    await prisma.$transaction(operations);

    revalidatePath("/beranda/master/ajuan-profil");
    revalidatePath("/beranda/master/siswa");
    revalidatePath("/beranda-siswa/profil");

    if (unrevertedFields.length > 0) {
      return {
        success: true,
        message: `Persetujuan dibatalkan (status kembali ke MENUNGGU). Catatan: karena ini persetujuan lama sebelum pembaruan, kolom (${unrevertedFields.join(", ")}) pada profil siswa tetap dipertahankan.`
      };
    }

    return {
      success: true,
      message: "Persetujuan berhasil dibatalkan. Data profil siswa dan status ajuan telah dikembalikan."
    };
  } catch (error) {
    console.error("Error cancelApproveAjuan:", error);

    if (error.code === 'P2002') {
      let field = 'Data unik';
      if (error.meta && error.meta.target) {
        field = Array.isArray(error.meta.target) ? error.meta.target.join(', ') : error.meta.target;
      }
      return {
        success: false,
        message: `Gagal membatalkan persetujuan: ${field} sebelumnya sudah digunakan oleh siswa lain.`
      };
    }

    return { success: false, message: error.message || "Terjadi kesalahan saat membatalkan persetujuan." };
  }
}

export async function rejectAjuan(ajuanId) {
  try {
    if (!(await checkAdmin())) {
      return { success: false, message: "Akses ditolak: Hanya Administrator yang dapat menolak ajuan profil." };
    }
    const ajuan = await prisma.ajuanProfilSiswa.findUnique({ where: { id: ajuanId } });
    if (!ajuan) throw new Error("Ajuan tidak ditemukan.");
    if (ajuan.status !== "MENUNGGU") throw new Error("Ajuan ini sudah diproses sebelumnya.");

    await prisma.ajuanProfilSiswa.update({
      where: { id: ajuanId },
      data: { status: "DITOLAK" }
    });

    revalidatePath("/beranda/master/ajuan-profil");
    return { success: true, message: "Ajuan berhasil ditolak." };
  } catch (error) {
    console.error("Error rejectAjuan:", error);
    return { success: false, message: error.message };
  }
}
