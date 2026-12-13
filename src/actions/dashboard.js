"use server";

import { prisma } from "@/lib/prisma";
import { unstable_noStore as noStore } from "next/cache";
import { getSessionClient } from "@/actions/auth";
import { isStaffSession, isBkOrAdminSession } from "@/lib/session";
import { computeAkpdAnalysis, parseTargetKelas } from "@/utils/akpd-template";
import { computeBakatMinatAnalysis } from "@/utils/bakat-minat-template";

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

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const [
      totalSiswa,
      totalKelas,
      allCatatan,
      latestAkpd,
      latestBakatMinat,
      allSiswaTarget,
    ] = await Promise.all([
      prisma.siswa.count(),
      prisma.kelas.count(),
      prisma.catatanBk.findMany({
        include: {
          siswa: {
            select: {
              id: true,
              nama: true,
              kelas: { select: { nama: true } },
            },
          },
        },
        orderBy: [{ tanggal: "asc" }, { created_at: "desc" }],
      }),
      prisma.akpdAngket.findFirst({
        where: { is_active: true },
        include: {
          butirs: true,
          respon: { include: { jawaban: true } },
        },
        orderBy: { created_at: "desc" },
      }),
      prisma.bakatMinatTes.findFirst({
        where: { is_active: true },
        include: {
          butirs: true,
          respon: { include: { jawaban: true } },
        },
        orderBy: { created_at: "desc" },
      }),
      prisma.siswa.findMany({
        select: { id: true, nisn: true, nama: true, kelas_id: true, kelas: { select: { id: true, nama: true } } },
      }),
    ]);

    const totalLayanan = allCatatan.length;
    const layananBulanIni = allCatatan.filter((c) => new Date(c.tanggal) >= startOfMonth).length;
    const agendaPendingList = allCatatan.filter((c) => c.status !== "Selesai");
    const totalAgendaAktif = agendaPendingList.length;

    const totalPelanggaran = allCatatan.filter((c) => c.kategori === "Pelanggaran").length;
    const totalPrestasi = allCatatan.filter((c) => c.kategori === "Prestasi").length;
    const totalPoinPelanggaran = allCatatan
      .filter((c) => c.kategori === "Pelanggaran")
      .reduce((acc, c) => acc + (c.poin || 0), 0);

    const kategoriOrder = [
      "Bimbingan / Konseling",
      "Pelanggaran",
      "Prestasi",
      "Home Visit",
      "Pemanggilan Orang Tua",
      "Lainnya",
    ];
    const kategoriColors = {
      "Bimbingan / Konseling": "#0d9488",
      "Pelanggaran": "#e11d48",
      "Prestasi": "#10b981",
      "Home Visit": "#8b5cf6",
      "Pemanggilan Orang Tua": "#f59e0b",
      "Lainnya": "#64748b",
    };
    const kategoriShort = {
      "Bimbingan / Konseling": "Konseling",
      "Pelanggaran": "Pelanggaran",
      "Prestasi": "Prestasi",
      "Home Visit": "Home Visit",
      "Pemanggilan Orang Tua": "Panggil Ortu",
      "Lainnya": "Lainnya",
    };

    const layananPerKategori = kategoriOrder.map((kat) => ({
      name: kategoriShort[kat],
      fullName: kat,
      total: allCatatan.filter((c) => c.kategori === kat).length,
      color: kategoriColors[kat],
    }));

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
