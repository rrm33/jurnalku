"use server";

import { prisma } from "@/lib/prisma";
import { cookies } from "next/headers";
import { unstable_noStore as noStore } from "next/cache";
import { isStaffSession } from "@/lib/session";

async function getSession() {
  const cookieStore = await cookies();
  const session = cookieStore.get('session');
  if (!session) return null;
  return JSON.parse(session.value);
}

export async function getBroadcasts(guruId) {
  noStore();
  try {
    const broadcasts = await prisma.broadcast.findMany({
      where: { guru_id: parseInt(guruId) },
      orderBy: { createdAt: 'desc' },
      include: {
        reads: true,
      }
    });

    const totalSiswa = await prisma.siswa.count({
      where: { status: "Aktif" }
    });

    return { 
      success: true, 
      data: broadcasts.map(b => ({
        id: b.id,
        judul: b.judul,
        pesan: b.pesan,
        createdAt: b.createdAt,
        readCount: b.reads.length,
        totalSiswa
      }))
    };
  } catch (error) {
    console.error("Error get broadcasts:", error);
    return { success: false, error: "Gagal mengambil data broadcast" };
  }
}

export async function sendBroadcast(judul, pesan) {
  try {
    const session = await getSession();
    if (!isStaffSession(session)) {
      return { success: false, error: "Unauthorized" };
    }

    const broadcast = await prisma.broadcast.create({
      data: {
        judul,
        pesan,
        guru_id: parseInt(session.id)
      }
    });

    // Send Web Push to all active siswa
    try {
      const allSiswa = await prisma.siswa.findMany({
        where: { status: "Aktif" },
        select: { id: true }
      });
      
      if (allSiswa.length > 0) {
        const { sendWebPush } = require("./push");
        const siswaIds = allSiswa.map(s => s.id);
        
        // Fire and forget (don't await)
        sendWebPush(
          siswaIds, 
          `Pengumuman dari ${session.nama || "Guru"}`, 
          judul,
          "/beranda-siswa/broadcast"
        ).catch(err => console.error("Web push async error:", err));
      }
    } catch (pushErr) {
      console.error("Gagal inisialisasi web push (mungkin web-push belum di-install):", pushErr);
      // Lanjutkan saja, jangan batalkan pengiriman broadcast
    }

    return { success: true, data: broadcast };
  } catch (error) {
    console.error("Error send broadcast:", error);
    return { success: false, error: "Gagal mengirim broadcast" };
  }
}

export async function getUnreadBroadcastsForSiswa() {
  noStore();
  try {
    const session = await getSession();
    if (!session || session.role !== 'siswa') {
      return { success: false, error: "Unauthorized" };
    }

    const unreadBroadcasts = await prisma.broadcast.findMany({
      where: {
        NOT: {
          reads: {
            some: {
              siswa_id: parseInt(session.id)
            }
          }
        }
      },
      orderBy: { createdAt: 'asc' }, 
      include: {
        guru: {
          select: { nama: true }
        }
      }
    });

    return { success: true, data: unreadBroadcasts };
  } catch (error) {
    console.error("Error get unread broadcasts:", error);
    return { success: false, error: "Gagal mengambil pesan" };
  }
}

export async function markBroadcastAsRead(broadcastId) {
  try {
    const session = await getSession();
    if (!session || session.role !== 'siswa') return { success: false };

    await prisma.broadcastRead.upsert({
      where: {
        broadcast_id_siswa_id: {
          broadcast_id: parseInt(broadcastId),
          siswa_id: parseInt(session.id)
        }
      },
      update: {},
      create: {
        broadcast_id: parseInt(broadcastId),
        siswa_id: parseInt(session.id)
      }
    });

    return { success: true };
  } catch (error) {
    console.error("Error marking read:", error);
    return { success: false };
  }
}

export async function getAllBroadcastsForSiswa() {
  noStore();
  try {
    const session = await getSession();
    if (!session || session.role !== 'siswa') {
      return { success: false, error: "Unauthorized" };
    }

    const broadcasts = await prisma.broadcast.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        guru: {
          select: { nama: true }
        },
        reads: {
          where: { siswa_id: parseInt(session.id) }
        }
      }
    });

    return { success: true, data: broadcasts };
  } catch (error) {
    console.error("Error get all broadcasts:", error);
    return { success: false, error: "Gagal mengambil data pesan" };
  }
}
