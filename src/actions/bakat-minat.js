"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath, unstable_noStore as noStore } from "next/cache";
import { getSessionFromCookies, isBkOrAdminSession } from "@/lib/session";
import {
  RIASEC_DIMENSI_LIST,
  BAKAT_MINAT_TEMPLATE_BUTIR,
  parseTargetKelas,
  computeBakatMinatAnalysis,
  computeSingleStudentRiasec,
} from "@/utils/bakat-minat-template";
import { getBkGuidanceScope, isTargetInBkScope, buildAssessmentSiswaWhere } from "@/lib/bk-scope";

function revalidateBakatMinatPaths() {
  revalidatePath("/beranda-bk/bakat-minat");
  revalidatePath("/beranda/bakat-minat-bk");
  revalidatePath("/beranda-siswa/asesmen");
  revalidatePath("/beranda-siswa");
}

export async function getBakatMinatDashboardData() {
  noStore();
  try {
    const session = await getSessionFromCookies();
    if (!isBkOrAdminSession(session)) {
      return { success: false, message: "Akses ditolak: Hanya Guru BK dan Administrator." };
    }

    const bkScope = await getBkGuidanceScope(prisma, session);
    const kelasWhere = bkScope.isScoped ? { id: { in: bkScope.kelasIds } } : undefined;

    const [tesList, deletedCount, kelasList] = await Promise.all([
      prisma.bakatMinatTes.findMany({
        where: { deleted_at: null },
        include: {
          guru: { select: { id: true, nama: true } },
          _count: { select: { butirs: true, respon: true } },
        },
        orderBy: [{ is_active: "desc" }, { created_at: "desc" }],
      }),
      prisma.bakatMinatTes.count({
        where: { deleted_at: { not: null } },
      }),
      prisma.kelas.findMany({
        where: kelasWhere,
        select: { id: true, nama: true },
        orderBy: { nama: "asc" },
      }),
    ]);

    const filteredTesList = tesList.filter((t) => isTargetInBkScope(t.target_kelas, bkScope));

    return {
      success: true,
      data: {
        tesList: JSON.parse(JSON.stringify(filteredTesList)),
        deletedCount,
        kelasList: JSON.parse(JSON.stringify(kelasList)),
      },
    };
  } catch (error) {
    console.error("Error getBakatMinatDashboardData:", error);
    return { success: false, message: "Gagal memuat daftar Tes Bakat Minat." };
  }
}

export async function saveBakatMinatTes(payload) {
  try {
    const session = await getSessionFromCookies();
    if (!isBkOrAdminSession(session)) {
      return { success: false, message: "Akses ditolak." };
    }

    const judul = (payload.judul || "").trim();
    const deskripsi = (payload.deskripsi || "").trim() || null;
    const tahun_ajaran = (payload.tahun_ajaran || "").trim() || null;
    const bkScope = await getBkGuidanceScope(prisma, session);
    const targetIds = Array.isArray(payload.target_kelas_ids)
      ? payload.target_kelas_ids.map((x) => parseInt(x, 10)).filter((x) => !Number.isNaN(x))
      : [];
    const effectiveTargetIds =
      targetIds.length > 0 ? targetIds : bkScope.isScoped ? bkScope.kelasIds : [];
    const target_kelas = effectiveTargetIds.length > 0 ? effectiveTargetIds.join(",") : null;
    const is_active = payload.is_active !== false;

    if (!judul) {
      return { success: false, message: "Judul tes bakat minat wajib diisi." };
    }

    if (payload.id) {
      const updated = await prisma.bakatMinatTes.update({
        where: { id: parseInt(payload.id, 10) },
        data: { judul, deskripsi, tahun_ajaran, target_kelas, is_active },
      });
      revalidateBakatMinatPaths();
      return { success: true, message: "Tes Bakat Minat berhasil diperbarui.", id: updated.id };
    }

    const created = await prisma.$transaction(async (tx) => {
      const tes = await tx.bakatMinatTes.create({
        data: {
          judul,
          deskripsi,
          tahun_ajaran,
          target_kelas,
          is_active,
          guru_id: parseInt(session.id, 10),
        },
      });

      if (payload.withDefaultTemplate !== false) {
        await tx.bakatMinatButir.createMany({
          data: BAKAT_MINAT_TEMPLATE_BUTIR.map((b) => ({
            tes_id: tes.id,
            urutan: b.urutan,
            dimensi: b.dimensi,
            pernyataan: b.pernyataan,
          })),
        });
      }

      return tes;
    });

    revalidateBakatMinatPaths();
    return {
      success: true,
      message:
        payload.withDefaultTemplate !== false
          ? "Tes Bakat Minat berhasil dibuat dengan 30 butir RIASEC standar."
          : "Tes Bakat Minat kosong berhasil dibuat.",
      id: created.id,
    };
  } catch (error) {
    console.error("Error saveBakatMinatTes:", error);
    return { success: false, message: "Gagal menyimpan Tes Bakat Minat." };
  }
}

export async function toggleBakatMinatStatus(id, isActive) {
  try {
    const session = await getSessionFromCookies();
    if (!isBkOrAdminSession(session)) {
      return { success: false, message: "Akses ditolak." };
    }

    await prisma.bakatMinatTes.update({
      where: { id: parseInt(id, 10) },
      data: { is_active: Boolean(isActive) },
    });

    revalidateBakatMinatPaths();
    return {
      success: true,
      message: isActive ? "Tes Bakat Minat diaktifkan." : "Tes Bakat Minat dinonaktifkan.",
    };
  } catch (error) {
    console.error("Error toggleBakatMinatStatus:", error);
    return { success: false, message: "Gagal mengubah status tes." };
  }
}

export async function deleteBakatMinatTes(id) {
  try {
    const session = await getSessionFromCookies();
    if (!isBkOrAdminSession(session)) {
      return { success: false, message: "Akses ditolak." };
    }

    await prisma.bakatMinatTes.update({
      where: { id: parseInt(id, 10) },
      data: { deleted_at: new Date(), is_active: false },
    });

    revalidateBakatMinatPaths();
    return {
      success: true,
      message: "Tes Bakat Minat dipindahkan ke Tong Sampah (data hasil tetap aman & dapat dipulihkan).",
    };
  } catch (error) {
    console.error("Error deleteBakatMinatTes:", error);
    return { success: false, message: "Gagal memindahkan tes ke Tong Sampah." };
  }
}

export async function getDeletedBakatMinatTes() {
  noStore();
  try {
    const session = await getSessionFromCookies();
    if (!isBkOrAdminSession(session)) {
      return { success: false, message: "Akses ditolak." };
    }

    const items = await prisma.bakatMinatTes.findMany({
      where: { deleted_at: { not: null } },
      include: {
        guru: { select: { nama: true } },
        _count: { select: { butirs: true, respon: true } },
      },
      orderBy: { deleted_at: "desc" },
    });

    return { success: true, data: JSON.parse(JSON.stringify(items)) };
  } catch (error) {
    console.error("Error getDeletedBakatMinatTes:", error);
    return { success: false, message: "Gagal memuat Tong Sampah Tes Bakat Minat." };
  }
}

export async function restoreBakatMinatTes(id) {
  try {
    const session = await getSessionFromCookies();
    if (!isBkOrAdminSession(session)) {
      return { success: false, message: "Akses ditolak." };
    }

    const updated = await prisma.bakatMinatTes.update({
      where: { id: parseInt(id, 10) },
      data: { deleted_at: null },
    });

    revalidateBakatMinatPaths();
    return { success: true, message: "Tes Bakat Minat dan seluruh jawaban siswa berhasil dipulihkan.", id: updated.id };
  } catch (error) {
    console.error("Error restoreBakatMinatTes:", error);
    return { success: false, message: "Gagal memulihkan Tes Bakat Minat." };
  }
}

export async function permanentDeleteBakatMinatTes(id) {
  try {
    const session = await getSessionFromCookies();
    if (!isBkOrAdminSession(session)) {
      return { success: false, message: "Akses ditolak." };
    }

    await prisma.bakatMinatTes.delete({
      where: { id: parseInt(id, 10) },
    });

    revalidateBakatMinatPaths();
    return { success: true, message: "Tes Bakat Minat berhasil dihapus permanen." };
  } catch (error) {
    console.error("Error permanentDeleteBakatMinatTes:", error);
    return { success: false, message: "Gagal menghapus permanen Tes Bakat Minat." };
  }
}

export async function getBakatMinatDetailAndResults(tesId, filterKelasId = null) {
  noStore();
  try {
    const session = await getSessionFromCookies();
    if (!isBkOrAdminSession(session)) {
      return { success: false, message: "Akses ditolak." };
    }

    const parsedTesId = parseInt(tesId, 10);
    if (Number.isNaN(parsedTesId)) {
      return { success: false, message: "ID tes tidak valid." };
    }

    const tes = await prisma.bakatMinatTes.findUnique({
      where: { id: parsedTesId },
      include: {
        butirs: { orderBy: [{ urutan: "asc" }, { id: "asc" }] },
      },
    });

    if (!tes || tes.deleted_at) {
      return { success: false, message: "Tes Bakat Minat tidak ditemukan." };
    }

    const bkScope = await getBkGuidanceScope(prisma, session);
    const siswaWhere = buildAssessmentSiswaWhere(tes.target_kelas, filterKelasId, bkScope);

    const targetSiswaList = await prisma.siswa.findMany({
      where: siswaWhere,
      select: {
        id: true,
        nisn: true,
        nama: true,
        hp: true,
        hp_ortu: true,
        kelas_id: true,
        kelas: { select: { id: true, nama: true } },
      },
      orderBy: [{ kelas: { nama: "asc" } }, { nama: "asc" }],
    });

    const targetSiswaIds = targetSiswaList.map((s) => s.id);
    const responList =
      targetSiswaIds.length > 0
        ? await prisma.bakatMinatRespon.findMany({
            where: {
              tes_id: parsedTesId,
              siswa_id: { in: targetSiswaIds },
            },
            include: { jawaban: true },
          })
        : [];

    const analysis = computeBakatMinatAnalysis(tes.butirs, targetSiswaList, responList);

    return {
      success: true,
      data: {
        tes: JSON.parse(JSON.stringify(tes)),
        analysis: JSON.parse(JSON.stringify(analysis)),
      },
    };
  } catch (error) {
    console.error("Error getBakatMinatDetailAndResults:", error);
    return { success: false, message: "Gagal memuat analisis Tes Bakat Minat." };
  }
}

export async function saveBakatMinatButir(payload) {
  try {
    const session = await getSessionFromCookies();
    if (!isBkOrAdminSession(session)) {
      return { success: false, message: "Akses ditolak." };
    }

    const tes_id = parseInt(payload.tes_id, 10);
    const dimensi = RIASEC_DIMENSI_LIST.includes(payload.dimensi) ? payload.dimensi : "R";
    const pernyataan = (payload.pernyataan || "").trim();
    const urutan = Math.max(1, parseInt(payload.urutan, 10) || 1);

    if (Number.isNaN(tes_id) || !pernyataan) {
      return { success: false, message: "Pernyataan butir wajib diisi." };
    }

    if (payload.id) {
      await prisma.bakatMinatButir.update({
        where: { id: parseInt(payload.id, 10) },
        data: { dimensi, pernyataan, urutan },
      });
    } else {
      await prisma.bakatMinatButir.create({
        data: { tes_id, dimensi, pernyataan, urutan },
      });
    }

    revalidateBakatMinatPaths();
    return { success: true, message: payload.id ? "Butir tes diperbarui." : "Butir tes ditambahkan." };
  } catch (error) {
    console.error("Error saveBakatMinatButir:", error);
    return { success: false, message: "Gagal menyimpan butir tes." };
  }
}

export async function deleteBakatMinatButir(id) {
  try {
    const session = await getSessionFromCookies();
    if (!isBkOrAdminSession(session)) {
      return { success: false, message: "Akses ditolak." };
    }

    await prisma.bakatMinatButir.delete({
      where: { id: parseInt(id, 10) },
    });

    revalidateBakatMinatPaths();
    return { success: true, message: "Butir tes dihapus." };
  } catch (error) {
    console.error("Error deleteBakatMinatButir:", error);
    return { success: false, message: "Gagal menghapus butir tes." };
  }
}

export async function seedBakatMinatTemplateButir(tesId) {
  try {
    const session = await getSessionFromCookies();
    if (!isBkOrAdminSession(session)) {
      return { success: false, message: "Akses ditolak." };
    }

    const parsedId = parseInt(tesId, 10);
    if (Number.isNaN(parsedId)) {
      return { success: false, message: "Tes tidak valid." };
    }

    const existingCount = await prisma.bakatMinatButir.count({ where: { tes_id: parsedId } });
    if (existingCount > 0) {
      return {
        success: false,
        message: "Tes ini sudah memiliki butir pernyataan. Template RIASEC hanya dapat dimuat jika butir masih kosong agar tidak ganda.",
      };
    }
    await prisma.bakatMinatButir.createMany({
      data: BAKAT_MINAT_TEMPLATE_BUTIR.map((b, idx) => ({
        tes_id: parsedId,
        urutan: existingCount + idx + 1,
        dimensi: b.dimensi,
        pernyataan: b.pernyataan,
      })),
    });

    revalidateBakatMinatPaths();
    return { success: true, message: "30 butir RIASEC standar berhasil ditambahkan." };
  } catch (error) {
    console.error("Error seedBakatMinatTemplateButir:", error);
    return { success: false, message: "Gagal memuat template RIASEC." };
  }
}

// =======================
// TES BAKAT MINAT SISWA
// =======================

export async function getActiveBakatMinatCountSiswa() {
  noStore();
  try {
    const session = await getSessionFromCookies();
    if (!session || session.role !== "siswa") return 0;

    const siswa = await prisma.siswa.findUnique({
      where: { id: parseInt(session.id, 10) },
      select: { id: true, kelas_id: true },
    });
    if (!siswa) return 0;

    const [activeTes, submitted] = await Promise.all([
      prisma.bakatMinatTes.findMany({
        where: { is_active: true, deleted_at: null },
        select: { id: true, target_kelas: true },
      }),
      prisma.bakatMinatRespon.findMany({
        where: { siswa_id: siswa.id },
        select: { tes_id: true },
      }),
    ]);

    const submittedSet = new Set(submitted.map((r) => r.tes_id));
    let pending = 0;

    for (const t of activeTes) {
      const targetIds = parseTargetKelas(t.target_kelas);
      const isTargeted = targetIds.length === 0 || targetIds.includes(siswa.kelas_id);
      if (isTargeted && !submittedSet.has(t.id)) {
        pending += 1;
      }
    }

    return pending;
  } catch {
    return 0;
  }
}

export async function getStudentBakatMinatList() {
  noStore();
  try {
    const session = await getSessionFromCookies();
    if (!session || session.role !== "siswa") {
      return { success: false, message: "Silakan login sebagai siswa." };
    }

    const siswa = await prisma.siswa.findUnique({
      where: { id: parseInt(session.id, 10) },
      select: { id: true, nama: true, nisn: true, kelas_id: true, kelas: { select: { nama: true } } },
    });
    if (!siswa) {
      return { success: false, message: "Data siswa tidak ditemukan." };
    }

    const [tesList, respons] = await Promise.all([
      prisma.bakatMinatTes.findMany({
        where: { is_active: true, deleted_at: null },
        include: {
          guru: { select: { nama: true } },
          butirs: { orderBy: [{ urutan: "asc" }, { id: "asc" }] },
        },
        orderBy: { created_at: "desc" },
      }),
      prisma.bakatMinatRespon.findMany({
        where: { siswa_id: siswa.id },
        include: { jawaban: true },
      }),
    ]);

    const responMap = new Map(respons.map((r) => [r.tes_id, r]));
    const targetedTes = tesList
      .filter((t) => {
        const targetIds = parseTargetKelas(t.target_kelas);
        return targetIds.length === 0 || targetIds.includes(siswa.kelas_id);
      })
      .map((t) => {
        const resp = responMap.get(t.id) || null;
        const resultProfile = resp ? computeSingleStudentRiasec(t.butirs, resp.jawaban) : null;
        return {
          ...t,
          myRespon: resp,
          resultProfile,
        };
      });

    return {
      success: true,
      data: {
        siswa: JSON.parse(JSON.stringify(siswa)),
        tesList: JSON.parse(JSON.stringify(targetedTes)),
      },
    };
  } catch (error) {
    console.error("Error getStudentBakatMinatList:", error);
    return { success: false, message: "Gagal memuat Tes Bakat Minat." };
  }
}

export async function submitStudentBakatMinat(tesId, jawabanMap) {
  try {
    const session = await getSessionFromCookies();
    if (!session || session.role !== "siswa") {
      return { success: false, message: "Sesi siswa tidak valid." };
    }

    const siswaId = parseInt(session.id, 10);
    const parsedTesId = parseInt(tesId, 10);
    if (Number.isNaN(parsedTesId)) {
      return { success: false, message: "Tes tidak valid." };
    }

    const tes = await prisma.bakatMinatTes.findUnique({
      where: { id: parsedTesId },
      include: { butirs: { select: { id: true } } },
    });

    if (!tes || !tes.is_active || tes.deleted_at) {
      return { success: false, message: "Tes Bakat Minat sudah ditutup atau tidak ditemukan." };
    }

    if (tes.butirs.length === 0) {
      return { success: false, message: "Tes ini belum memiliki butir pertanyaan." };
    }

    await prisma.$transaction(async (tx) => {
      const existing = await tx.bakatMinatRespon.findUnique({
        where: {
          tes_id_siswa_id: {
            tes_id: parsedTesId,
            siswa_id: siswaId,
          },
        },
      });

      let responId;
      if (existing) {
        const updated = await tx.bakatMinatRespon.update({
          where: { id: existing.id },
          data: { updated_at: new Date() },
        });
        responId = updated.id;
        await tx.bakatMinatJawaban.deleteMany({ where: { respon_id: responId } });
      } else {
        const created = await tx.bakatMinatRespon.create({
          data: {
            tes_id: parsedTesId,
            siswa_id: siswaId,
          },
        });
        responId = created.id;
      }

      await tx.bakatMinatJawaban.createMany({
        data: tes.butirs.map((b) => {
          const raw = parseInt(jawabanMap?.[b.id] ?? jawabanMap?.[String(b.id)], 10);
          const skor = Number.isFinite(raw) ? Math.min(5, Math.max(1, raw)) : 3;
          return {
            respon_id: responId,
            butir_id: b.id,
            skor,
          };
        }),
      });
    });

    revalidateBakatMinatPaths();
    return { success: true, message: "Jawaban Tes Bakat Minat kamu berhasil disimpan!" };
  } catch (error) {
    console.error("Error submitStudentBakatMinat:", error);
    return { success: false, message: "Gagal menyimpan jawaban Tes Bakat Minat." };
  }
}
