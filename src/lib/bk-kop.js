export const DEFAULT_SEKOLAH_KOP = {
  instansi: "PEMERINTAH PROVINSI JAWA TIMUR",
  dinas: "DINAS PENDIDIKAN",
  nama_sekolah: "SMKN NEGERI 6 JEMBER",
  alamat: "JL. PB. Sudirman No. 114 Telp. (0336)441347,Fax (0336)444493 Tanggul – Jember 68155",
  kontak: "Pos-el : smkn6.jember@yahoo.com, Laman : smkn6jember.sch.id",
  kota: "Jember",
  logo_kop: null,
  logo_web: null,
  nama_kepsek: "Evi Silviana, S. Pd, M.M",
  nip_kepsek: "19750527 199903 2 005",
};

export async function getSekolahKopConfig(prisma) {
  try {
    const row = await prisma.pengaturanSekolah.findUnique({
      where: { id: 1 },
    });
    if (!row) return { ...DEFAULT_SEKOLAH_KOP };
    return {
      instansi: row.instansi || DEFAULT_SEKOLAH_KOP.instansi,
      dinas: row.dinas || DEFAULT_SEKOLAH_KOP.dinas,
      nama_sekolah: row.nama_sekolah || DEFAULT_SEKOLAH_KOP.nama_sekolah,
      alamat: row.alamat || DEFAULT_SEKOLAH_KOP.alamat,
      kontak: row.kontak ?? DEFAULT_SEKOLAH_KOP.kontak,
      kota: row.kota || DEFAULT_SEKOLAH_KOP.kota,
      logo_kop: row.logo_kop || null,
      logo_web: row.logo_web || null,
      nama_kepsek: row.nama_kepsek || DEFAULT_SEKOLAH_KOP.nama_kepsek,
      nip_kepsek: row.nip_kepsek || DEFAULT_SEKOLAH_KOP.nip_kepsek,
    };
  } catch {
    return { ...DEFAULT_SEKOLAH_KOP };
  }
}

export function parseFotoKegiatanList(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.filter((item) => typeof item === "string" && item.trim() !== "");
  }
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((item) => typeof item === "string" && item.trim() !== "");
    }
    return [];
  } catch {
    return typeof raw === "string" && raw.startsWith("/uploads/") ? [raw] : [];
  }
}

export function inferSemesterFromDate(dateObj = new Date()) {
  const month = dateObj.getMonth() + 1;
  return month >= 7 ? "GANJIL" : "GENAP";
}

export function inferTahunAjaranFromDate(dateObj = new Date()) {
  const year = dateObj.getFullYear();
  const month = dateObj.getMonth() + 1;
  return month >= 7 ? `${year}/${year + 1}` : `${year - 1}/${year}`;
}
