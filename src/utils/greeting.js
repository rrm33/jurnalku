/**
 * Format sapaan guru di halaman beranda dengan awalan Pak / Bu sesuai jenis kelamin.
 * Jika jenis kelamin belum diatur, gunakan "Pak/Bu" agar tetap sopan.
 */
export function formatSapaanGuru(nama, gender) {
  const cleanName = (nama || "").trim();
  if (!cleanName) return "";
  if (/^(pak|bapak|bu|ibu)\b/i.test(cleanName)) {
    return cleanName;
  }
  if (gender === "L") return `Pak ${cleanName}`;
  if (gender === "P") return `Bu ${cleanName}`;
  return `Pak/Bu ${cleanName}`;
}
