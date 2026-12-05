"use server";

import { prisma } from "@/lib/prisma";
import { cookies } from "next/headers";
import { revalidatePath, unstable_noStore as noStore } from "next/cache";

export async function getDaftarPenilaian() {
  noStore();
  try {
    const cookieStore = await cookies();
    const session = cookieStore.get('session');
    if (!session) return { success: false, message: "Unauthorized" };

    const parsed = JSON.parse(session.value);
    if (parsed.role !== "guru" && parsed.role !== "admin") return { success: false, message: "Access Denied" };

    const rppsWithTugas = await prisma.rpp.findMany({
      where: { 
        tugas: { some: {} },
        ...(parsed.role === "admin" ? {} : { guru_id: parsed.id })
      },
      include: {
        kelas: true,
        mapel: true,
        tugas: {
          include: {
            pengumpulan: true
          }
        },
      },
      orderBy: { pertemuan_ke: "desc" }
    });

    const classIds = [...new Set(rppsWithTugas.map(r => r.kelas_id))];
    const classes = await prisma.kelas.findMany({
      where: { id: { in: classIds } },
      include: {
        _count: {
          select: { siswa: true }
        }
      }
    });
    
    const classMap = {};
    classes.forEach(c => classMap[c.id] = c._count.siswa);

    const formattedData = rppsWithTugas.map(rpp => {
      const tugas = rpp.tugas[0];
      const totalSiswa = classMap[rpp.kelas_id] || 0;
      const totalMengerjakan = tugas.pengumpulan.length;
      const totalDinilai = tugas.pengumpulan.filter(p => p.nilai !== null).length;
      
      return {
        id: rpp.id,
        tugas_id: tugas.id,
        tugas_judul: tugas.judul,
        mapel_nama: rpp.mapel?.nama,
        kelas_nama: rpp.kelas?.nama,
        pertemuan_ke: rpp.pertemuan_ke,
        deadline: tugas.deadline,
        rpp_is_active: rpp.is_active !== false,
        tugas_is_active: tugas.is_active !== false,
        is_penilaian_active: rpp.is_active !== false && tugas.is_active !== false,
        totalSiswa,
        totalMengerjakan,
        totalDinilai
      };
    });

    return { success: true, data: formattedData };
  } catch (error) {
    console.error("Error getDaftarPenilaian:", error);
    return { success: false, message: "Terjadi kesalahan sistem" };
  }
}


export async function getTugasDenganPenilaian(rppId) {
  noStore();
  try {
    const cookieStore = await cookies();
    const session = cookieStore.get('session');
    if (!session) return { success: false, message: "Unauthorized" };

    const parsed = JSON.parse(session.value);
    if (parsed.role !== "guru" && parsed.role !== "admin") return { success: false, message: "Access Denied" };

    const parsedRppId = parseInt(rppId);

    // Ambil data RPP dan Tugas terkait
    const rpp = await prisma.rpp.findUnique({
      where: { id: parsedRppId },
      include: {
        kelas: true,
        mapel: true,
        tugas: true
      }
    });

    if (!rpp) {
      return { success: false, message: "RPP tidak ditemukan" };
    }

    if (!rpp.tugas || rpp.tugas.length === 0) {
      return { success: true, data: { rpp, tugas: null, siswaList: [] } };
    }

    const tugasId = rpp.tugas[0].id;

    // Ambil semua siswa di kelas tersebut beserta data pengumpulan mereka (jika ada)
    const siswaList = await prisma.siswa.findMany({
      where: { kelas_id: rpp.kelas_id },
      orderBy: { nama: 'asc' },
      include: {
        pengumpulanTugas: {
          where: { tugas_id: tugasId }
        }
      }
    });

    return {
      success: true,
      data: {
        rpp,
        tugas: rpp.tugas[0],
        siswaList
      }
    };

  } catch (error) {
    console.error("Error getTugasDenganPenilaian:", error);
    return { success: false, message: "Terjadi kesalahan sistem" };
  }
}

export async function simpanNilaiMasal(tugasId, dataNilai) {
  try {
    const cookieStore = await cookies();
    const session = cookieStore.get('session');
    if (!session) return { success: false, message: "Unauthorized" };

    const parsed = JSON.parse(session.value);
    if (parsed.role !== "guru" && parsed.role !== "admin") return { success: false, message: "Access Denied" };

    const parsedTugasId = parseInt(tugasId);

    // Cek record yang sudah ada
    const existing = await prisma.pengumpulanTugas.findMany({
      where: { tugas_id: parsedTugasId }
    });
    const existingMap = new Set(existing.map(e => e.siswa_id));

    const operations = [];

    for (const item of dataNilai) {
      const pSiswaId = parseInt(item.siswa_id);
      let pNilai = null;
      
      if (item.nilai !== null && item.nilai !== "" && item.nilai !== undefined) {
         pNilai = parseInt(item.nilai);
         if (pNilai < 0) pNilai = 0;
         if (pNilai > 100) pNilai = 100;
      }

      const pJawaban = (item.jawaban && item.jawaban.trim() !== "") ? item.jawaban : null;
      const pCatatan = (item.catatan && item.catatan.trim() !== "") ? item.catatan : null;
      const existingRecord = existing.find(e => e.siswa_id === pSiswaId);

      // Upsert jika ada nilai, atau ada jawaban, atau catatan, atau siswa sudah punya file
      if (pNilai !== null || pJawaban !== null || pCatatan !== null || (existingRecord && existingRecord.upload_file) || (existingRecord && existingRecord.kode_jawaban)) {
        operations.push(prisma.pengumpulanTugas.upsert({
          where: {
            tugas_id_siswa_id: {
              tugas_id: parsedTugasId,
              siswa_id: pSiswaId
            }
          },
          update: { 
            nilai: pNilai, 
            input_jawaban: pJawaban, 
            catatan_guru: pCatatan,
            ...(existingRecord?.updated_at ? { updated_at: existingRecord.updated_at } : {})
          },
          create: {
            tugas_id: parsedTugasId,
            siswa_id: pSiswaId,
            nilai: pNilai,
            input_jawaban: pJawaban,
            catatan_guru: pCatatan
          }
        }));
      } else {
        // Jika semua kosong (tidak ada nilai, tidak ada jawaban, tidak ada file), dan record ada, maka hapus record.
        if (existingRecord) {
          operations.push(prisma.pengumpulanTugas.delete({
            where: {
              tugas_id_siswa_id: {
                tugas_id: parsedTugasId,
                siswa_id: pSiswaId
              }
            }
          }));
        }
      }
    }

    await prisma.$transaction(operations);

    return { success: true };

  } catch (error) {
    console.error("Error simpanNilaiMasal:", error);
    return { success: false, message: "Gagal menyimpan penilaian." };
  }
}

export async function toggleActiveTugas(tugasId, currentActiveStatus) {
  try {
    const cookieStore = await cookies();
    const session = cookieStore.get('session');
    if (!session) return { success: false, message: "Unauthorized" };

    const parsed = JSON.parse(session.value);
    if (parsed.role !== "guru" && parsed.role !== "admin") {
      return { success: false, message: "Access Denied" };
    }

    const parsedTugasId = parseInt(tugasId);
    const tugas = await prisma.tugas.findUnique({
      where: { id: parsedTugasId },
      include: { rpp: true }
    });

    if (!tugas) {
      return { success: false, message: "Tugas tidak ditemukan." };
    }

    const nextActiveStatus = !currentActiveStatus;
    if (nextActiveStatus && tugas.rpp?.is_active === false) {
      return {
        success: false,
        message: "RPP untuk tugas ini sedang nonaktif. Aktifkan RPP terlebih dahulu di Daftar RPP."
      };
    }

    await prisma.tugas.update({
      where: { id: parsedTugasId },
      data: { is_active: nextActiveStatus }
    });

    revalidatePath("/beranda", "layout");
    revalidatePath("/beranda/penilaian");
    revalidatePath(`/beranda/penilaian/${tugas.rpp_id}`);
    revalidatePath("/beranda/rpp");
    revalidatePath("/beranda/leger");
    revalidatePath("/beranda-siswa", "layout");

    return { success: true, is_active: nextActiveStatus };
  } catch (error) {
    console.error("Error toggleActiveTugas:", error);
    return { success: false, message: "Gagal mengubah status penilaian." };
  }
}

export async function updateDeadlineMasal(tugasIds, deadlineStr) {
  try {
    const cookieStore = await cookies();
    const session = cookieStore.get('session');
    if (!session) return { success: false, message: "Unauthorized" };

    const parsed = JSON.parse(session.value);
    if (parsed.role !== "guru" && parsed.role !== "admin") {
      return { success: false, message: "Access Denied" };
    }

    const validIds = Array.isArray(tugasIds)
      ? tugasIds.map((id) => parseInt(id)).filter((id) => !Number.isNaN(id))
      : [];

    if (validIds.length === 0) {
      return { success: false, message: "Tidak ada tugas yang dipilih untuk diperbarui." };
    }

    let parsedDeadline = null;
    if (deadlineStr && deadlineStr.trim() !== "") {
      const d = new Date(deadlineStr + "+07:00");
      if (Number.isNaN(d.getTime())) {
        return { success: false, message: "Format tanggal deadline tidak valid." };
      }
      parsedDeadline = d;
    }

    const whereClause = {
      id: { in: validIds },
      ...(parsed.role === "admin" ? {} : { rpp: { guru_id: parsed.id } })
    };

    const result = await prisma.tugas.updateMany({
      where: whereClause,
      data: { deadline: parsedDeadline }
    });

    revalidatePath("/beranda/penilaian");
    revalidatePath("/beranda/rpp");
    revalidatePath("/beranda-siswa", "layout");

    return { success: true, count: result.count };
  } catch (error) {
    console.error("Error updateDeadlineMasal:", error);
    return { success: false, message: "Gagal memperbarui deadline tugas secara massal." };
  }
}
