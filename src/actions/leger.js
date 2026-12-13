"use server";

import { prisma } from "@/lib/prisma";
import { computeLegerReport } from "@/lib/leger";
import { isStaffSession } from "@/lib/session";
import { cookies } from "next/headers";
import { unstable_noStore as noStore } from "next/cache";

export async function getLegerOptions() {
  noStore();
  try {
    const cookieStore = await cookies();
    const session = cookieStore.get('session');
    if (!session) return { success: false, message: "Unauthorized" };

    const parsed = JSON.parse(session.value);
    
    if (isStaffSession(parsed)) {
      // Dapatkan mapel dan kelas dari RPP aktif yang diajar guru ini (atau semua RPP aktif jika admin/bk)
      const showAll = parsed.role === "admin" || parsed.role === "bk";
      const rpps = await prisma.rpp.findMany({
        where: showAll ? { is_active: true } : { guru_id: parsed.id, is_active: true },
        select: {
          mapel: true,
          kelas: true
        }
      });
      
      const mapelMap = new Map();
      const kelasMap = new Map();
      
      rpps.forEach(rpp => {
        if (rpp.mapel) mapelMap.set(rpp.mapel.id, rpp.mapel);
        if (rpp.kelas) kelasMap.set(rpp.kelas.id, rpp.kelas);
      });

      const mapels = Array.from(mapelMap.values()).sort((a, b) => a.nama.localeCompare(b.nama));
      const kelasList = Array.from(kelasMap.values()).sort((a, b) => a.nama.localeCompare(b.nama));

      return { 
        success: true, 
        mapels,
        kelasList
      };
    } else if (parsed.role === "siswa") {
       // Dapatkan kelas_id dari data siswa
       const siswa = await prisma.siswa.findUnique({
         where: { id: parseInt(parsed.id) },
         select: { kelas_id: true }
       });
       if (!siswa) return { success: false, message: "Data siswa tidak ditemukan" };
       
       // Untuk siswa, dapatkan RPP aktif berdasarkan kelasnya
       const rpps = await prisma.rpp.findMany({
        where: { kelas_id: siswa.kelas_id, is_active: true },
        select: { mapel: true }
      });
      const mapelMap = new Map();
      rpps.forEach(rpp => {
        if (rpp.mapel) mapelMap.set(rpp.mapel.id, rpp.mapel);
      });

      return {
        success: true,
        mapels: Array.from(mapelMap.values()),
        kelas_id: siswa.kelas_id
      }
    }

    return { success: false, message: "Role tidak valid" };
  } catch (error) {
    console.error("Error getLegerOptions:", error);
    return { success: false, message: "Terjadi kesalahan sistem" };
  }
}

export async function getLegerData(mapelId, kelasId) {
  noStore();
  try {
    const cookieStore = await cookies();
    const session = cookieStore.get('session');
    let userId = null;
    let userRole = null;
    if (session) {
      const parsed = JSON.parse(session.value);
      userId = parsed.id;
      userRole = parsed.role;
    }

    const { tugasList, siswaList } = await computeLegerReport(mapelId, kelasId, userId, userRole);

    return { 
      success: true, 
      data: {
        tugasList,
        siswaList
      }
    };
  } catch (error) {
    console.error("Error getLegerData:", error);
    return { success: false, message: "Terjadi kesalahan sistem" };
  }
}
