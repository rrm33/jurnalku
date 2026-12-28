"use client";

import { useEffect, useRef, useState } from "react";
import { PDFDocument } from "pdf-lib";
import Swal from "sweetalert2";
import { FileImage, Download, Upload, Trash2, ArrowUpDown } from "lucide-react";
import InlinePdfPreview from "@/components/InlinePdfPreview";
import {
  formatBytes,
  imageBlobToPdfPayload,
  isHeicExtensionOrMime,
  isSupportedImageFile,
  normalizeImageFile,
} from "@/utils/browser-media";

export default function ImageToPdfTool() {
  const [images, setImages] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const [previewPdfBytes, setPreviewPdfBytes] = useState(null);
  const [isBuildingPdf, setIsBuildingPdf] = useState(false);
  const imagesRef = useRef([]);
  const cachedRef = useRef({ key: "", bytes: null });

  useEffect(() => {
    imagesRef.current = images;
  }, [images]);

  useEffect(() => {
    return () => {
      imagesRef.current.forEach((img) => {
        if (img.preview) URL.revokeObjectURL(img.preview);
      });
    };
  }, []);

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const processFiles = async (files) => {
    const validFiles = Array.from(files).filter((file) => isSupportedImageFile(file));

    if (validFiles.length === 0) {
      Swal.fire("Format tidak didukung", "Harap masukkan file gambar (JPG, PNG, WEBP, atau HEIC iPhone)", "error");
      return;
    }

    const hasPotentialHeic = validFiles.some((f) => isHeicExtensionOrMime(f) || !f.type);
    if (hasPotentialHeic) {
      Swal.fire({
        title: "Memproses foto...",
        text: "Mengonversi foto HEIC iPhone agar siap dijadikan PDF",
        allowOutsideClick: false,
        didOpen: () => Swal.showLoading(),
      });
    }

    try {
      const prepared = [];
      for (const file of validFiles) {
        const { blob, name } = await normalizeImageFile(file, "image/jpeg", 0.92);
        prepared.push({
          blob,
          name: name || file.name,
          mimeType: blob.type || file.type,
          size: blob.size,
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
          preview: URL.createObjectURL(blob),
        });
      }
      setImages((prev) => [...prev, ...prepared]);
      if (hasPotentialHeic) Swal.close();
    } catch (err) {
      console.error(err);
      Swal.fire("Error", "Sebagian gambar (HEIC) gagal dibaca. Pastikan file gambar valid.", "error");
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processFiles(e.dataTransfer.files);
    }
  };

  const onSelectFile = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      processFiles(e.target.files);
      e.target.value = "";
    }
  };

  const removeImage = (id) => {
    setImages((prev) => {
      const target = prev.find((img) => img.id === id);
      if (target?.preview) URL.revokeObjectURL(target.preview);
      return prev.filter((img) => img.id !== id);
    });
  };

  const clearAllImages = () => {
    images.forEach((img) => {
      if (img.preview) URL.revokeObjectURL(img.preview);
    });
    setImages([]);
    setPreviewPdfBytes(null);
    cachedRef.current = { key: "", bytes: null };
  };

  const moveUp = (index) => {
    if (index === 0) return;
    setImages((prev) => {
      const next = [...prev];
      [next[index - 1], next[index]] = [next[index], next[index - 1]];
      return next;
    });
  };

  const moveDown = (index) => {
    setImages((prev) => {
      if (index >= prev.length - 1) return prev;
      const next = [...prev];
      [next[index + 1], next[index]] = [next[index], next[index + 1]];
      return next;
    });
  };

  const buildPdfBytes = async (list) => {
    const key = list.map((item) => item.id).join("|");
    if (cachedRef.current.key === key && cachedRef.current.bytes) {
      return cachedRef.current.bytes;
    }

    const pdfDoc = await PDFDocument.create();
    for (const imgData of list) {
      const payload = await imageBlobToPdfPayload(imgData.blob, imgData.mimeType);
      const pdfImage =
        payload.kind === "png"
          ? await pdfDoc.embedPng(payload.bytes)
          : await pdfDoc.embedJpg(payload.bytes);

      const page = pdfDoc.addPage([pdfImage.width, pdfImage.height]);
      page.drawImage(pdfImage, {
        x: 0,
        y: 0,
        width: pdfImage.width,
        height: pdfImage.height,
      });
    }

    const bytes = await pdfDoc.save({ useObjectStreams: true });
    cachedRef.current = { key, bytes };
    return bytes;
  };

  useEffect(() => {
    if (images.length === 0) {
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsBuildingPdf(true);
      try {
        const bytes = await buildPdfBytes(images);
        if (!cancelled) setPreviewPdfBytes(bytes);
      } catch (err) {
        console.error(err);
      } finally {
        if (!cancelled) setIsBuildingPdf(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [images]);

  const generatePdf = async () => {
    if (images.length === 0) return;

    try {
      Swal.fire({ title: "Membuat PDF...", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
      const pdfBytes = await buildPdfBytes(images);
      setPreviewPdfBytes(pdfBytes);

      const blob = new Blob([pdfBytes], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);

      const a = document.createElement("a");
      a.href = url;
      a.download = `gabungan-gambar-${new Date().getTime()}.pdf`;
      a.click();
      URL.revokeObjectURL(url);

      Swal.close();
    } catch (err) {
      console.error(err);
      Swal.fire("Error", "Gagal membuat PDF. Pastikan semua file gambar valid.", "error");
    }
  };

  return (
    <div className="max-w-6xl mx-auto pb-16 animate-in fade-in zoom-in-95 duration-500">
      <div className="bg-white rounded-3xl p-6 md:p-8 border border-slate-200 shadow-sm mb-8 relative overflow-hidden">
        <h1 className="text-2xl font-extrabold text-slate-800 mb-2">Gambar ke PDF</h1>
        <p className="text-slate-500 mb-6 text-sm">
          Gabungkan beberapa gambar (JPG, PNG, WEBP, atau HEIC iPhone) menjadi satu file PDF dengan preview langsung.
        </p>

        <div className="space-y-6">
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`border-2 border-dashed rounded-2xl p-6 text-center transition-colors ${isDragging ? "border-blue-500 bg-blue-50" : "border-slate-200 hover:bg-slate-50"}`}
          >
            <input
              type="file"
              accept="image/*,.heic,.heif"
              multiple
              onChange={onSelectFile}
              className="hidden"
              id="img-to-pdf-upload"
            />
            <label htmlFor="img-to-pdf-upload" className="cursor-pointer flex flex-col items-center gap-3">
              <div className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors ${isDragging ? "bg-blue-600 text-white" : "bg-blue-100 text-blue-600"}`}>
                <Upload size={20} />
              </div>
              <div>
                <span className="font-bold text-slate-600 block">Klik atau Tarik Beberapa Gambar ke sini</span>
                <span className="text-xs text-slate-400">Mendukung JPG, PNG, WEBP, dan HEIC / HEIF (iPhone)</span>
              </div>
            </label>
          </div>

          {images.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 bg-slate-50 border border-slate-200 p-4 rounded-2xl">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="font-bold text-slate-700 flex items-center gap-2 text-sm">
                    <FileImage size={18} /> Daftar Gambar ({images.length})
                  </h3>
                  <button onClick={clearAllImages} className="text-xs font-bold text-rose-500 hover:text-rose-700">
                    Hapus Semua
                  </button>
                </div>

                <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                  {images.map((img, idx) => (
                    <div key={img.id} className="flex items-center gap-3 bg-white p-2.5 rounded-xl border border-slate-200 shadow-sm">
                      <div className="font-bold text-slate-400 w-5 text-center text-xs">{idx + 1}</div>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={img.preview} alt="preview" className="w-14 h-14 object-cover rounded-lg border border-slate-100 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-slate-700 truncate">{img.name}</p>
                        <p className="text-[11px] text-slate-400">{formatBytes(img.size)}</p>
                      </div>
                      <div className="flex flex-col gap-1">
                        <button onClick={() => moveUp(idx)} disabled={idx === 0} className="p-1 text-slate-400 hover:text-blue-500 disabled:opacity-30 disabled:cursor-not-allowed bg-slate-50 rounded">
                          <ArrowUpDown size={13} className="rotate-180" />
                        </button>
                        <button onClick={() => moveDown(idx)} disabled={idx === images.length - 1} className="p-1 text-slate-400 hover:text-blue-500 disabled:opacity-30 disabled:cursor-not-allowed bg-slate-50 rounded">
                          <ArrowUpDown size={13} />
                        </button>
                      </div>
                      <button onClick={() => removeImage(img.id)} className="p-1.5 text-rose-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="pt-4 mt-4 border-t border-slate-200">
                  <button
                    onClick={generatePdf}
                    disabled={isBuildingPdf}
                    className="w-full flex justify-center items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl transition-all shadow-md disabled:opacity-50"
                  >
                    <Download size={18} /> Download 1 File PDF
                  </button>
                </div>
              </div>

              <div className="lg:col-span-7">
                <InlinePdfPreview
                  pdfBytes={previewPdfBytes}
                  loading={isBuildingPdf}
                  loadingText="Menyusun preview PDF..."
                  title="Live Preview Gabungan PDF"
                  subtitle={`${images.length} halaman siap diunduh`}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
