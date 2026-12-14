export const BK_KATEGORI_LIST = [
  "Konseling Individu",
  "Konseling Kelompok",
  "Bimbingan Klasikal",
  "Bimbingan Kelompok",
  "Konsultasi",
  "Home Visit",
  "Pemanggilan Orang Tua",
  "Pelanggaran",
  "Prestasi",
  "Lainnya",
];

export const BK_STATUS_LIST = ["Dijadwalkan", "Proses", "Perlu Tindak Lanjut", "Selesai"];

export const BK_BIDANG_LAYANAN_LIST = ["PRIBADI", "SOSIAL", "BELAJAR", "KARIER"];

export const BK_KATEGORI_META = {
  "Konseling Individu": {
    badge: "bg-teal-50 text-teal-700 border-teal-200",
    border: "border-l-teal-500",
    color: "#0d9488",
    short: "Konseling Ind.",
  },
  "Konseling Kelompok": {
    badge: "bg-cyan-50 text-cyan-700 border-cyan-200",
    border: "border-l-cyan-500",
    color: "#0891b2",
    short: "Konseling Kel.",
  },
  "Bimbingan Klasikal": {
    badge: "bg-indigo-50 text-indigo-700 border-indigo-200",
    border: "border-l-indigo-500",
    color: "#4f46e5",
    short: "Bimb. Klasikal",
  },
  "Bimbingan Kelompok": {
    badge: "bg-sky-50 text-sky-700 border-sky-200",
    border: "border-l-sky-500",
    color: "#0284c7",
    short: "Bimb. Kelompok",
  },
  "Konsultasi": {
    badge: "bg-violet-50 text-violet-700 border-violet-200",
    border: "border-l-violet-500",
    color: "#7c3aed",
    short: "Konsultasi",
  },
  "Home Visit": {
    badge: "bg-purple-50 text-purple-700 border-purple-200",
    border: "border-l-purple-500",
    color: "#9333ea",
    short: "Home Visit",
  },
  "Pemanggilan Orang Tua": {
    badge: "bg-amber-50 text-amber-700 border-amber-200",
    border: "border-l-amber-500",
    color: "#f59e0b",
    short: "Panggil Ortu",
  },
  "Pelanggaran": {
    badge: "bg-rose-50 text-rose-700 border-rose-200",
    border: "border-l-rose-500",
    color: "#e11d48",
    short: "Pelanggaran",
  },
  "Prestasi": {
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
    border: "border-l-emerald-500",
    color: "#10b981",
    short: "Prestasi",
  },
  "Lainnya": {
    badge: "bg-slate-100 text-slate-700 border-slate-200",
    border: "border-l-slate-400",
    color: "#64748b",
    short: "Lainnya",
  },
  // Kompatibilitas catatan lama sebelum kategori dipecah
  "Bimbingan / Konseling": {
    badge: "bg-teal-50 text-teal-700 border-teal-200",
    border: "border-l-teal-500",
    color: "#0d9488",
    short: "Konseling",
  },
};

export function getBkKategoriMeta(kategori) {
  return BK_KATEGORI_META[kategori] || BK_KATEGORI_META["Lainnya"];
}

/** Memecah string ID kelas sasaran (mis. "1,2,3") menjadi array number valid. */
export function parseTargetKelasIds(targetKelasStr) {
  if (!targetKelasStr) return [];
  return String(targetKelasStr)
    .split(",")
    .map((x) => parseInt(x.trim(), 10))
    .filter((x) => !Number.isNaN(x));
}

/** Mengembalikan daftar kelas sasaran yang sesuai dari kelasList (atau seluruh kelasList jika sasaran kosong). */
export function getTargetKelasList(targetKelasStr, kelasList = []) {
  const ids = parseTargetKelasIds(targetKelasStr);
  if (ids.length === 0) return kelasList;
  const idSet = new Set(ids);
  return kelasList.filter((k) => idSet.has(k.id));
}

/** Menghasilkan ringkasan teks kelas sasaran untuk dropdown option atau label ringkas. */
export function formatTargetKelasText(targetKelasStr, kelasList = [], maxNames = 3) {
  const ids = parseTargetKelasIds(targetKelasStr);
  if (ids.length === 0) return "Semua Kelas";
  const matched = getTargetKelasList(targetKelasStr, kelasList).map((k) => k.nama);
  if (matched.length === 0) return "Semua Kelas";
  if (matched.length <= maxNames) return matched.join(", ");
  return `${matched.slice(0, maxNames).join(", ")} (+${matched.length - maxNames})`;
}
