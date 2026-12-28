export function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
}

export function isPdfFile(file) {
  return Boolean(
    file && (file.type?.toLowerCase().includes("pdf") || file.name?.toLowerCase().endsWith(".pdf"))
  );
}

export function isHeicExtensionOrMime(file) {
  if (!file) return false;
  const type = (file.type || "").toLowerCase();
  const name = (file.name || "").toLowerCase();
  return type.includes("heic") || type.includes("heif") || name.endsWith(".heic") || name.endsWith(".heif");
}

export function isSupportedImageFile(file) {
  if (!file) return false;
  const type = (file.type || "").toLowerCase();
  const name = (file.name || "").toLowerCase();
  return (
    type.startsWith("image/") ||
    /\.(jpe?g|png|webp|gif|bmp|heic|heif)$/i.test(name)
  );
}

async function checkIsHeicBytes(file) {
  try {
    const headerBuf = await file.slice(0, 16).arrayBuffer();
    const brand = new TextDecoder("utf-8").decode(headerBuf.slice(8, 12)).replace(/\0/g, " ").trim();
    return ["mif1", "msf1", "heic", "heix", "hevc", "hevx"].includes(brand);
  } catch {
    return false;
  }
}

/**
 * Mengonversi file HEIC/HEIF (iPhone) menjadi JPEG/PNG di browser jika diperlukan.
 * File gambar standar dikembalikan langsung tanpa modifikasi.
 */
export async function normalizeImageFile(file, outputType = "image/jpeg", quality = 0.92) {
  const needsHeicCheck = isHeicExtensionOrMime(file) || !file.type;
  const heicDetected = needsHeicCheck ? (isHeicExtensionOrMime(file) || (await checkIsHeicBytes(file))) : false;

  if (!heicDetected) {
    return { blob: file, name: file.name, convertedFromHeic: false };
  }

  const { heicTo } = await import("heic-to/csp");
  const convertedBlob = await heicTo({
    blob: file,
    type: outputType,
    quality: outputType === "image/png" ? undefined : quality,
  });

  const ext = outputType === "image/png" ? "png" : "jpg";
  const baseName = (file.name || "iphone-photo").replace(/\.(heic|heif)$/i, "");
  return {
    blob: convertedBlob,
    name: `${baseName}.${ext}`,
    convertedFromHeic: true,
  };
}

/**
 * Mengubah Blob gambar (JPG, PNG, WEBP, GIF, BMP, dll) menjadi bytes siap embed untuk pdf-lib.
 */
export async function imageBlobToPdfPayload(blob, mimeHint = "") {
  const mime = (mimeHint || blob.type || "").toLowerCase();
  if (mime === "image/jpeg" || mime === "image/jpg") {
    return { kind: "jpg", bytes: await blob.arrayBuffer() };
  }
  if (mime === "image/png") {
    return { kind: "png", bytes: await blob.arrayBuffer() };
  }

  // Fallback decode via canvas untuk WEBP / format lain -> JPEG
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Gagal membaca gambar"));
      el.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    const ctx = canvas.getContext("2d", { alpha: false });
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0);

    const jpgBlob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
    canvas.width = 0;
    canvas.height = 0;
    if (!jpgBlob) throw new Error("Gagal mengonversi gambar ke JPEG");
    return { kind: "jpg", bytes: await jpgBlob.arrayBuffer() };
  } finally {
    URL.revokeObjectURL(url);
  }
}
