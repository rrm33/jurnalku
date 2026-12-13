import { parseTargetKelas } from "./akpd-template.js";

export const RIASEC_DIMENSI_LIST = ["R", "I", "A", "S", "E", "C"];

export const LIKERT_BAKAT_MINAT = [
  { value: 1, short: "STS", label: "Sangat Tidak Sesuai" },
  { value: 2, short: "TS", label: "Tidak Sesuai" },
  { value: 3, short: "N", label: "Netral" },
  { value: 4, short: "S", label: "Sesuai" },
  { value: 5, short: "SS", label: "Sangat Sesuai" },
];

export const RIASEC_META = {
  R: {
    code: "R",
    nama: "Realistic (Praktis & Teknis)",
    singkat: "Realistic",
    color: "#0d9488",
    badgeClass: "bg-teal-50 text-teal-700 border-teal-200",
    deskripsi: "Menyukai aktivitas praktik langsung, mengoperasikan alat, mesin, perangkat keras, teknologi terapan, atau kegiatan lapangan.",
    jurusan: "Teknik Mesin, Teknik Elektro, Teknik Komputer & Jaringan (TKJ/RPL), Arsitektur, Agribisnis, Olahraga",
    profesi: "Teknisi Jaringan/Hardware, Engineer Lapangan, Mekanik Ahli, Surveyor, Chef, Atlet / Pelatih",
  },
  I: {
    code: "I",
    nama: "Investigative (Analitis & Sains)",
    singkat: "Investigative",
    color: "#6366f1",
    badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
    deskripsi: "Suka berpikir kritis, meneliti, memecahkan teka-teki logika, analisis data, sains, serta pengembangan perangkat lunak.",
    jurusan: "Informatika / Ilmu Komputer, Kedokteran, Farmasi, Matematika, Statistika, Fisika, Bioteknologi",
    profesi: "Software Developer, Data Analyst, Dokter, Peneliti / Ilmuwan, Apoteker, Cyber Security",
  },
  A: {
    code: "A",
    nama: "Artistic (Kreatif & Seni)",
    singkat: "Artistic",
    color: "#ec4899",
    badgeClass: "bg-pink-50 text-pink-700 border-pink-200",
    deskripsi: "Memiliki imajinasi kuat, menyukai kebebasan berkarya, estetika visual, desain, musik, penulisan kreatif, atau media digital.",
    jurusan: "Desain Komunikasi Visual (DKV), Seni Rupa, Desain Interior, Perfilman / Multimedia, Sastra, Arsitektur",
    profesi: "UI/UX Designer, Graphic Designer, Content Creator, Video Editor, Ilustrator, Penulis / Jurnalis",
  },
  S: {
    code: "S",
    nama: "Social (Sosial & Pelayanan)",
    singkat: "Social",
    color: "#10b981",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
    deskripsi: "Senang berinteraksi dengan banyak orang, empati tinggi, suka membantu, mengajar, membimbing, dan bekerja sama dalam tim.",
    jurusan: "Psikologi, Pendidikan / Keguruan, Ilmu Keperawatan, Kebidanan, Ilmu Komunikasi, Pekerjaan Sosial",
    profesi: "Guru / Dosen, Psikolog / Konselor, Perawat, HRD / Rekruter, Public Relations, Aktivis Sosial",
  },
  E: {
    code: "E",
    nama: "Enterprising (Kepemimpinan & Bisnis)",
    singkat: "Enterprising",
    color: "#f59e0b",
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
    deskripsi: "Berani mengambil inisiatif, percaya diri berbicara di depan umum, suka memimpin, bernegosiasi, dan membangun usaha.",
    jurusan: "Manajemen Bisnis, Kewirausahaan, Ilmu Hukum, Pemasaran Digital, Hubungan Internasional, Ilmu Politik",
    profesi: "Entrepreneur / Pengusaha, Manajer Proyek, Digital Marketer, Pengacara, Konsultan Bisnis, MC / Presenter",
  },
  C: {
    code: "C",
    nama: "Conventional (Terstruktur & Administrasi)",
    singkat: "Conventional",
    color: "#3b82f6",
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
    deskripsi: "Teliti terhadap detail, menyukai keteraturan, terampil mengelola angka, dokumen, jadwal, serta prosedur kerja yang jelas.",
    jurusan: "Akuntansi, Administrasi Perkantoran, Perbankan Syariah/Keuangan, Sistem Informasi Manajemen, Perpajakan",
    profesi: "Akuntan, Auditor, Staf Administrasi / Sekretaris, Analis Keuangan, Teller / Pegawai Bank, Operator Sistem",
  },
};

export const BAKAT_MINAT_TEMPLATE_BUTIR = [
  // Realistic (1-5)
  { urutan: 1, dimensi: "R", pernyataan: "Saya senang membongkar, merakit, atau memperbaiki peralatan elektronik, komputer, maupun mesin." },
  { urutan: 2, dimensi: "R", pernyataan: "Saya lebih cepat paham jika belajar lewat praktik langsung daripada hanya membaca teori." },
  { urutan: 3, dimensi: "R", pernyataan: "Saya menyukai kegiatan fisik di luar ruangan, olahraga, atau pekerjaan teknis lapangan." },
  { urutan: 4, dimensi: "R", pernyataan: "Saya tertarik mempelajari cara kerja alat-alat teknologi, jaringan, atau otomotif." },
  { urutan: 5, dimensi: "R", pernyataan: "Saya terampil menggunakan perkakas, alat ukur, atau membuat kerajinan/produk nyata." },

  // Investigative (6-10)
  { urutan: 6, dimensi: "I", pernyataan: "Saya senang memecahkan soal logika, teka-teki matematika, atau tantangan coding/algoritma." },
  { urutan: 7, dimensi: "I", pernyataan: "Saya sering mencari tahu penyebab ilmiah atau alasan mendalam di balik suatu peristiwa." },
  { urutan: 8, dimensi: "I", pernyataan: "Saya tertarik melakukan riset, eksperimen, atau menganalisis data dan grafik." },
  { urutan: 9, dimensi: "I", pernyataan: "Saya betah membaca atau menelusuri informasi mendalam tentang sains, kesehatan, atau teknologi." },
  { urutan: 10, dimensi: "I", pernyataan: "Saya suka merancang solusi sistematis atas masalah yang rumit." },

  // Artistic (11-15)
  { urutan: 11, dimensi: "A", pernyataan: "Saya senang menggambar, mendesain poster/tampilan visual, atau memadukan warna." },
  { urutan: 12, dimensi: "A", pernyataan: "Saya tertarik pada dunia fotografi, editing video, animasi, atau produksi konten kreatif." },
  { urutan: 13, dimensi: "A", pernyataan: "Saya suka menulis cerita, puisi, naskah, atau mengekspresikan ide secara unik." },
  { urutan: 14, dimensi: "A", pernyataan: "Saya memiliki minat di bidang musik, seni peran, tari, atau seni rupa." },
  { urutan: 15, dimensi: "A", pernyataan: "Saya lebih menyukai tugas yang memberi kebebasan berkreasi tanpa aturan yang terlalu kaku." },

  // Social (16-20)
  { urutan: 16, dimensi: "S", pernyataan: "Saya senang membantu teman yang mengalami kesulitan belajar maupun masalah pribadi." },
  { urutan: 17, dimensi: "S", pernyataan: "Saya mudah berempati dan peka terhadap perasaan orang-orang di sekitar saya." },
  { urutan: 18, dimensi: "S", pernyataan: "Saya menikmati kegiatan mengajar, menjelaskan materi ke teman, atau kerja sosial/relawan." },
  { urutan: 19, dimensi: "S", pernyataan: "Saya merasa berenergi ketika bekerja sama dalam tim dan berdiskusi dengan banyak orang." },
  { urutan: 20, dimensi: "S", pernyataan: "Saya tertarik dengan bidang pelayanan kesehatan, konseling, atau pendidikan." },

  // Enterprising (21-25)
  { urutan: 21, dimensi: "E", pernyataan: "Saya percaya diri saat berbicara di depan kelas, presentasi, atau memengaruhi pendapat orang." },
  { urutan: 22, dimensi: "E", pernyataan: "Saya suka menjadi ketua kelompok, koordinator acara, atau aktif di organisasi sekolah." },
  { urutan: 23, dimensi: "E", pernyataan: "Saya tertarik mencoba peluang bisnis, jualan online, atau merintis usaha mandiri." },
  { urutan: 24, dimensi: "E", pernyataan: "Saya berani mengambil keputusan, suka tantangan target, dan berjiwa kompetitif secara sehat." },
  { urutan: 25, dimensi: "E", pernyataan: "Saya pandai bernegosiasi dan meyakinkan orang lain terhadap ide saya." },

  // Conventional (26-30)
  { urutan: 26, dimensi: "C", pernyataan: "Saya suka mencatat, menyusun file, jadwal, atau merapikan data secara teratur." },
  { urutan: 27, dimensi: "C", pernyataan: "Saya teliti dan sabar ketika memeriksa angka, tabel spreadsheet, atau laporan keuangan." },
  { urutan: 28, dimensi: "C", pernyataan: "Saya lebih nyaman bekerja dengan panduan, langkah kerja, dan aturan yang jelas." },
  { urutan: 29, dimensi: "C", pernyataan: "Saya tertarik mengelola administrasi kelas, bendahara, atau pembukuan kegiatan." },
  { urutan: 30, dimensi: "C", pernyataan: "Saya selalu berusaha menyelesaikan pekerjaan sesuai urutan, rapi, dan tepat waktu." },
];

export { parseTargetKelas };

export function computeSingleStudentRiasec(butirs = [], jawabanList = []) {
  const scoreSums = { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 };
  const maxSums = { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 };
  const jawMap = new Map(jawabanList.map((j) => [j.butir_id, j.skor]));

  for (const b of butirs) {
    if (!RIASEC_DIMENSI_LIST.includes(b.dimensi)) continue;
    maxSums[b.dimensi] += 5;
    const skor = jawMap.get(b.id);
    if (typeof skor === "number") {
      scoreSums[b.dimensi] += skor;
    }
  }

  const dimensiScores = RIASEC_DIMENSI_LIST.map((code) => {
    const max = maxSums[code];
    const total = scoreSums[code];
    const persen = max > 0 ? Math.round((total / max) * 100) : 0;
    return {
      code,
      nama: RIASEC_META[code].singkat,
      fullName: RIASEC_META[code].nama,
      skor: total,
      maxSkor: max,
      persen,
    };
  });

  const sorted = [...dimensiScores].sort((a, b) => b.persen - a.persen || b.skor - a.skor);
  const top3 = sorted.slice(0, 3);
  const hollandCode = top3.map((d) => d.code).join("-");
  const dominant = sorted[0] || dimensiScores[0];

  return {
    dimensiScores,
    sorted,
    hollandCode,
    dominant,
    dominantMeta: RIASEC_META[dominant?.code || "R"],
  };
}

export function computeBakatMinatAnalysis(butirs = [], targetSiswaList = [], responList = []) {
  const responBySiswa = new Map(responList.map((r) => [r.siswa_id, r]));

  const totalTarget = targetSiswaList.length;
  const totalResponden = responList.length;
  const partisipasiPersen = totalTarget > 0 ? Math.round((totalResponden / totalTarget) * 100) : 0;

  const respondenSiswa = [];
  const belumMengisiSiswa = [];
  const dominantCounts = { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 };
  const aggregatePersenSums = { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 };

  for (const s of targetSiswaList) {
    const resp = responBySiswa.get(s.id);
    if (!resp) {
      belumMengisiSiswa.push(s);
      continue;
    }

    const profile = computeSingleStudentRiasec(butirs, resp.jawaban || []);
    const domCode = profile.dominant?.code || "R";
    dominantCounts[domCode] = (dominantCounts[domCode] || 0) + 1;

    for (const d of profile.dimensiScores) {
      aggregatePersenSums[d.code] += d.persen;
    }

    respondenSiswa.push({
      siswa: s,
      submitted_at: resp.submitted_at,
      updated_at: resp.updated_at,
      hollandCode: profile.hollandCode,
      dominantCode: domCode,
      dominantNama: profile.dominantMeta.singkat,
      rekomendasiJurusan: profile.dominantMeta.jurusan,
      rekomendasiProfesi: profile.dominantMeta.profesi,
      dimensiScores: profile.dimensiScores,
      sorted: profile.sorted,
    });
  }

  const dimensiStats = RIASEC_DIMENSI_LIST.map((code) => ({
    code,
    nama: RIASEC_META[code].singkat,
    fullName: RIASEC_META[code].nama,
    rataPersen: totalResponden > 0 ? Math.round(aggregatePersenSums[code] / totalResponden) : 0,
    jumlahDominan: dominantCounts[code] || 0,
    color: RIASEC_META[code].color,
  }));

  respondenSiswa.sort((a, b) => a.siswa.nama.localeCompare(b.siswa.nama));

  return {
    totalTarget,
    totalResponden,
    belumMengisiCount: belumMengisiSiswa.length,
    partisipasiPersen,
    dimensiStats,
    respondenSiswa,
    belumMengisiSiswa,
  };
}
