import { prisma } from "@/lib/prisma";

export async function computeLegerReport(mapelId, kelasId, userId = null, userRole = null) {
  const pMapelId = parseInt(mapelId);
  const pKelasId = parseInt(kelasId);

  const [mapel, kelas, tugasListDb, siswaDiKelas] = await Promise.all([
    prisma.mapel.findUnique({ where: { id: pMapelId } }),
    prisma.kelas.findUnique({ where: { id: pKelasId } }),
    prisma.tugas.findMany({
      where: {
        rpp: {
          mapel_id: pMapelId,
          kelas_id: pKelasId,
        },
      },
      include: { rpp: true },
      orderBy: { rpp: { pertemuan_ke: "asc" } },
    }),
    prisma.siswa.findMany({
      where: { kelas_id: pKelasId },
      include: {
        pengumpulanTugas: {
          where: {
            tugas: {
              is_active: true,
              rpp: {
                mapel_id: pMapelId,
                kelas_id: pKelasId,
                is_active: true,
              },
            },
          },
        },
        kelas: true,
      },
      orderBy: { nama: "asc" },
    }),
  ]);

  const tugasList = tugasListDb.filter(
    (t) => t.rpp?.is_active !== false && t.is_active !== false
  );

  const profileFields = [
    "nisn",
    "nis",
    "nama",
    "gender",
    "email",
    "hp",
    "hp_ortu",
    "nik",
    "kk",
    "tmp_lahir",
    "tgl_lahir",
    "akta_lahir",
    "alamat",
    "foto",
  ];

  const siswaList = siswaDiKelas.map((siswa) => {
    let jumlah = 0;
    const nilaiTugas = {};

    tugasList.forEach((tugas) => {
      const pengumpulan = siswa.pengumpulanTugas.find((p) => p.tugas_id === tugas.id);
      const nilai = pengumpulan && pengumpulan.nilai !== null ? pengumpulan.nilai : 0;
      nilaiTugas[tugas.id] = nilai;
      jumlah += nilai;
    });

    const rataRata = tugasList.length > 0 ? (jumlah / tugasList.length).toFixed(2) : 0;
    const filledFields = profileFields.filter(
      (f) => siswa[f] && siswa[f].toString().trim() !== ""
    ).length;
    const profile_completeness = (filledFields / profileFields.length) * 100;

    return {
      ...siswa,
      isMe: userRole === "siswa" && siswa.id === userId,
      nilaiTugas,
      jumlah,
      rataRata: parseFloat(rataRata),
      profile_completeness,
    };
  });

  // Peringkat Kelas (descending rata-rata, lalu kelengkapan profil)
  const sortedKelas = [...siswaList].sort((a, b) => {
    if (b.rataRata !== a.rataRata) return b.rataRata - a.rataRata;
    return b.profile_completeness - a.profile_completeness;
  });

  let currentRataRata = -1;
  let currentCompleteness = -1;
  let actualRank = 0;

  sortedKelas.forEach((sk) => {
    if (sk.rataRata !== currentRataRata || sk.profile_completeness !== currentCompleteness) {
      actualRank++;
      currentRataRata = sk.rataRata;
      currentCompleteness = sk.profile_completeness;
    }
    sk.assignedRank = actualRank;
  });

  siswaList.forEach((s) => {
    const found = sortedKelas.find((sk) => sk.id === s.id);
    s.peringkatKelas = found ? found.assignedRank : "-";
  });

  return { mapel, kelas, tugasList, siswaList };
}
