/**
 * Mengompres gambar di sisi browser sebelum diunggah agar ukuran hemat
 * namun detail foto tetap tajam untuk tampilan web maupun cetak PDF.
 */
export async function compressImageHighQuality(file, options = {}) {
  const {
    maxDimension = 1600,
    quality = 0.86,
    preservePng = false,
  } = options;

  if (!file || !file.type?.startsWith("image/")) {
    throw new Error("File harus berupa gambar (JPG, PNG, WebP).");
  }

  const targetMime = preservePng && file.type === "image/png" ? "image/png" : "image/jpeg";
  const ext = targetMime === "image/png" ? "png" : "jpg";

  const imgBitmap = await loadImageForCanvas(file);
  const origW = imgBitmap.width;
  const origH = imgBitmap.height;

  let targetW = origW;
  let targetH = origH;
  if (origW > maxDimension || origH > maxDimension) {
    if (origW >= origH) {
      targetW = maxDimension;
      targetH = Math.round((origH * maxDimension) / origW);
    } else {
      targetH = maxDimension;
      targetW = Math.round((origW * maxDimension) / origH);
    }
  }

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, targetW);
  canvas.height = Math.max(1, targetH);
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Browser tidak mendukung pemrosesan kanvas gambar.");
  }

  if (targetMime === "image/jpeg") {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(imgBitmap.source, 0, 0, canvas.width, canvas.height);
  if (imgBitmap.cleanup) imgBitmap.cleanup();

  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (!b) reject(new Error("Gagal mengompres gambar."));
        else resolve(b);
      },
      targetMime,
      targetMime === "image/jpeg" ? quality : undefined
    );
  });

  const baseName = (file.name || "foto").replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9_-]/g, "_");
  const compressedFile = new File([blob], `${baseName}.${ext}`, { type: targetMime });

  return {
    file: compressedFile,
    originalSize: file.size,
    compressedSize: compressedFile.size,
    width: canvas.width,
    height: canvas.height,
  };
}

async function loadImageForCanvas(file) {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fallback ke HTMLImageElement jika browser lama tidak mendukung opsi orientation
    }
  }

  const url = URL.createObjectURL(file);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      resolve({
        source: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        cleanup: () => URL.revokeObjectURL(url),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Gagal membaca file gambar."));
    };
    img.src = url;
  });
}

export function formatBytes(bytes) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
