"use server";

import { prisma } from "@/lib/prisma";
import { getSessionFromCookies, isAdminSession } from "@/lib/session";

export async function getAdminNotifications() {
  try {
    const session = await getSessionFromCookies();
    const isAdmin = isAdminSession(session);

    const ajuanCount = isAdmin
      ? await prisma.ajuanProfilSiswa.count({
          where: { status: "MENUNGGU" }
        })
      : 0;

    const penilaianCount = await prisma.pengumpulanTugas.count({
      where: {
        nilai: null,
        tugas: {
          is_active: true,
          rpp: {
            is_active: true
          }
        }
      }
    });

    return {
      ajuan: ajuanCount,
      penilaian: penilaianCount
    };
  } catch (error) {
    console.error("Error fetching notifications:", error);
    return { ajuan: 0, penilaian: 0 };
  }
}
