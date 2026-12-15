import { parseTargetKelasIds } from "@/utils/bk-categories";

/**
 * Mengambil cakupan kelas bimbingan untuk Guru BK yang sedang login.
 * - Admin (`role === "admin" || id === 1`) selalu melihat semua kelas (`isScoped: false`).
 * - Guru BK yang belum memilih kelas apa pun juga melihat semua kelas (`isScoped: false`).
 * - Guru BK yang telah memilih kelas bimbingan hanya memproses kelas tersebut (`isScoped: true`).
 */
export async function getBkGuidanceScope(prisma, session) {
  if (!session || session.role !== "bk") {
    return { isScoped: false, kelasIds: [] };
  }

  const guruId = parseInt(session.id, 10);
  if (Number.isNaN(guruId)) {
    return { isScoped: false, kelasIds: [] };
  }

  const guru = await prisma.guru.findUnique({
    where: { id: guruId },
    select: { kelas_bimbingan: true },
  });

  const kelasIds = parseTargetKelasIds(guru?.kelas_bimbingan);
  return {
    isScoped: kelasIds.length > 0,
    kelasIds,
  };
}

/**
 * Mengecek apakah instrumen AKPD/Bakat Minat (berdasarkan `target_kelas`) relevan dengan kelas bimbingan Guru BK.
 */
export function isTargetInBkScope(targetKelasStr, scope) {
  if (!scope?.isScoped) return true;
  const targetIds = parseTargetKelasIds(targetKelasStr);
  if (targetIds.length === 0) return true; // Instrumen "Semua Kelas" tetap relevan
  return targetIds.some((id) => scope.kelasIds.includes(id));
}

/**
 * Menghasilkan daftar ID kelas efektif yang boleh diakses Guru BK untuk suatu instrumen + filter kelas opsional.
 */
export function buildAssessmentSiswaWhere(targetKelasStr, filterKelasId, scope) {
  const targetIds = parseTargetKelasIds(targetKelasStr);

  let effectiveIds = null; // null berarti semua kelas
  if (targetIds.length > 0 && scope?.isScoped) {
    effectiveIds = targetIds.filter((id) => scope.kelasIds.includes(id));
  } else if (scope?.isScoped) {
    effectiveIds = [...scope.kelasIds];
  } else if (targetIds.length > 0) {
    effectiveIds = [...targetIds];
  }

  const parsedFilter = filterKelasId ? parseInt(filterKelasId, 10) : null;
  if (parsedFilter && !Number.isNaN(parsedFilter)) {
    if (effectiveIds !== null && !effectiveIds.includes(parsedFilter)) {
      return { id: -1 };
    }
    return { kelas_id: parsedFilter };
  }

  if (effectiveIds !== null) {
    if (effectiveIds.length === 0) return { id: -1 };
    return { kelas_id: { in: effectiveIds } };
  }

  return {};
}
