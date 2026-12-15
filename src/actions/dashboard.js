"use server";

import { prisma } from "@/lib/prisma";
import { unstable_noStore as noStore } from "next/cache";
import { getSessionClient } from "@/actions/auth";
import { isStaffSession, isBkOrAdminSession } from "@/lib/session";
import { computeAkpdAnalysis, parseTargetKelas } from "@/utils/akpd-template";
import { computeBakatMinatAnalysis } from "@/utils/bakat-minat-template";
import { BK_KATEGORI_LIST, getBkKategoriMeta } from "@/utils/bk-categories";
import { getBkGuidanceScope, isTargetInBkScope } from "@/lib/bk-scope";

export async function getDashboardStats() {
  noStore();
  try {
    const session = await getSessionClient();
    let currentUser = null;
    if (isStaffSession(session)) {
      currentUser = await prisma.guru.findUnique({
        where: { id: parseInt(session.id) },
        select: { nama: true, gender: true, nip: true, role: true }
      });
    }

    const totalSiswa = await prisma.siswa.count();
    const totalKelas = await prisma.kelas.count();
    const totalMapel = await prisma.mapel.count();
    const totalRpp = await prisma.rpp.count();
    
    const totalTugas = await prisma.tugas.count({
      where: {
        is_active: true,
        rpp: { is_active: true }
      }
    });
    const totalPengumpulan = await prisma.pengumpulanTugas.count({
      where: {
        tugas: {
          is_active: true,
          rpp: { is_active: true }
        }
      }
    });
    const totalDinilai = await prisma.pengumpulanTugas.count({
      where: {
        nilai: { not: null },
        tugas: {
          is_active: true,
          rpp: { is_active: true }
        }
      }
    });
    const totalBelumDinilai = totalPengumpulan - totalDinilai;
    
    // Perkiraan total ekspektasi pengumpulan: jumlah tugas dikali jumlah siswa di kelas yang bersangkutan.
    // Atau untuk mudahnya:
    // Total Siswa Mengerjakan = DISTINCT siswa_id dari PengumpulanTugas
    const siswaMengerjakanAgg = await prisma.pengumpulanTugas.groupBy({
      by: ['siswa_id'],
      where: {
        tugas: {
          is_active: true,
          rpp: { is_active: true }
        }
      }
    });
    const totalSiswaMengerjakan = siswaMengerjakanAgg.length;
    // Siswa belum mengerjakan = Total Siswa - Siswa yang pernah ngerjain tugas (meski ini simplifikasi)
    const totalSiswaBelumMengerjakan = totalSiswa - totalSiswaMengerjakan;

    // Chart 1: Siswa per kelas
    const kelasData = await prisma.kelas.findMany({
      select: {
        nama: true,
        _count: {
          select: { siswa: true }
        }
      },
      orderBy: { nama: 'asc' }
    });

    const siswaPerKelas = kelasData.map(k => ({
      name: k.nama,
      total: k._count.siswa
    }));

    // Chart 2: RPP per mapel
    const mapelData = await prisma.mapel.findMany({
      select: {
        nama: true,
        _count: {
          select: { rpps: true }
        }
      }
    });

    const rppPerMapel = mapelData.map(m => ({
      name: m.nama,
      value: m._count.rpps
    })).filter(m => m.value > 0);

    return {
      success: true,
      data: {
        currentUser,
        totalSiswa,
        totalKelas,
        totalMapel,
        totalRpp,
        totalTugas,
        totalPengumpulan,
        totalDinilai,
        totalBelumDinilai,
        totalSiswaMengerjakan,
        totalSiswaBelumMengerjakan,
        siswaPerKelas,
        rppPerMapel
      }
    };
  } catch (error) {
    console.error("Error getDashboardStats:", error);
    return { success: false, message: error.message };
  }
}

export async function getBkDashboardStats() {
  noStore();
  try {
    const session = await getSessionClient();
    if (!isBkOrAdminSession(session)) {
      return { success: false, message: "Akses ditolak." };
    }

    const currentUser = await prisma.guru.findUnique({
      where: { id: parseInt(session.id, 10) },
      select: { nama: true, gender: true, nip: true, role: true },
    });

    const bkScope = await getBkGuidanceScope(prisma, session);
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const siswaWhere = bkScope.isScoped ? { kelas_id: { in: bkScope.kelasIds } } : undefined;
    const kelasWhere = bkScope.isScoped ? { id: { in: bkScope.kelasIds } } : undefined;
    const catatanWhere = bkScope.isScoped
      ? { OR: [{ kelas_id: { in: bkScope.kelasIds } }, { siswa: { kelas_id: { in: bkScope.kelasIds } } }] }
      : undefined;

    const [
      totalSiswa,
      totalKelas,
      allCatatan,
      activeAkpdList,
      activeBakatMinatList,
      allSiswaTarget,
    ] = await Promise.all([
      prisma.siswa.count({ where: siswaWhere }),
      prisma.kelas.count({ where: kelasWhere }),
      prisma.catatanBk.findMany({
        where: catatanWhere,
        include: {
          siswa: {
            select: {
              id: true,
              nama: true,
              kelas: { select: { nama: true } },
            },
          },
          kelas: {
            select: {
              id: true,
              nama: true,
            },
          },
        },
        orderBy: [{ tanggal: "asc" }, { created_at: "desc" }],
      }),
      prisma.akpdAngket.findMany({
        where: { is_active: true, deleted_at: null },
        include: {
          butirs: true,
          respon: { include: { jawaban: true } },
        },
        orderBy: { created_at: "desc" },
      }),
      prisma.bakatMinatTes.findMany({
        where: { is_active: true, deleted_at: null },
        include: {
          butirs: true,
          respon: { include: { jawaban: true } },
        },
        orderBy: { created_at: "desc" },
      }),
      prisma.siswa.findMany({
        where: siswaWhere,
        select: { id: true, nisn: true, nama: true, kelas_id: true, kelas: { select: { id: true, nama: true } } },
      }),
    ]);

    const latestAkpd = activeAkpdList.find((a) => isTargetInBkScope(a.target_kelas, bkScope)) || null;
    const latestBakatMinat = activeBakatMinatList.find((t) => isTargetInBkScope(t.target_kelas, bkScope)) || null;

    const totalLayanan = allCatatan.length;
    const layananBulanIni = allCatatan.filter((c) => new Date(c.tanggal) >= startOfMonth).length;
    const agendaPendingList = allCatatan.filter((c) => c.status !== "Selesai");
    const totalAgendaAktif = agendaPendingList.length;

    const totalPelanggaran = allCatatan.filter((c) => c.kategori === "Pelanggaran").length;
    const totalPrestasi = allCatatan.filter((c) => c.kategori === "Prestasi").length;
    const totalPoinPelanggaran = allCatatan
      .filter((c) => c.kategori === "Pelanggaran")
      .reduce((acc, c) => acc + (c.poin || 0), 0);

    const layananPerKategori = BK_KATEGORI_LIST.map((kat) => {
      const meta = getBkKategoriMeta(kat);
      const total = allCatatan.filter((c) => {
        if (kat === "Konseling Individu" && c.kategori === "Bimbingan / Konseling") return true;
        return c.kategori === kat;
      }).length;
      return {
        name: meta.short,
        fullName: kat,
        total,
        color: meta.color,
      };
    }).filter((item) => item.total > 0 || ["Konseling Individu", "Bimbingan Klasikal", "Pelanggaran", "Prestasi"].includes(item.fullName));

    // AKPD summary
    let akpdSummary = null;
    if (latestAkpd) {
      const targetIds = parseTargetKelas(latestAkpd.target_kelas);
      const targetSiswa = targetIds.length > 0
        ? allSiswaTarget.filter((s) => targetIds.includes(s.kelas_id))
        : allSiswaTarget;
      const targetSet = new Set(targetSiswa.map((s) => s.id));
      const filteredRespon = latestAkpd.respon.filter((r) => targetSet.has(r.siswa_id));
      const res = computeAkpdAnalysis(latestAkpd.butirs, targetSiswa, filteredRespon);
      akpdSummary = {
        judul: latestAkpd.judul,
        totalResponden: res.totalResponden,
        totalTarget: res.totalTarget,
        partisipasiPersen: res.partisipasiPersen,
        bidangStats: res.bidangStats,
      };
    }

    // Tes Bakat Minat summary
    let bakatMinatSummary = null;
    if (latestBakatMinat) {
      const targetIds = parseTargetKelas(latestBakatMinat.target_kelas);
      const targetSiswa = targetIds.length > 0
        ? allSiswaTarget.filter((s) => targetIds.includes(s.kelas_id))
        : allSiswaTarget;
      const targetSet = new Set(targetSiswa.map((s) => s.id));
      const filteredRespon = latestBakatMinat.respon.filter((r) => targetSet.has(r.siswa_id));
      const res = computeBakatMinatAnalysis(latestBakatMinat.butirs, targetSiswa, filteredRespon);
      bakatMinatSummary = {
        judul: latestBakatMinat.judul,
        totalResponden: res.totalResponden,
        totalTarget: res.totalTarget,
        partisipasiPersen: res.partisipasiPersen,
        dimensiStats: res.dimensiStats,
      };
    }

    return {
      success: true,
      data: JSON.parse(
        JSON.stringify({
          currentUser,
          totalSiswa,
          totalKelas,
          totalLayanan,
          layananBulanIni,
          totalAgendaAktif,
          totalPelanggaran,
          totalPrestasi,
          totalPoinPelanggaran,
          layananPerKategori,
          upcomingAgendas: agendaPendingList.slice(0, 5),
          akpdSummary,
          bakatMinatSummary,
        })
      ),
    };
  } catch (error) {
    console.error("Error getBkDashboardStats:", error);
    return { success: false, message: error.message };
  }
}
