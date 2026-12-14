import fs from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";
import { prisma } from "@/lib/prisma";

const ALLOWED_IMAGE_EXT = new Set([".jpg", ".jpeg", ".png", ".webp"]);

export async function saveImageToUploads(file, subFolder) {
  if (!file || typeof file.arrayBuffer !== "function" || file.size === 0) {
    return null;
  }

  const rawExt = path.extname(file.name || "").toLowerCase();
  const ext = ALLOWED_IMAGE_EXT.has(rawExt) ? rawExt : ".jpg";
  const filename = `${Date.now()}-${randomUUID().slice(0, 8)}${ext}`;
  const uploadDir = path.join(process.cwd(), "public", "uploads", subFolder);
  await fs.mkdir(uploadDir, { recursive: true });

  const buffer = Buffer.from(await file.arrayBuffer());
  await fs.writeFile(path.join(uploadDir, filename), buffer);

  return `/uploads/${subFolder}/${filename}`;
}

export async function deleteUploadIfOwned(urlPath, expectedPrefix, checkCatatanReference = false) {
  if (!urlPath || typeof urlPath !== "string" || !urlPath.startsWith(expectedPrefix)) {
    return;
  }
  const safeName = path.basename(urlPath);
  if (checkCatatanReference) {
    const refCount = await prisma.catatanBk.count({
      where: { foto_kegiatan: { contains: safeName } },
    });
    if (refCount > 0) return;
  }
  const fullPath = path.join(process.cwd(), "public", expectedPrefix.replace(/^\/+/, ""), safeName);
  try {
    await fs.unlink(fullPath);
  } catch {
    // Abaikan jika file sudah tidak ada
  }
}
