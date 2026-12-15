"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath, unstable_noStore as noStore } from "next/cache";
import { getSessionFromCookies, isAdminSession } from "@/lib/session";
import {
  SISWA_EXTRA_STRING_KEYS,
  SISWA_EXTRA_DATE_KEYS,
  cleanPlaceholderValue,
  parseFlexibleDateToIso,
  parseGender,
} from "@/utils/dapodik-import";

async function requireAdmin(actionDesc) {
  const session = await getSessionFromCookies();
  if (!isAdminSession(session)) {
    return {
      success: false,
      message: `Akses ditolak: Hanya Administrator yang dapat ${actionDesc}.`
    };
  }
  return null;
}

export async function checkDbConnection() {
  noStore(); // Pastikan fungsi ini TIDAK PERNAH di-cache oleh Next.js
  try {
    // Gunakan count agar sangat ringan dan pasti memicu query
    await prisma.kelas.count();
    return true;
  } catch (error) {
    return false;
  }
}

// ==========================================
// TAHUN PELAJARAN
// ==========================================
export async function getTahunPelajaran() {
  try {
    return await prisma.tahunPelajaran.findMany({
      orderBy: { id: "desc" },
    });
  } catch (error) {
    console.error("Error getTahunPelajaran:", error);
    return [];
  }
}

export async function saveTahunPelajaran(data) {
  try {
    const denied = await requireAdmin("mengubah data tahun pelajaran");
    if (denied) return denied;
    if (data.id) {
      await prisma.tahunPelajaran.update({
        where: { id: data.id },
        data: { nama: data.nama },
      });
    } else {
      await prisma.tahunPelajaran.create({
        data: { nama: data.nama, is_active: false },
      });
    }
    revalidatePath("/beranda/master/tahun-pelajaran");
    return { success: true };
  } catch (error) {
    console.error("Error saveTahunPelajaran:", error);
    return { success: false, message: error.message };
  }
}

export async function setTahunPelajaranAktif(id) {
  try {
    const denied = await requireAdmin("mengubah status tahun pelajaran");
    if (denied) return denied;
    // Nonaktifkan semua dulu
    await prisma.tahunPelajaran.updateMany({
      data: { is_active: false },
    });
    // Aktifkan yang dipilih
    await prisma.tahunPelajaran.update({
      where: { id },
      data: { is_active: true },
    });
    revalidatePath("/beranda/master/tahun-pelajaran");
    return { success: true };
  } catch (error) {
    return { success: false, message: error.message };
  }
}

export async function deleteTahunPelajaran(id) {
  try {
    const denied = await requireAdmin("menghapus data tahun pelajaran");
    if (denied) return denied;
    await prisma.tahunPelajaran.delete({ where: { id } });
    revalidatePath("/beranda/master/tahun-pelajaran");
    return { success: true };
  } catch (error) {
    return { success: false, message: "Gagal menghapus. Data mungkin sedang digunakan." };
  }
}

// ==========================================
// KELAS
// ==========================================
export async function getKelas() {
  try {
    return await prisma.kelas.findMany({
      include: {
        _count: {
          select: { siswa: true }
        }
      },
      orderBy: { nama: "asc" },
    });
  } catch (error) {
    return [];
  }
}

export async function saveKelas(data) {
  try {
    const denied = await requireAdmin("mengubah data kelas");
    if (denied) return denied;
    // Cek apakah nama kelas sudah ada
    const existing = await prisma.kelas.findFirst({
      where: { 
        nama: data.nama,
        ...(data.id ? { id: { not: data.id } } : {})
      }
    });

    if (existing) {
      return { success: false, message: `Kelas dengan nama "${data.nama}" sudah ada.` };
    }

    if (data.id) {
      await prisma.kelas.update({
        where: { id: data.id },
        data: { nama: data.nama },
      });
    } else {
      await prisma.kelas.create({
        data: { nama: data.nama },
      });
    }
    revalidatePath("/beranda/master/kelas");
    return { success: true };
  } catch (error) {
    return { success: false, message: error.message };
  }
}

export async function deleteKelas(id) {
  try {
    const denied = await requireAdmin("menghapus data kelas");
    if (denied) return denied;
    await prisma.kelas.delete({ where: { id } });
    revalidatePath("/beranda/master/kelas");
    return { success: true };
  } catch (error) {
    return { success: false, message: "Gagal menghapus. Pastikan tidak ada siswa di kelas ini." };
  }
}

// ==========================================
// MAPEL
// ==========================================
export async function getMapel() {
  try {
    return await prisma.mapel.findMany({
      orderBy: { nama: "asc" },
    });
  } catch (error) {
    return [];
  }
}

export async function saveMapel(data) {
  try {
    const denied = await requireAdmin("mengubah mata pelajaran");
    if (denied) return denied;
    if (data.id) {
      await prisma.mapel.update({
        where: { id: data.id },
        data: { nama: data.nama },
      });
    } else {
      await prisma.mapel.create({
        data: { nama: data.nama },
      });
    }
    revalidatePath("/beranda/master/mapel");
    return { success: true };
  } catch (error) {
    return { success: false, message: error.message };
  }
}

export async function deleteMapel(id) {
  try {
    const denied = await requireAdmin("menghapus mata pelajaran");
    if (denied) return denied;
    await prisma.mapel.delete({ where: { id } });
    revalidatePath("/beranda/master/mapel");
    return { success: true };
  } catch (error) {
    return { success: false, message: "Gagal menghapus. Mata pelajaran mungkin sudah dipakai di RPP." };
  }
}

// ==========================================
// SISWA
// ==========================================
export async function getSiswa(kelasId = null) {
  noStore();
  try {
    const whereClause = kelasId ? { kelas_id: parseInt(kelasId) } : {};
    return await prisma.siswa.findMany({
      where: whereClause,
      include: { kelas: true },
      orderBy: { nama: "asc" },
    });
  } catch (error) {
    return [];
  }
}

export async function saveSiswa(formDataPayload) {
  try {
    const denied = await requireAdmin("menambah atau mengubah data siswa");
    if (denied) return denied;
    const id = formDataPayload.get('id');
    const nisn = formDataPayload.get('nisn');
    const nis = formDataPayload.get('nis');
    const nama = formDataPayload.get('nama');
    const gender = formDataPayload.get('gender');
    const kelas_id = parseInt(formDataPayload.get('kelas_id'));
    
    // Field Tambahan
    const email = formDataPayload.get('email');
    const hp = formDataPayload.get('hp');
    const hp_ortu = formDataPayload.get('hp_ortu');
    const nik = formDataPayload.get('nik');
    const kk = formDataPayload.get('kk');
    const tmp_lahir = formDataPayload.get('tmp_lahir');
    const tgl_lahir = formDataPayload.get('tgl_lahir'); // Format YYYY-MM-DD
    const akta_lahir = formDataPayload.get('akta_lahir');
    const alamat = formDataPayload.get('alamat');
    const password = formDataPayload.get('password');
    let fotoPath = formDataPayload.get('existing_foto') || null;

    // Handle File Upload Siswa
    const file = formDataPayload.get('foto');
    if (file && file.size > 0) {
      const buffer = Buffer.from(await file.arrayBuffer());
      const ext = file.name.split('.').pop();
      const filename = `siswa_${nisn}_${Date.now()}.${ext}`;
      const fs = require('fs/promises');
      const path = require('path');
      const uploadDir = path.join(process.cwd(), 'public/uploads/siswa');
      
      await fs.mkdir(uploadDir, { recursive: true });
      await fs.writeFile(path.join(uploadDir, filename), buffer);
      fotoPath = `/uploads/siswa/${filename}`;
    }

    const payload = {
      nisn: cleanPlaceholderValue(nisn, { treatZeroAsEmpty: true }) || String(nisn || "").trim(),
      nis: cleanPlaceholderValue(nis, { treatZeroAsEmpty: true }),
      nama: String(nama || "").trim(),
      gender: gender || null,
      kelas_id,
      email: cleanPlaceholderValue(email),
      hp: cleanPlaceholderValue(hp, { treatZeroAsEmpty: true }),
      hp_ortu: cleanPlaceholderValue(hp_ortu, { treatZeroAsEmpty: true }),
      nik: cleanPlaceholderValue(nik, { treatZeroAsEmpty: true }),
      kk: cleanPlaceholderValue(kk, { treatZeroAsEmpty: true }),
      tmp_lahir: cleanPlaceholderValue(tmp_lahir),
      tgl_lahir: tgl_lahir ? new Date(`${tgl_lahir}T00:00:00Z`) : null,
      akta_lahir: cleanPlaceholderValue(akta_lahir, { treatZeroAsEmpty: true }),
      alamat: cleanPlaceholderValue(alamat),
      foto: fotoPath
    };

    for (const key of SISWA_EXTRA_STRING_KEYS) {
      if (formDataPayload.has(key)) {
        const treatZero = key === "kode_pos" || key === "telp_rumah" || key === "nik_ayah" || key === "nik_ibu";
        payload[key] = cleanPlaceholderValue(formDataPayload.get(key), { treatZeroAsEmpty: treatZero });
      }
    }
    for (const key of SISWA_EXTRA_DATE_KEYS) {
      if (formDataPayload.has(key)) {
        const iso = parseFlexibleDateToIso(formDataPayload.get(key));
        payload[key] = iso ? new Date(`${iso}T00:00:00Z`) : null;
      }
    }
    if (!formDataPayload.has("nama_ortu") && (payload.nama_ayah || payload.nama_ibu)) {
      payload.nama_ortu = payload.nama_ayah || payload.nama_ibu;
    }

    if (password && password.trim() !== "") {
      payload.password = password;
    }

    if (id && id !== "null") {
      await prisma.siswa.update({
        where: { id: parseInt(id) },
        data: payload,
      });
    } else {
      await prisma.siswa.create({
        data: payload,
      });
    }
    revalidatePath("/beranda/master/siswa");
    revalidatePath("/beranda/maps");
    return { success: true };
  } catch (error) {
    if (error.code === 'P2002') {
      return { success: false, message: "NISN, NIS, atau Email sudah terdaftar!" };
    }
    return { success: false, message: error.message };
  }
}

export async function deleteSiswa(id) {
  try {
    const denied = await requireAdmin("menghapus data siswa");
    if (denied) return denied;
    await prisma.siswa.delete({ where: { id } });
    revalidatePath("/beranda/master/siswa");
    revalidatePath("/beranda/maps");
    return { success: true };
  } catch (error) {
    return { success: false, message: "Gagal menghapus data siswa." };
  }
}

function parseDateValue(val) {
  const iso = parseFlexibleDateToIso(val);
  return iso ? new Date(`${iso}T00:00:00Z`) : null;
}

export async function importSiswaBulk(siswaArray, kelasId = null, options = {}) {
  try {
    const denied = await requireAdmin("mengimpor data siswa");
    if (denied) return denied;

    if (!Array.isArray(siswaArray) || siswaArray.length === 0) {
      return { success: false, message: "Data impor kosong atau tidak valid." };
    }

    const autoMapKelas = Boolean(options?.autoMapKelas);
    const updateExisting = Boolean(options?.updateExisting);
    const fallbackKelasId = kelasId ? parseInt(kelasId) : null;

    const existingKelas = await prisma.kelas.findMany({ select: { id: true, nama: true } });
    const kelasMap = new Map(existingKelas.map((k) => [k.nama.trim().replace(/\s+/g, " ").toUpperCase(), k.id]));
    const createdClasses = [];

    const normalizedRows = [];
    let skippedNoKelas = 0;

    for (const s of siswaArray) {
      const nisn = cleanPlaceholderValue(s.nisn, { treatZeroAsEmpty: true });
      const nama = cleanPlaceholderValue(s.nama);
      if (!nisn || !nama) continue;

      let resolvedKelasId = fallbackKelasId;
      const kelasFromRow = cleanPlaceholderValue(s.diterima_kelas)?.replace(/\s+/g, " ") || null;

      if (autoMapKelas && kelasFromRow) {
        const key = kelasFromRow.toUpperCase();
        if (kelasMap.has(key)) {
          resolvedKelasId = kelasMap.get(key);
        } else {
          const created = await prisma.kelas.create({ data: { nama: kelasFromRow } });
          kelasMap.set(key, created.id);
          createdClasses.push(created.nama);
          resolvedKelasId = created.id;
        }
      }

      if (!resolvedKelasId || Number.isNaN(resolvedKelasId)) {
        skippedNoKelas++;
        continue;
      }

      const namaAyah = cleanPlaceholderValue(s.nama_ayah);
      const namaIbu = cleanPlaceholderValue(s.nama_ibu);
      const namaOrtu = cleanPlaceholderValue(s.nama_ortu) || namaAyah || namaIbu || null;

      normalizedRows.push({
        nisn,
        nama,
        gender: parseGender(s.gender),
        kelas_id: resolvedKelasId,
        nis: cleanPlaceholderValue(s.nis, { treatZeroAsEmpty: true }),
        email: cleanPlaceholderValue(s.email),
        nik: cleanPlaceholderValue(s.nik, { treatZeroAsEmpty: true }),
        kk: cleanPlaceholderValue(s.kk, { treatZeroAsEmpty: true }),
        tmp_lahir: cleanPlaceholderValue(s.tmp_lahir),
        tgl_lahir: parseDateValue(s.tgl_lahir),
        akta_lahir: cleanPlaceholderValue(s.akta_lahir, { treatZeroAsEmpty: true }),
        agama: cleanPlaceholderValue(s.agama),
        kewarganegaraan: cleanPlaceholderValue(s.kewarganegaraan),
        alamat: cleanPlaceholderValue(s.alamat),
        rt_rw: cleanPlaceholderValue(s.rt_rw),
        dusun: cleanPlaceholderValue(s.dusun),
        desa_kelurahan: cleanPlaceholderValue(s.desa_kelurahan),
        kecamatan: cleanPlaceholderValue(s.kecamatan),
        kabupaten: cleanPlaceholderValue(s.kabupaten),
        provinsi: cleanPlaceholderValue(s.provinsi),
        kode_pos: cleanPlaceholderValue(s.kode_pos, { treatZeroAsEmpty: true }),
        hp: cleanPlaceholderValue(s.hp, { treatZeroAsEmpty: true }),
        telp_rumah: cleanPlaceholderValue(s.telp_rumah, { treatZeroAsEmpty: true }),
        hp_ortu: cleanPlaceholderValue(s.hp_ortu, { treatZeroAsEmpty: true }),
        nama_ortu: namaOrtu,
        nama_ayah: namaAyah,
        nik_ayah: cleanPlaceholderValue(s.nik_ayah, { treatZeroAsEmpty: true }),
        nama_ibu: namaIbu,
        nik_ibu: cleanPlaceholderValue(s.nik_ibu, { treatZeroAsEmpty: true }),
        pekerjaan_ortu: cleanPlaceholderValue(s.pekerjaan_ortu),
        ekskul: cleanPlaceholderValue(s.ekskul),
        diterima_kelas: kelasFromRow,
        diterima_tanggal: parseDateValue(s.diterima_tanggal),
        asal_sekolah_pindahan: cleanPlaceholderValue(s.asal_sekolah_pindahan),
        alasan_pindah: cleanPlaceholderValue(s.alasan_pindah),
        catatan: cleanPlaceholderValue(s.catatan),
        status: cleanPlaceholderValue(s.status) || "Aktif",
      });
    }

    if (normalizedRows.length === 0) {
      return {
        success: false,
        message: skippedNoKelas > 0
          ? "Gagal impor: Kolom Diterima Kelas tidak ditemukan dan kelas tujuan belum dipilih."
          : "Tidak ada baris data siswa valid (wajib memiliki NISN dan Nama Lengkap).",
      };
    }

    const existingStudents = await prisma.siswa.findMany({
      where: { nisn: { in: normalizedRows.map((r) => r.nisn) } },
      select: { id: true, nisn: true, nis: true, email: true, hp_ortu: true, nama_ortu: true },
    });
    const existingMap = new Map(existingStudents.map((e) => [e.nisn, e]));

    const toInsert = normalizedRows.filter((r) => !existingMap.has(r.nisn));
    let insertedCount = 0;
    if (toInsert.length > 0) {
      const result = await prisma.siswa.createMany({
        data: toInsert,
        skipDuplicates: true,
      });
      insertedCount = result.count;
    }

    let updatedCount = 0;
    if (updateExisting) {
      const toUpdate = normalizedRows.filter((r) => existingMap.has(r.nisn));
      const CHUNK_SIZE = 20;
      for (let i = 0; i < toUpdate.length; i += CHUNK_SIZE) {
        const chunk = toUpdate.slice(i, i + CHUNK_SIZE);
        const results = await Promise.all(
          chunk.map(async (row) => {
            const existing = existingMap.get(row.nisn);
            const updateData = { ...row };
            delete updateData.nisn;
            // Jaga data kontak/identitas lama bila Excel kosong
            if (!updateData.nis && existing.nis) updateData.nis = existing.nis;
            if (!updateData.email && existing.email) updateData.email = existing.email;
            if (!updateData.hp_ortu && existing.hp_ortu) updateData.hp_ortu = existing.hp_ortu;
            if (!updateData.nama_ortu && existing.nama_ortu) updateData.nama_ortu = existing.nama_ortu;
            try {
              await prisma.siswa.update({ where: { id: existing.id }, data: updateData });
              return 1;
            } catch {
              return 0;
            }
          })
        );
        updatedCount += results.reduce((sum, v) => sum + v, 0);
      }
    }

    revalidatePath("/beranda/master/siswa");
    revalidatePath("/beranda/master/kelas");
    revalidatePath("/beranda/maps");

    const skippedCount = normalizedRows.length - insertedCount - updatedCount + skippedNoKelas;
    return {
      success: true,
      count: insertedCount,
      updatedCount,
      skippedCount,
      createdClasses,
    };
  } catch (error) {
    return { success: false, message: error.message };
  }
}
