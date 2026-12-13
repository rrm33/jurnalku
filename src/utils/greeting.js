/**
 * Format sapaan guru di halaman beranda dengan awalan "Pak" atau "Bu".
 * Prioritas:
 * 1. Jika nama sudah diawali Pak / Bapak / Bu / Ibu, tampilkan apa adanya.
 * 2. Gunakan gender eksplisit ("L" -> Pak, "P" -> Bu).
 * 3. Jika gender belum diatur, baca digit ke-15 NIP 18 digit ('1' -> Pak, '2' -> Bu).
 * 4. Jika keduanya belum tersedia, tampilkan nama tanpa "Pak/Bu".
 */
export function formatSapaanGuru(nama, gender, nip = null) {
  const cleanName = (nama || "").trim();
  if (!cleanName) return "";
  if (/^(pak|bapak|bu|ibu)\b/i.test(cleanName)) {
    return cleanName;
  }

  let resolvedGender = gender === "L" || gender === "P" ? gender : null;
  if (!resolvedGender && nip) {
    const cleanNip = String(nip).replace(/\D/g, "");
    if (cleanNip.length === 18) {
      if (cleanNip[14] === "1") resolvedGender = "L";
      else if (cleanNip[14] === "2") resolvedGender = "P";
    }
  }

  if (resolvedGender === "L") return `Pak ${cleanName}`;
  if (resolvedGender === "P") return `Bu ${cleanName}`;
  return cleanName;
}
