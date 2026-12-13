export const AKPD_BIDANG_LIST = ["Pribadi", "Sosial", "Belajar", "Karier"];

export const AKPD_TEMPLATE_BUTIR = [
  // Bidang Pribadi (1-8)
  { urutan: 1, bidang: "Pribadi", pernyataan: "Saya belum terbiasa bersikap jujur, disiplin, dan bertanggung jawab dalam kehidupan sehari-hari." },
  { urutan: 2, bidang: "Pribadi", pernyataan: "Saya sering merasa cemas, gelisah, atau mudah marah ketika menghadapi masalah." },
  { urutan: 3, bidang: "Pribadi", pernyataan: "Saya masih kurang percaya diri tampil di depan umum atau mengemukakan pendapat." },
  { urutan: 4, bidang: "Pribadi", pernyataan: "Saya belum mampu mengatur waktu penggunaan gawai/HP dan media sosial dengan bijak." },
  { urutan: 5, bidang: "Pribadi", pernyataan: "Saya belum mengenal potensi, bakat, kelebihan, dan kekurangan diri sendiri secara utuh." },
  { urutan: 6, bidang: "Pribadi", pernyataan: "Saya merasa perlu meningkatkan kedisiplinan dalam beribadah dan menjaga kesehatan fisik/mental." },
  { urutan: 7, bidang: "Pribadi", pernyataan: "Saya sering ragu dan kesulitan mengambil keputusan penting bagi diri sendiri." },
  { urutan: 8, bidang: "Pribadi", pernyataan: "Saya memiliki masalah pribadi atau keluarga yang mengganggu ketenangan pikiran saya." },

  // Bidang Sosial (9-16)
  { urutan: 9, bidang: "Sosial", pernyataan: "Saya mengalami kesulitan beradaptasi atau memulai pertemanan baru di lingkungan sekolah." },
  { urutan: 10, bidang: "Sosial", pernyataan: "Saya merasa kurang nyaman berkomunikasi atau bekerja sama dalam kelompok." },
  { urutan: 11, bidang: "Sosial", pernyataan: "Saya pernah atau sedang merasa dikucilkan, diejek, atau mengalami perundungan (bullying)." },
  { urutan: 12, bidang: "Sosial", pernyataan: "Saya sulit menolak ajakan teman yang mengarah pada kebiasaan kurang baik." },
  { urutan: 13, bidang: "Sosial", pernyataan: "Saya sering mengalami perbedaan pendapat atau konflik dengan teman sebaya." },
  { urutan: 14, bidang: "Sosial", pernyataan: "Saya merasa komunikasi dan keharmonisan dengan orang tua di rumah perlu diperbaiki." },
  { urutan: 15, bidang: "Sosial", pernyataan: "Saya perlu memahami etika pergaulan dan bermedia sosial yang aman dan santun." },
  { urutan: 16, bidang: "Sosial", pernyataan: "Saya ingin belajar cara menyikapi lawan jenis dan menjaga batasan pergaulan yang sehat." },

  // Bidang Belajar (17-24)
  { urutan: 17, bidang: "Belajar", pernyataan: "Saya belum memiliki jadwal dan cara belajar yang teratur serta efektif di rumah." },
  { urutan: 18, bidang: "Belajar", pernyataan: "Saya sering menunda-nunda mengerjakan tugas sekolah hingga mendekati batas waktu." },
  { urutan: 19, bidang: "Belajar", pernyataan: "Saya sulit berkonsentrasi dan mudah merasa bosan saat mengikuti pelajaran di kelas." },
  { urutan: 20, bidang: "Belajar", pernyataan: "Saya merasa tertinggal atau kesulitan memahami beberapa mata pelajaran tertentu." },
  { urutan: 21, bidang: "Belajar", pernyataan: "Saya merasa cemas atau kurang siap dalam menghadapi ulangan dan ujian sekolah." },
  { urutan: 22, bidang: "Belajar", pernyataan: "Motivasi dan semangat belajar saya belakangan ini sedang menurun." },
  { urutan: 23, bidang: "Belajar", pernyataan: "Saya belum mengetahui gaya belajar (visual, auditori, kinestetik) yang cocok untuk saya." },
  { urutan: 24, bidang: "Belajar", pernyataan: "Fasilitas atau suasana belajar di rumah kurang mendukung konsentrasi belajar saya." },

  // Bidang Karier (25-32)
  { urutan: 25, bidang: "Karier", pernyataan: "Saya belum memiliki gambaran yang jelas mengenai cita-cita atau rencana setelah lulus sekolah." },
  { urutan: 26, bidang: "Karier", pernyataan: "Saya membutuhkan informasi lebih banyak tentang pilihan perguruan tinggi, jurusan kuliah, dan beasiswa." },
  { urutan: 27, bidang: "Karier", pernyataan: "Saya membutuhkan bimbingan tentang dunia kerja, kesiapan PKL/magang, atau peluang wirausaha." },
  { urutan: 28, bidang: "Karier", pernyataan: "Saya masih ragu apakah jurusan/program keahlian saya saat ini sudah sesuai dengan minat saya." },
  { urutan: 29, bidang: "Karier", pernyataan: "Saya belum tahu cara menyusun CV, portofolio, atau mempersiapkan wawancara kerja." },
  { urutan: 30, bidang: "Karier", pernyataan: "Keinginan masa depan saya berbeda dengan harapan atau pilihan orang tua." },
  { urutan: 31, bidang: "Karier", pernyataan: "Saya ingin mengetahui keterampilan khusus yang dibutuhkan industri kerja saat ini." },
  { urutan: 32, bidang: "Karier", pernyataan: "Saya merasa khawatir tidak mampu bersaing di dunia kerja atau seleksi masuk perguruan tinggi." },
];

export function getRekomendasiLayananAkpd(persentase) {
  if (persentase >= 50) {
    return {
      label: "Layanan Klasikal",
      level: "Tinggi",
      badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
    };
  }
  if (persentase >= 25) {
    return {
      label: "Bimbingan Kelompok",
      level: "Sedang",
      badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
    };
  }
  if (persentase > 0) {
    return {
      label: "Konseling Individual",
      level: "Rendah",
      badgeClass: "bg-teal-50 text-teal-700 border-teal-200",
    };
  }
  return {
    label: "Belum Ada Kebutuhan",
    level: "Nol",
    badgeClass: "bg-slate-50 text-slate-500 border-slate-200",
  };
}

export function parseTargetKelas(targetKelasStr) {
  if (!targetKelasStr || !String(targetKelasStr).trim()) return [];
  return String(targetKelasStr)
    .split(",")
    .map((s) => parseInt(s.trim(), 10))
    .filter((id) => !Number.isNaN(id));
}

export function computeAkpdAnalysis(butirs = [], targetSiswaList = [], responList = []) {
  const responBySiswa = new Map();
  for (const r of responList) {
    responBySiswa.set(r.siswa_id, r);
  }

  const totalTarget = targetSiswaList.length;
  const totalResponden = responList.length;
  const partisipasiPersen = totalTarget > 0 ? Math.round((totalResponden / totalTarget) * 100) : 0;

  // Hitung per butir
  const butirYaCounts = new Map();
  for (const b of butirs) butirYaCounts.set(b.id, 0);

  for (const r of responList) {
    for (const j of r.jawaban || []) {
      if (j.ya) {
        butirYaCounts.set(j.butir_id, (butirYaCounts.get(j.butir_id) || 0) + 1);
      }
    }
  }

  const butirStats = butirs.map((b) => {
    const yaCount = butirYaCounts.get(b.id) || 0;
    const persen = totalResponden > 0 ? Math.round((yaCount / totalResponden) * 100) : 0;
    const rekomendasi = getRekomendasiLayananAkpd(persen);
    return {
      id: b.id,
      urutan: b.urutan,
      bidang: b.bidang,
      pernyataan: b.pernyataan,
      yaCount,
      persen,
      rekomendasi,
    };
  });

  const prioritasButir = [...butirStats].sort((a, b) => b.persen - a.persen || a.urutan - b.urutan);

  // Hitung per bidang (Pribadi, Sosial, Belajar, Karier)
  const bidangStats = AKPD_BIDANG_LIST.map((bidang) => {
    const items = butirStats.filter((b) => b.bidang === bidang);
    const totalPossible = items.length * totalResponden;
    const totalYa = items.reduce((acc, item) => acc + item.yaCount, 0);
    const persen = totalPossible > 0 ? Math.round((totalYa / totalPossible) * 100) : 0;
    return {
      bidang,
      jumlahButir: items.length,
      totalYa,
      persen,
    };
  });

  // Ringkasan per siswa
  const butirMap = new Map(butirs.map((b) => [b.id, b]));
  const respondenSiswa = [];
  const belumMengisiSiswa = [];

  for (const s of targetSiswaList) {
    const resp = responBySiswa.get(s.id);
    if (!resp) {
      belumMengisiSiswa.push(s);
      continue;
    }

    const perBidang = { Pribadi: 0, Sosial: 0, Belajar: 0, Karier: 0 };
    const yaButirIds = [];
    for (const j of resp.jawaban || []) {
      if (j.ya) {
        yaButirIds.push(j.butir_id);
        const b = butirMap.get(j.butir_id);
        if (b && perBidang[b.bidang] !== undefined) {
          perBidang[b.bidang] += 1;
        }
      }
    }

    respondenSiswa.push({
      siswa: s,
      submitted_at: resp.submitted_at,
      updated_at: resp.updated_at,
      totalYa: yaButirIds.length,
      totalButir: butirs.length,
      perBidang,
      yaButirIds,
    });
  }

  respondenSiswa.sort((a, b) => b.totalYa - a.totalYa || a.siswa.nama.localeCompare(b.siswa.nama));

  return {
    totalTarget,
    totalResponden,
    belumMengisiCount: belumMengisiSiswa.length,
    partisipasiPersen,
    bidangStats,
    butirStats,
    prioritasButir,
    respondenSiswa,
    belumMengisiSiswa,
  };
}
