export const SISWA_EXTRA_STRING_KEYS = [
  "agama",
  "kewarganegaraan",
  "rt_rw",
  "dusun",
  "desa_kelurahan",
  "kecamatan",
  "kabupaten",
  "provinsi",
  "kode_pos",
  "telp_rumah",
  "nama_ayah",
  "nik_ayah",
  "nama_ibu",
  "nik_ibu",
  "diterima_kelas",
  "asal_sekolah_pindahan",
  "alasan_pindah",
];

export const SISWA_EXTRA_DATE_KEYS = ["diterima_tanggal"];

export function createEmptySiswaForm() {
  return {
    id: null,
    nisn: "",
    nis: "",
    nama: "",
    gender: "L",
    kelas_id: "",
    email: "",
    hp: "",
    hp_ortu: "",
    nik: "",
    kk: "",
    tmp_lahir: "",
    tgl_lahir: "",
    akta_lahir: "",
    alamat: "",
    existing_foto: "",
    password: "",
    agama: "",
    kewarganegaraan: "",
    rt_rw: "",
    dusun: "",
    desa_kelurahan: "",
    kecamatan: "",
    kabupaten: "",
    provinsi: "",
    kode_pos: "",
    telp_rumah: "",
    nama_ayah: "",
    nik_ayah: "",
    nama_ibu: "",
    nik_ibu: "",
    diterima_kelas: "",
    diterima_tanggal: "",
    asal_sekolah_pindahan: "",
    alasan_pindah: "",
  };
}

export function cleanPlaceholderValue(val, { treatZeroAsEmpty = false } = {}) {
  if (val === null || val === undefined) return null;
  const s = String(val).trim();
  if (!s || s === "-" || s === "--" || s === "---" || s === ".") return null;
  if (treatZeroAsEmpty && /^0+$/.test(s)) return null;
  return s;
}

const ID_MONTHS = {
  januari: "01",
  jan: "01",
  februari: "02",
  pebruari: "02",
  feb: "02",
  peb: "02",
  maret: "03",
  mar: "03",
  april: "04",
  apr: "04",
  mei: "05",
  may: "05",
  juni: "06",
  jun: "06",
  juli: "07",
  jul: "07",
  agustus: "08",
  agu: "08",
  agt: "08",
  aug: "08",
  september: "09",
  sep: "09",
  sept: "09",
  oktober: "10",
  okt: "10",
  oct: "10",
  november: "11",
  nov: "11",
  nop: "11",
  desember: "12",
  des: "12",
  dec: "12",
};

function pad2(n) {
  return String(n).padStart(2, "0");
}

function isValidIsoDate(year, month, day) {
  const y = Number(year);
  const m = Number(month);
  const d = Number(day);
  if (!Number.isInteger(y) || y < 1950 || y > 2100) return false;
  if (!Number.isInteger(m) || m < 1 || m > 12) return false;
  if (!Number.isInteger(d) || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Mengurai tanggal dari Excel serial, ISO YYYY-MM-DD, DD/MM/YYYY,
 * atau format Indonesia seperti "24 Desember 2010" menjadi "YYYY-MM-DD".
 */
export function parseFlexibleDateToIso(val) {
  if (val === null || val === undefined || val === "") return null;

  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    const y = val.getFullYear();
    const m = pad2(val.getMonth() + 1);
    const d = pad2(val.getDate());
    return `${y}-${m}-${d}`;
  }

  // Excel serial number (e.g., 40536 or "40536")
  if (typeof val === "number" || (typeof val === "string" && /^\d{4,6}(\.\d+)?$/.test(val.trim()))) {
    const num = Number(val);
    if (num > 1000 && num < 100000) {
      const utcMs = Math.round((num - 25569) * 86400 * 1000);
      const dt = new Date(utcMs);
      if (!Number.isNaN(dt.getTime())) {
        return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
      }
    }
  }

  const raw = cleanPlaceholderValue(val);
  if (!raw) return null;

  // YYYY-MM-DD or YYYY/MM/DD
  let match = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (match) {
    const [, y, m, d] = match;
    if (isValidIsoDate(y, m, d)) return `${y}-${pad2(m)}-${pad2(d)}`;
  }

  // DD/MM/YYYY or DD-MM-YYYY
  match = raw.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (match) {
    const [, d, m, y] = match;
    if (isValidIsoDate(y, m, d)) return `${y}-${pad2(m)}-${pad2(d)}`;
  }

  // Indonesian text date: "24 Desember 2010" / "08 Februari 2011"
  match = raw.match(/^(\d{1,2})\s+([A-Za-z.]+)\s+(\d{4})$/);
  if (match) {
    const d = match[1];
    const monthToken = match[2].toLowerCase().replace(/\./g, "");
    const y = match[3];
    const m = ID_MONTHS[monthToken];
    if (m && isValidIsoDate(y, m, d)) return `${y}-${m}-${pad2(d)}`;
  }

  return null;
}

export function parseGender(val) {
  const s = (cleanPlaceholderValue(val) || "").toLowerCase();
  if (s === "p" || s.startsWith("perempuan") || s.startsWith("wanita")) return "P";
  return "L";
}

const HEADER_TO_FIELD = {
  "nama lengkap": "nama",
  "nama siswa": "nama",
  "nama": "nama",
  "nis": "nis",
  "nisn": "nisn",
  "nik": "nik",
  "no registrasi akte": "akta_lahir",
  "no. registrasi akte": "akta_lahir",
  "no registrasi akta": "akta_lahir",
  "no akta": "akta_lahir",
  "akta lahir": "akta_lahir",
  "jenis kelamin": "gender",
  "jk": "gender",
  "gender": "gender",
  "tempat lahir": "tmp_lahir",
  "tmp lahir": "tmp_lahir",
  "tanggal lahir": "tgl_lahir",
  "tgl lahir": "tgl_lahir",
  "agama": "agama",
  "kewarganegaraan": "kewarganegaraan",
  "alamat jalan": "alamat",
  "alamat": "alamat",
  "rt/rw": "rt_rw",
  "rt / rw": "rt_rw",
  "dusun": "dusun",
  "desa/kelurahan": "desa_kelurahan",
  "desa / kelurahan": "desa_kelurahan",
  "kelurahan": "desa_kelurahan",
  "desa": "desa_kelurahan",
  "kecamatan": "kecamatan",
  "kabupaten/kota": "kabupaten",
  "kabupaten / kota": "kabupaten",
  "kabupaten": "kabupaten",
  "provinsi": "provinsi",
  "kode pos": "kode_pos",
  "no hp": "hp",
  "no. hp": "hp",
  "hp": "hp",
  "no telepon rumah": "telp_rumah",
  "no. telepon rumah": "telp_rumah",
  "telepon rumah": "telp_rumah",
  "telp rumah": "telp_rumah",
  "no hp ortu": "hp_ortu",
  "hp ortu": "hp_ortu",
  "nama ayah": "nama_ayah",
  "nik ayah": "nik_ayah",
  "nama ibu": "nama_ibu",
  "nik ibu": "nik_ibu",
  "diterima kelas": "diterima_kelas",
  "kelas": "diterima_kelas",
  "rombel": "diterima_kelas",
  "diterima tanggal": "diterima_tanggal",
  "tanggal diterima": "diterima_tanggal",
  "pindahan dari sekolah": "asal_sekolah_pindahan",
  "asal sekolah": "asal_sekolah_pindahan",
  "alasan pindah sekolah": "alasan_pindah",
  "alasan pindah": "alasan_pindah",
  "email": "email",
  "kk": "kk",
  "no kk": "kk",
};

function normalizeHeader(cell) {
  return String(cell || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function buildRecordFromMappedRow(getVal) {
  const nisn = cleanPlaceholderValue(getVal("nisn"), { treatZeroAsEmpty: true });
  const nama = cleanPlaceholderValue(getVal("nama"));
  if (!nisn || !nama) return null;

  const namaAyah = cleanPlaceholderValue(getVal("nama_ayah"));
  const namaIbu = cleanPlaceholderValue(getVal("nama_ibu"));
  const namaOrtu = cleanPlaceholderValue(getVal("nama_ortu")) || namaAyah || namaIbu || null;

  return {
    nisn,
    nis: cleanPlaceholderValue(getVal("nis"), { treatZeroAsEmpty: true }),
    nama,
    gender: parseGender(getVal("gender")),
    email: cleanPlaceholderValue(getVal("email")),
    hp: cleanPlaceholderValue(getVal("hp"), { treatZeroAsEmpty: true }),
    telp_rumah: cleanPlaceholderValue(getVal("telp_rumah"), { treatZeroAsEmpty: true }),
    hp_ortu: cleanPlaceholderValue(getVal("hp_ortu"), { treatZeroAsEmpty: true }),
    nik: cleanPlaceholderValue(getVal("nik"), { treatZeroAsEmpty: true }),
    kk: cleanPlaceholderValue(getVal("kk"), { treatZeroAsEmpty: true }),
    tmp_lahir: cleanPlaceholderValue(getVal("tmp_lahir")),
    tgl_lahir: parseFlexibleDateToIso(getVal("tgl_lahir")),
    akta_lahir: cleanPlaceholderValue(getVal("akta_lahir"), { treatZeroAsEmpty: true }),
    agama: cleanPlaceholderValue(getVal("agama")),
    kewarganegaraan: cleanPlaceholderValue(getVal("kewarganegaraan")),
    alamat: cleanPlaceholderValue(getVal("alamat")),
    rt_rw: cleanPlaceholderValue(getVal("rt_rw")),
    dusun: cleanPlaceholderValue(getVal("dusun")),
    desa_kelurahan: cleanPlaceholderValue(getVal("desa_kelurahan")),
    kecamatan: cleanPlaceholderValue(getVal("kecamatan")),
    kabupaten: cleanPlaceholderValue(getVal("kabupaten")),
    provinsi: cleanPlaceholderValue(getVal("provinsi")),
    kode_pos: cleanPlaceholderValue(getVal("kode_pos"), { treatZeroAsEmpty: true }),
    nama_ortu: namaOrtu,
    nama_ayah: namaAyah,
    nik_ayah: cleanPlaceholderValue(getVal("nik_ayah"), { treatZeroAsEmpty: true }),
    nama_ibu: namaIbu,
    nik_ibu: cleanPlaceholderValue(getVal("nik_ibu"), { treatZeroAsEmpty: true }),
    diterima_kelas: cleanPlaceholderValue(getVal("diterima_kelas")),
    diterima_tanggal: parseFlexibleDateToIso(getVal("diterima_tanggal")),
    asal_sekolah_pindahan: cleanPlaceholderValue(getVal("asal_sekolah_pindahan")),
    alasan_pindah: cleanPlaceholderValue(getVal("alasan_pindah")),
  };
}

/**
 * Mengurai worksheet 2D array (header: 1) menjadi daftar siswa siap impor.
 * Mendukung Format Dapodik (pencocokan header dinamis) dan Template Lama (posisional).
 */
export function parseSiswaWorkbookRows(rows) {
  if (!Array.isArray(rows) || rows.length < 2) {
    return {
      records: [],
      stats: { totalRows: 0, validCount: 0, skippedCount: 0, classesFound: [], formatDetected: "empty" },
    };
  }

  let headerRowIdx = -1;
  let colMap = {};

  const maxScan = Math.min(rows.length, 6);
  for (let r = 0; r < maxScan; r++) {
    const row = rows[r] || [];
    const candidateMap = {};
    for (let c = 0; c < row.length; c++) {
      const key = HEADER_TO_FIELD[normalizeHeader(row[c])];
      if (key && candidateMap[key] === undefined) {
        candidateMap[key] = c;
      }
    }
    if (candidateMap.nisn !== undefined && candidateMap.nama !== undefined) {
      headerRowIdx = r;
      colMap = candidateMap;
      break;
    }
  }

  const isHeaderMode = headerRowIdx !== -1;
  const startRow = isHeaderMode ? headerRowIdx + 1 : 1;
  const legacyOrder = [
    "nisn", "nis", "nama", "gender", "email", "hp", "hp_ortu",
    "nik", "kk", "tmp_lahir", "tgl_lahir", "akta_lahir", "alamat",
  ];

  const deduped = new Map();
  let skippedCount = 0;
  let totalDataRows = 0;
  const classesSet = new Set();

  for (let i = startRow; i < rows.length; i++) {
    const row = rows[i];
    if (!Array.isArray(row) || row.every((cell) => cleanPlaceholderValue(cell) === null)) {
      continue;
    }
    totalDataRows++;

    const getVal = isHeaderMode
      ? (field) => (colMap[field] !== undefined ? row[colMap[field]] : undefined)
      : (field) => {
          const idx = legacyOrder.indexOf(field);
          return idx !== -1 ? row[idx] : undefined;
        };

    const record = buildRecordFromMappedRow(getVal);
    if (!record) {
      skippedCount++;
      continue;
    }

    if (record.diterima_kelas) {
      classesSet.add(record.diterima_kelas);
    }
    deduped.set(record.nisn, record);
  }

  const records = Array.from(deduped.values());
  return {
    records,
    stats: {
      totalRows: totalDataRows,
      validCount: records.length,
      skippedCount,
      classesFound: Array.from(classesSet),
      formatDetected: isHeaderMode ? (colMap.diterima_kelas !== undefined ? "dapodik" : "header") : "legacy",
    },
  };
}
