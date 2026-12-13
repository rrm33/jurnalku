"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath, unstable_noStore as noStore } from "next/cache";
import { getSessionFromCookies, isBkOrAdminSession } from "@/lib/session";
import {
  AKPD_BIDANG_LIST,
  AKPD_TEMPLATE_BUTIR,
  parseTargetKelas,
  computeAkpdAnalysis,
} from "@/utils/akpd-template";

function revalidateAkpdPaths() {
  revalidatePath("/beranda-bk/asesmen");
  revalidatePath("/beranda/asesmen-bk");
  revalidatePath("/beranda-siswa/asesmen");
  revalidatePath("/beranda-siswa");
}

export async function getAkpdDashboardData() {
  noStore();
  try {
    const session = await getSessionFromCookies();
    if (!isBkOrAdminSession(session)) {
      return { success: false, message: "Akses ditolak: Hanya Guru BK dan Administrator." };
    }

    const [angkets, kelasList] = await Promise.all([
      prisma.akpdAngket.findMany({
        include: {
          guru: { select: { id: true, nama: true } },
          _count: { select: { butirs: true, respon: true } },
        },
        orderBy: [{ is_active: "desc" }, { created_at: "desc" }],
      }),
      prisma.kelas.findMany({
        select: { id: true, nama: true },
        orderBy: { nama: "asc" },
      }),
    ]);

    return {
      success: true,
      data: {
        angkets: JSON.parse(JSON.stringify(angkets)),
        kelasList: JSON.parse(JSON.stringify(kelasList)),
      },
    };
  } catch (error) {
    console.error("Error getAkpdDashboardData:", error);
    return { success: false, message: "Gagal memuat daftar angket AKPD." };
  }
}

export async function saveAkpdAngket(payload) {
  try {
    const session = await getSessionFromCookies();
    if (!isBkOrAdminSession(session)) {
      return { success: false, message: "Akses ditolak." };
    }

    const judul = (payload.judul || "").trim();
    const deskripsi = (payload.deskripsi || "").trim() || null;
    const tahun_ajaran = (payload.tahun_ajaran || "").trim() || null;
    const targetIds = Array.isArray(payload.target_kelas_ids)
      ? payload.target_kelas_ids.map((x) => parseInt(x, 10)).filter((x) => !Number.isNaN(x))
      : [];
    const target_kelas = targetIds.length > 0 ? targetIds.join(",") : null;
    const is_active = payload.is_active !== false;

    if (!judul) {
      return { success: false, message: "Judul angket AKPD wajib diisi." };
    }

    if (payload.id) {
      const updated = await prisma.akpdAngket.update({
        where: { id: parseInt(payload.id, 10) },
        data: { judul, deskripsi, tahun_ajaran, target_kelas, is_active },
      });
      revalidateAkpdPaths();
      return { success: true, message: "Angket AKPD berhasil diperbarui.", id: updated.id };
    }

    const created = await prisma.$transaction(async (tx) => {
      const angket = await tx.akpdAngket.create({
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
        await tx.akpdButir.createMany({
          data: AKPD_TEMPLATE_BUTIR.map((b) => ({
            angket_id: angket.id,
            urutan: b.urutan,
            bidang: b.bidang,
            pernyataan: b.pernyataan,
          })),
        });
      }

      return angket;
    });

    revalidateAkpdPaths();
    return {
      success: true,
      message:
        payload.withDefaultTemplate !== false
          ? "Angket AKPD berhasil dibuat beserta 32 butir template standar BK."
          : "Angket AKPD kosong berhasil dibuat.",
      id: created.id,
    };
  } catch (error) {
    console.error("Error saveAkpdAngket:", error);
    return { success: false, message: "Gagal menyimpan angket AKPD." };
  }
}

export async function toggleAkpdStatus(id, isActive) {
  try {
    const session = await getSessionFromCookies();
    if (!isBkOrAdminSession(session)) {
      return { success: false, message: "Akses ditolak." };
    }

    await prisma.akpdAngket.update({
      where: { id: parseInt(id, 10) },
      data: { is_active: Boolean(isActive) },
    });

    revalidateAkpdPaths();
    return {
      success: true,
      message: isActive ? "Angket AKPD diaktifkan." : "Angket AKPD dinonaktifkan.",
    };
  } catch (error) {
    console.error("Error toggleAkpdStatus:", error);
    return { success: false, message: "Gagal mengubah status angket." };
  }
}

export async function deleteAkpdAngket(id) {
  try {
    const session = await getSessionFromCookies();
    if (!isBkOrAdminSession(session)) {
      return { success: false, message: "Akses ditolak." };
    }

    await prisma.akpdAngket.delete({
      where: { id: parseInt(id, 10) },
    });

    revalidateAkpdPaths();
    return { success: true, message: "Angket AKPD berhasil dihapus." };
  } catch (error) {
    console.error("Error deleteAkpdAngket:", error);
    return { success: false, message: "Gagal menghapus angket AKPD." };
  }
}

export async function getAkpdDetailAndResults(angketId, filterKelasId = null) {
  noStore();
  try {
    const session = await getSessionFromCookies();
    if (!isBkOrAdminSession(session)) {
      return { success: false, message: "Akses ditolak." };
    }

    const parsedAngketId = parseInt(angketId, 10);
    if (Number.isNaN(parsedAngketId)) {
      return { success: false, message: "ID angket tidak valid." };
    }

    const angket = await prisma.akpdAngket.findUnique({
      where: { id: parsedAngketId },
      include: {
        butirs: { orderBy: [{ urutan: "asc" }, { id: "asc" }] },
      },
    });

    if (!angket) {
      return { success: false, message: "Angket AKPD tidak ditemukan." };
    }

    const targetKelasIds = parseTargetKelas(angket.target_kelas);
    const parsedFilterKelas = filterKelasId ? parseInt(filterKelasId, 10) : null;

    const siswaWhere = {};
    if (parsedFilterKelas && !Number.isNaN(parsedFilterKelas)) {
      if (targetKelasIds.length > 0 && !targetKelasIds.includes(parsedFilterKelas)) {
        siswaWhere.id = -1; // Kelas di luar sasaran angket
      } else {
        siswaWhere.kelas_id = parsedFilterKelas;
      }
    } else if (targetKelasIds.length > 0) {
      siswaWhere.kelas_id = { in: targetKelasIds };
    }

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
        ? await prisma.akpdRespon.findMany({
            where: {
              angket_id: parsedAngketId,
              siswa_id: { in: targetSiswaIds },
            },
            include: {
              jawaban: true,
            },
          })
        : [];

    const analysis = computeAkpdAnalysis(angket.butirs, targetSiswaList, responList);

    return {
      success: true,
      data: {
        angket: JSON.parse(JSON.stringify(angket)),
        analysis: JSON.parse(JSON.stringify(analysis)),
      },
    };
  } catch (error) {
    console.error("Error getAkpdDetailAndResults:", error);
    return { success: false, message: "Gagal memuat analisis AKPD." };
  }
}

export async function saveAkpdButir(payload) {
  try {
    const session = await getSessionFromCookies();
    if (!isBkOrAdminSession(session)) {
      return { success: false, message: "Akses ditolak." };
    }

    const angket_id = parseInt(payload.angket_id, 10);
    const bidang = AKPD_BIDANG_LIST.includes(payload.bidang) ? payload.bidang : "Pribadi";
    const pernyataan = (payload.pernyataan || "").trim();
    const urutan = Math.max(1, parseInt(payload.urutan, 10) || 1);

    if (Number.isNaN(angket_id) || !pernyataan) {
      return { success: false, message: "Pernyataan butir AKPD wajib diisi." };
    }

    if (payload.id) {
      await prisma.akpdButir.update({
        where: { id: parseInt(payload.id, 10) },
        data: { bidang, pernyataan, urutan },
      });
    } else {
      await prisma.akpdButir.create({
        data: { angket_id, bidang, pernyataan, urutan },
      });
    }

    revalidateAkpdPaths();
    return { success: true, message: payload.id ? "Butir AKPD diperbarui." : "Butir AKPD ditambahkan." };
  } catch (error) {
    console.error("Error saveAkpdButir:", error);
    return { success: false, message: "Gagal menyimpan butir AKPD." };
  }
}

export async function deleteAkpdButir(id) {
  try {
    const session = await getSessionFromCookies();
    if (!isBkOrAdminSession(session)) {
      return { success: false, message: "Akses ditolak." };
    }

    await prisma.akpdButir.delete({
      where: { id: parseInt(id, 10) },
    });

    revalidateAkpdPaths();
    return { success: true, message: "Butir AKPD dihapus." };
  } catch (error) {
    console.error("Error deleteAkpdButir:", error);
    return { success: false, message: "Gagal menghapus butir AKPD." };
  }
}

export async function seedAkpdTemplateButir(angketId) {
  try {
    const session = await getSessionFromCookies();
    if (!isBkOrAdminSession(session)) {
      return { success: false, message: "Akses ditolak." };
    }

    const parsedId = parseInt(angketId, 10);
    if (Number.isNaN(parsedId)) {
      return { success: false, message: "Angket tidak valid." };
    }

    const existingCount = await prisma.akpdButir.count({ where: { angket_id: parsedId } });
    await prisma.akpdButir.createMany({
      data: AKPD_TEMPLATE_BUTIR.map((b, idx) => ({
        angket_id: parsedId,
        urutan: existingCount + idx + 1,
        bidang: b.bidang,
        pernyataan: b.pernyataan,
      })),
    });

    revalidateAkpdPaths();
    return { success: true, message: "32 butir AKPD standar berhasil ditambahkan ke angket ini." };
  } catch (error) {
    console.error("Error seedAkpdTemplateButir:", error);
    return { success: false, message: "Gagal memuat template AKPD." };
  }
}

// =======================
// AKPD UNTUK SISWA
// =======================

export async function getActiveAkpdCountSiswa() {
  noStore();
  try {
    const session = await getSessionFromCookies();
    if (!session || session.role !== "siswa") return 0;

    const siswa = await prisma.siswa.findUnique({
      where: { id: parseInt(session.id, 10) },
      select: { id: true, kelas_id: true },
    });
    if (!siswa) return 0;

    const [activeAngkets, submittedRespon] = await Promise.all([
      prisma.akpdAngket.findMany({
        where: { is_active: true },
        select: { id: true, target_kelas: true },
      }),
      prisma.akpdRespon.findMany({
        where: { siswa_id: siswa.id },
        select: { angket_id: true },
      }),
    ]);

    const submittedSet = new Set(submittedRespon.map((r) => r.angket_id));
    let pending = 0;

    for (const angket of activeAngkets) {
      const targetIds = parseTargetKelas(angket.target_kelas);
      const isTargeted = targetIds.length === 0 || targetIds.includes(siswa.kelas_id);
      if (isTargeted && !submittedSet.has(angket.id)) {
        pending += 1;
      }
    }

    return pending;
  } catch {
    return 0;
  }
}

export async function getStudentAkpdList() {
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

    const [angkets, respons] = await Promise.all([
      prisma.akpdAngket.findMany({
        where: { is_active: true },
        include: {
          guru: { select: { nama: true } },
          butirs: { orderBy: [{ urutan: "asc" }, { id: "asc" }] },
        },
        orderBy: { created_at: "desc" },
      }),
      prisma.akpdRespon.findMany({
        where: { siswa_id: siswa.id },
        include: { jawaban: true },
      }),
    ]);

    const responMap = new Map(respons.map((r) => [r.angket_id, r]));
    const targetedAngkets = angkets
      .filter((a) => {
        const targetIds = parseTargetKelas(a.target_kelas);
        return targetIds.length === 0 || targetIds.includes(siswa.kelas_id);
      })
      .map((a) => ({
        ...a,
        myRespon: responMap.get(a.id) || null,
      }));

    return {
      success: true,
      data: {
        siswa: JSON.parse(JSON.stringify(siswa)),
        angkets: JSON.parse(JSON.stringify(targetedAngkets)),
      },
    };
  } catch (error) {
    console.error("Error getStudentAkpdList:", error);
    return { success: false, message: "Gagal memuat angket AKPD." };
  }
}

export async function submitStudentAkpd(angketId, jawabanMap) {
  try {
    const session = await getSessionFromCookies();
    if (!session || session.role !== "siswa") {
      return { success: false, message: "Sesi siswa tidak valid." };
    }

    const siswaId = parseInt(session.id, 10);
    const parsedAngketId = parseInt(angketId, 10);
    if (Number.isNaN(parsedAngketId)) {
      return { success: false, message: "Angket tidak valid." };
    }

    const angket = await prisma.akpdAngket.findUnique({
      where: { id: parsedAngketId },
      include: { butirs: { select: { id: true } } },
    });

    if (!angket || !angket.is_active) {
      return { success: false, message: "Angket AKPD sudah ditutup atau tidak ditemukan." };
    }

    if (angket.butirs.length === 0) {
      return { success: false, message: "Angket ini belum memiliki butir pertanyaan." };
    }

    await prisma.$transaction(async (tx) => {
      const existing = await tx.akpdRespon.findUnique({
        where: {
          angket_id_siswa_id: {
            angket_id: parsedAngketId,
            siswa_id: siswaId,
          },
        },
      });

      let responId;
      if (existing) {
        const updated = await tx.akpdRespon.update({
          where: { id: existing.id },
          data: { updated_at: new Date() },
        });
        responId = updated.id;
        await tx.akpdJawaban.deleteMany({ where: { respon_id: responId } });
      } else {
        const created = await tx.akpdRespon.create({
          data: {
            angket_id: parsedAngketId,
            siswa_id: siswaId,
          },
        });
        responId = created.id;
      }

      await tx.akpdJawaban.createMany({
        data: angket.butirs.map((b) => ({
          respon_id: responId,
          butir_id: b.id,
          ya: Boolean(jawabanMap?.[b.id] ?? jawabanMap?.[String(b.id)]),
        })),
      });
    });

    revalidateAkpdPaths();
    return { success: true, message: "Terima kasih! Jawaban AKPD kamu berhasil disimpan." };
  } catch (error) {
    console.error("Error submitStudentAkpd:", error);
    return { success: false, message: "Gagal menyimpan jawaban AKPD." };
  }
}
