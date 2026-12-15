"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { getSessionClient } from "@/actions/auth";
import { isAdminSession } from "@/lib/session";

export async function getAllUsers() {
  try {
    const session = await getSessionClient();
    if (!isAdminSession(session)) {
      return { success: false, message: "Akses ditolak" };
    }

    const [users, kelasList] = await Promise.all([
      prisma.guru.findMany({
        orderBy: { id: "asc" },
        select: {
          id: true,
          nip: true,
          nama: true,
          gender: true,
          email: true,
          hp: true,
          foto: true,
          role: true,
          kelas_bimbingan: true,
        },
      }),
      prisma.kelas.findMany({
        select: { id: true, nama: true },
        orderBy: { nama: "asc" },
      }),
    ]);

    const mapped = users.map(u => ({
      ...u,
      role: u.role || (u.id === 1 ? "admin" : "guru")
    }));

    return { success: true, data: mapped, kelasList, currentUserId: session.id };
  } catch (error) {
    console.error("Error getAllUsers:", error);
    return { success: false, message: error.message };
  }
}

export async function saveUser(formDataPayload) {
  try {
    const session = await getSessionClient();
    if (!isAdminSession(session)) {
      return { success: false, message: "Akses ditolak" };
    }

    const id = formDataPayload.get("id");
    const nip = formDataPayload.get("nip")?.trim();
    const nama = formDataPayload.get("nama")?.trim();
    const rawGender = formDataPayload.get("gender")?.trim();
    const gender = ["L", "P"].includes(rawGender) ? rawGender : null;
    const email = formDataPayload.get("email")?.trim() || null;
    const hp = formDataPayload.get("hp")?.trim() || null;
    const rawRole = formDataPayload.get("role")?.trim() || "guru";
    const role = ["guru", "admin", "bk"].includes(rawRole) ? rawRole : "guru";
    const password = formDataPayload.get("password")?.trim();
    const rawKelasBimbingan = (formDataPayload.get("kelas_bimbingan") || "").toString().trim();
    const kelas_bimbingan =
      role === "bk" && rawKelasBimbingan
        ? rawKelasBimbingan
            .split(",")
            .map((x) => parseInt(x.trim(), 10))
            .filter((x) => !Number.isNaN(x))
            .join(",") || null
        : null;

    if (!nip || !nama) {
      return { success: false, message: "NIP dan Nama Lengkap wajib diisi!" };
    }

    // Cek duplikasi NIP
    const existing = await prisma.guru.findUnique({
      where: { nip }
    });

    if (id) {
      const targetId = parseInt(id);
      if (existing && existing.id !== targetId) {
        return { success: false, message: "NIP sudah digunakan oleh guru/user lain!" };
      }

      const updateData = {
        nip,
        nama,
        gender,
        email,
        hp,
        role,
        kelas_bimbingan,
        ...(password ? { password } : {})
      };

      await prisma.guru.update({
        where: { id: targetId },
        data: updateData
      });

      revalidatePath("/beranda/master/user");
      return { success: true, message: "User berhasil diperbarui!" };
    } else {
      if (existing) {
        return { success: false, message: "NIP sudah terdaftar!" };
      }

      await prisma.guru.create({
        data: {
          nip,
          nama,
          gender,
          email,
          hp,
          role,
          kelas_bimbingan,
          password: password || "123456"
        }
      });

      revalidatePath("/beranda/master/user");
      return { success: true, message: "User baru berhasil ditambahkan!" };
    }
  } catch (error) {
    console.error("Error saveUser:", error);
    return { success: false, message: error.message };
  }
}

export async function resetPasswordUser(id, newPassword) {
  try {
    const session = await getSessionClient();
    if (!isAdminSession(session)) {
      return { success: false, message: "Akses ditolak" };
    }

    if (!newPassword || newPassword.trim().length === 0) {
      return { success: false, message: "Password baru tidak boleh kosong!" };
    }

    await prisma.guru.update({
      where: { id: parseInt(id) },
      data: { password: newPassword.trim() }
    });

    return { success: true, message: "Password user berhasil direset!" };
  } catch (error) {
    console.error("Error resetPasswordUser:", error);
    return { success: false, message: error.message };
  }
}

export async function deleteUser(id) {
  try {
    const session = await getSessionClient();
    if (!isAdminSession(session)) {
      return { success: false, message: "Akses ditolak" };
    }

    const targetId = parseInt(id);
    if (session.id === targetId) {
      return { success: false, message: "Anda tidak dapat menghapus akun Anda sendiri yang sedang aktif!" };
    }

    // Cek apakah guru memiliki data RPP tertaut
    const rppCount = await prisma.rpp.count({
      where: { guru_id: targetId }
    });

    if (rppCount > 0) {
      return {
        success: false,
        message: `Tidak dapat menghapus user ini karena masih memiliki ${rppCount} jurnal/RPP yang terhubung. Hapus atau alihkan RPP terlebih dahulu.`
      };
    }

    await prisma.guru.delete({
      where: { id: targetId }
    });

    revalidatePath("/beranda/master/user");
    return { success: true, message: "User berhasil dihapus!" };
  } catch (error) {
    console.error("Error deleteUser:", error);
    return { success: false, message: error.message };
  }
}
