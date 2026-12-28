"use client";

import { useEffect, useMemo, useState } from "react";
import { PDFDocument, degrees } from "pdf-lib";
import Swal from "sweetalert2";
import {
  Layers,
  Scissors,
  Upload,
  Download,
  Trash2,
  FileText,
  RotateCw,
  RotateCcw,
  RefreshCw,
} from "lucide-react";
import InlinePdfPreview from "@/components/InlinePdfPreview";
import { formatBytes, isPdfFile } from "@/utils/browser-media";

const normalizeAngle = (deg) => ((deg % 360) + 360) % 360;

const parsePageRange = (rangeStr, maxPages) => {
  const pages = new Set();
  const parts = rangeStr.split(",");

  for (let part of parts) {
    part = part.trim();
    if (!part) continue;

    if (part.includes("-")) {
      const [start, end] = part.split("-").map((num) => parseInt(num.trim(), 10));
      if (!isNaN(start) && !isNaN(end) && start <= end) {
        for (let i = start; i <= end; i++) {
          if (i > 0 && i <= maxPages) pages.add(i - 1);
        }
      }
    } else {
      const pageNum = parseInt(part, 10);
      if (!isNaN(pageNum) && pageNum > 0 && pageNum <= maxPages) {
        pages.add(pageNum - 1);
      }
    }
  }
  return Array.from(pages).sort((a, b) => a - b);
};

export default function PdfTools() {
  const [mode, setMode] = useState("merge"); // "merge" | "split" | "rotate"
  const [isDragging, setIsDragging] = useState(false);

  // State for Merge
  const [mergeFiles, setMergeFiles] = useState([]);
  const [isMerging, setIsMerging] = useState(false);
  const [mergePreviewBytes, setMergePreviewBytes] = useState(null);
  const [mergeTotalPages, setMergeTotalPages] = useState(0);
  const [dragItemIndex, setDragItemIndex] = useState(null);
  const [dragOverItemIndex, setDragOverItemIndex] = useState(null);

  // State for Split
  const [splitFile, setSplitFile] = useState(null);
  const [splitSourceBytes, setSplitSourceBytes] = useState(null);
  const [pageRange, setPageRange] = useState("");
  const [isSplitting, setIsSplitting] = useState(false);
  const [pdfTotalPages, setPdfTotalPages] = useState(0);
  const [splitPreviewBytes, setSplitPreviewBytes] = useState(null);

  // State for Rotate
  const [rotateFile, setRotateFile] = useState(null);
  const [rotatePagesInfo, setRotatePagesInfo] = useState([]); // [{ pageNum, isLandscape }]
  const [pageRotations, setPageRotations] = useState([]); // extra delta degrees (0, 90, 180, 270)
  const [rotateRange, setRotateRange] = useState("");
  const [isRotating, setIsRotating] = useState(false);
  const [rotatePreviewBytes, setRotatePreviewBytes] = useState(null);

  const downloadBlob = (bytes, filename) => {
    const blob = new Blob([bytes], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  // --- MERGE LOGIC ---
  const addMergeFiles = (fileList) => {
    const newFiles = Array.from(fileList || []).filter((f) => isPdfFile(f));
    if (newFiles.length === 0) {
      Swal.fire("Gagal", "Harap masukkan minimal 1 file PDF", "error");
      return;
    }
    setMergeFiles((prev) => [...prev, ...newFiles]);
  };

  const handleMergeUpload = (e) => {
    if (e.target.files?.length) {
      addMergeFiles(e.target.files);
      e.target.value = "";
    }
  };

  const removeMergeFile = (index) => {
    setMergeFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleDragStart = (index) => {
    setDragItemIndex(index);
  };

  const handleDragEnter = (index) => {
    setDragOverItemIndex(index);
  };

  const handleDragEnd = () => {
    if (dragItemIndex !== null && dragOverItemIndex !== null && dragItemIndex !== dragOverItemIndex) {
      const next = [...mergeFiles];
      const [draggedItem] = next.splice(dragItemIndex, 1);
      next.splice(dragOverItemIndex, 0, draggedItem);
      setMergeFiles(next);
    }
    setDragItemIndex(null);
    setDragOverItemIndex(null);
  };

  useEffect(() => {
    if (mergeFiles.length === 0) {
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsMerging(true);
      try {
        const mergedPdf = await PDFDocument.create();
        for (const file of mergeFiles) {
          const arrayBuffer = await file.arrayBuffer();
          const pdf = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
          const copiedPages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
          copiedPages.forEach((page) => mergedPdf.addPage(page));
        }
        const pdfBytes = await mergedPdf.save({ useObjectStreams: true });
        if (!cancelled) {
          setMergePreviewBytes(pdfBytes);
          setMergeTotalPages(mergedPdf.getPageCount());
        }
      } catch (err) {
        console.error(err);
        if (!cancelled) {
          setMergePreviewBytes(null);
          setMergeTotalPages(0);
        }
      } finally {
        if (!cancelled) setIsMerging(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [mergeFiles]);

  const processMerge = async () => {
    if (mergeFiles.length < 2) {
      Swal.fire("Kurang File", "Pilih minimal 2 file PDF untuk digabungkan.", "warning");
      return;
    }

    if (mergePreviewBytes && !isMerging) {
      downloadBlob(mergePreviewBytes, "Gabungan-PDF.pdf");
      Swal.fire("Berhasil!", "File PDF berhasil digabungkan.", "success");
      return;
    }

    setIsMerging(true);
    try {
      const mergedPdf = await PDFDocument.create();
      for (const file of mergeFiles) {
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
        const copiedPages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
        copiedPages.forEach((page) => mergedPdf.addPage(page));
      }
      const pdfBytes = await mergedPdf.save({ useObjectStreams: true });
      setMergePreviewBytes(pdfBytes);
      setMergeTotalPages(mergedPdf.getPageCount());
      downloadBlob(pdfBytes, "Gabungan-PDF.pdf");
      Swal.fire("Berhasil!", "File PDF berhasil digabungkan.", "success");
    } catch (err) {
      console.error(err);
      Swal.fire("Error", "Gagal menggabungkan PDF. Pastikan file tidak dipassword.", "error");
    } finally {
      setIsMerging(false);
    }
  };

  // --- SPLIT LOGIC ---
  const loadSplitPdfFile = async (file) => {
    if (!isPdfFile(file)) {
      Swal.fire("Gagal", "Harap pilih file PDF", "error");
      return;
    }
    try {
      const arrayBuffer = await file.arrayBuffer();
      const rawBytes = new Uint8Array(arrayBuffer);
      const pdf = await PDFDocument.load(rawBytes, { ignoreEncryption: true });
      setSplitFile(file);
      setSplitSourceBytes(rawBytes);
      setSplitPreviewBytes(rawBytes);
      setPdfTotalPages(pdf.getPageCount());
      setPageRange("");
    } catch (err) {
      console.error(err);
      Swal.fire("Gagal Membaca", "Pastikan PDF valid dan tidak dipassword.", "error");
      setSplitFile(null);
      setSplitSourceBytes(null);
      setSplitPreviewBytes(null);
      setPdfTotalPages(0);
    }
  };

  const handleSplitUpload = async (e) => {
    const file = e.target.files?.[0];
    if (file) {
      await loadSplitPdfFile(file);
      e.target.value = "";
    }
  };

  const splitSelectedIndices = useMemo(() => {
    if (!pageRange.trim() || pdfTotalPages === 0) return [];
    return parsePageRange(pageRange, pdfTotalPages);
  }, [pageRange, pdfTotalPages]);

  useEffect(() => {
    if (!splitSourceBytes || !pageRange.trim() || splitSelectedIndices.length === 0) return;

    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsSplitting(true);
      try {
        const pdf = await PDFDocument.load(splitSourceBytes, { ignoreEncryption: true });
        const newPdf = await PDFDocument.create();
        const copiedPages = await newPdf.copyPages(pdf, splitSelectedIndices);
        copiedPages.forEach((page) => newPdf.addPage(page));
        const pdfBytes = await newPdf.save({ useObjectStreams: true });
        if (!cancelled) setSplitPreviewBytes(pdfBytes);
      } catch (err) {
        console.error(err);
      } finally {
        if (!cancelled) setIsSplitting(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [splitSourceBytes, pageRange, splitSelectedIndices]);

  const effectiveSplitPreviewBytes = !splitSourceBytes
    ? null
    : !pageRange.trim()
    ? splitSourceBytes
    : splitSelectedIndices.length === 0
    ? null
    : splitPreviewBytes;

  const processSplit = async () => {
    if (!splitFile || !pageRange.trim()) {
      Swal.fire("Data Kurang", "Pilih file PDF dan isi rentang halaman.", "warning");
      return;
    }

    if (splitSelectedIndices.length === 0) {
      Swal.fire("Halaman Tidak Valid", "Rentang halaman yang dimasukkan salah atau melebihi batas.", "error");
      return;
    }

    if (splitPreviewBytes && !isSplitting) {
      const baseName = splitFile.name.replace(/\.pdf$/i, "") || "Hasil";
      downloadBlob(splitPreviewBytes, `${baseName}-pisah.pdf`);
      Swal.fire("Berhasil!", "Halaman PDF berhasil diambil/dipisah.", "success");
      return;
    }

    setIsSplitting(true);
    try {
      const arrayBuffer = await splitFile.arrayBuffer();
      const pdf = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
      const newPdf = await PDFDocument.create();
      const copiedPages = await newPdf.copyPages(pdf, splitSelectedIndices);
      copiedPages.forEach((page) => newPdf.addPage(page));
      const pdfBytes = await newPdf.save({ useObjectStreams: true });
      const baseName = splitFile.name.replace(/\.pdf$/i, "") || "Hasil";
      downloadBlob(pdfBytes, `${baseName}-pisah.pdf`);
      Swal.fire("Berhasil!", "Halaman PDF berhasil diambil/dipisah.", "success");
    } catch (err) {
      console.error(err);
      Swal.fire("Error", "Gagal memproses PDF.", "error");
    } finally {
      setIsSplitting(false);
    }
  };

  // --- ROTATE LOGIC ---
  const loadRotatePdfFile = async (file) => {
    if (!isPdfFile(file)) {
      Swal.fire("Gagal", "Harap pilih file PDF", "error");
      return;
    }

    try {
      const arrayBuffer = await file.arrayBuffer();
      const rawBytes = new Uint8Array(arrayBuffer);
      const pdf = await PDFDocument.load(rawBytes, { ignoreEncryption: true });
      const pages = pdf.getPages();
      const info = pages.map((page, idx) => {
        const { width, height } = page.getSize();
        const baseAngle = normalizeAngle(page.getRotation()?.angle || 0);
        const isLandscape = baseAngle === 90 || baseAngle === 270 ? height > width : width > height;
        return { pageNum: idx + 1, isLandscape };
      });
      setRotateFile(file);
      setRotatePagesInfo(info);
      setPageRotations(new Array(pages.length).fill(0));
      setRotatePreviewBytes(rawBytes);
      setRotateRange("");
    } catch (err) {
      console.error(err);
      Swal.fire("Gagal Membaca", "Pastikan PDF valid dan tidak dipassword.", "error");
      setRotateFile(null);
      setRotatePagesInfo([]);
      setPageRotations([]);
      setRotatePreviewBytes(null);
    }
  };

  const handleRotateUpload = async (e) => {
    const file = e.target.files?.[0];
    if (file) {
      await loadRotatePdfFile(file);
      e.target.value = "";
    }
  };

  const applyRotationDelta = (delta) => {
    const targets = rotateRange.trim()
      ? parsePageRange(rotateRange, rotatePagesInfo.length)
      : rotatePagesInfo.map((_, i) => i);

    if (targets.length === 0) {
      Swal.fire("Halaman Tidak Valid", "Rentang halaman tidak valid. Contoh: 1, 3-5", "warning");
      return;
    }
    const targetSet = new Set(targets);
    setPageRotations((prev) =>
      prev.map((deg, idx) => (targetSet.has(idx) ? normalizeAngle(deg + delta) : deg))
    );
  };

  const rotateSinglePage = (index, delta) => {
    setPageRotations((prev) =>
      prev.map((deg, idx) => (idx === index ? normalizeAngle(deg + delta) : deg))
    );
  };

  const resetAllRotations = () => {
    setPageRotations(new Array(rotatePagesInfo.length).fill(0));
  };

  const buildRotatedPdfBytes = async () => {
    const arrayBuffer = await rotateFile.arrayBuffer();
    const pdf = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
    const pages = pdf.getPages();
    pages.forEach((page, idx) => {
      const delta = pageRotations[idx] || 0;
      if (delta !== 0) {
        const current = page.getRotation()?.angle || 0;
        page.setRotation(degrees(normalizeAngle(current + delta)));
      }
    });
    return pdf.save({ useObjectStreams: true });
  };

  useEffect(() => {
    if (!rotateFile || pageRotations.length === 0) return;

    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsRotating(true);
      try {
        const pdfBytes = await buildRotatedPdfBytes();
        if (!cancelled) setRotatePreviewBytes(pdfBytes);
      } catch (err) {
        console.error(err);
      } finally {
        if (!cancelled) setIsRotating(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rotateFile, pageRotations]);

  const processRotate = async () => {
    if (!rotateFile) {
      Swal.fire("Data Kurang", "Pilih file PDF terlebih dahulu.", "warning");
      return;
    }
    if (pageRotations.every((deg) => deg === 0)) {
      Swal.fire("Belum Diputar", "Putar minimal 1 halaman sebelum mengunduh PDF.", "info");
      return;
    }

    const baseName = rotateFile.name.replace(/\.pdf$/i, "") || "Hasil-Rotate";
    if (rotatePreviewBytes && !isRotating) {
      downloadBlob(rotatePreviewBytes, `${baseName}-rotated.pdf`);
      Swal.fire("Berhasil!", "File PDF berhasil di-rotate dan diunduh.", "success");
      return;
    }

    setIsRotating(true);
    try {
      const pdfBytes = await buildRotatedPdfBytes();
      setRotatePreviewBytes(pdfBytes);
      downloadBlob(pdfBytes, `${baseName}-rotated.pdf`);
      Swal.fire("Berhasil!", "File PDF berhasil di-rotate dan diunduh.", "success");
    } catch (err) {
      console.error(err);
      Swal.fire("Error", "Gagal memproses rotate PDF.", "error");
    } finally {
      setIsRotating(false);
    }
  };

  // --- SHARED DROP HANDLERS ---
  const handleZoneDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleZoneDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleZoneDrop = async (e, targetMode) => {
    e.preventDefault();
    setIsDragging(false);
    const files = e.dataTransfer?.files;
    if (!files || files.length === 0) return;

    if (targetMode === "merge") {
      addMergeFiles(files);
    } else if (targetMode === "split") {
      await loadSplitPdfFile(files[0]);
    } else if (targetMode === "rotate") {
      await loadRotatePdfFile(files[0]);
    }
  };

  return (
    <div className="max-w-6xl mx-auto pb-16 animate-in fade-in zoom-in-95 duration-500">
      <div className="bg-white rounded-3xl p-6 md:p-8 border border-slate-200 shadow-sm mb-8">
        <h1 className="text-2xl font-extrabold text-slate-800 mb-2">Manajemen PDF</h1>
        <p className="text-slate-500 mb-6 text-sm">
          Gabungkan beberapa PDF, ambil halaman tertentu, atau putar orientasi halaman PDF (rotate) dengan drag & drop dan live preview instan di browser.
        </p>

        {/* Mode Selector */}
        <div className="flex flex-wrap justify-center bg-slate-100 p-1.5 rounded-xl mb-8 w-fit mx-auto shadow-inner gap-1">
          <button
            onClick={() => { setMode("merge"); setIsDragging(false); }}
            className={`flex items-center gap-2 py-2.5 px-5 rounded-lg text-sm font-bold transition-all ${mode === "merge" ? "bg-white text-indigo-600 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
          >
            <Layers size={18} /> Gabung PDF
          </button>
          <button
            onClick={() => { setMode("split"); setIsDragging(false); }}
            className={`flex items-center gap-2 py-2.5 px-5 rounded-lg text-sm font-bold transition-all ${mode === "split" ? "bg-white text-indigo-600 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
          >
            <Scissors size={18} /> Pisah / Ambil Halaman
          </button>
          <button
            onClick={() => { setMode("rotate"); setIsDragging(false); }}
            className={`flex items-center gap-2 py-2.5 px-5 rounded-lg text-sm font-bold transition-all ${mode === "rotate" ? "bg-white text-indigo-600 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
          >
            <RotateCw size={18} /> Rotate PDF
          </button>
        </div>

        {/* MERGE UI */}
        {mode === "merge" && (
          <div className="space-y-6">
            <div
              onDragOver={handleZoneDragOver}
              onDragLeave={handleZoneDragLeave}
              onDrop={(e) => handleZoneDrop(e, "merge")}
              className={`border-2 border-dashed rounded-2xl p-6 text-center transition-colors ${isDragging ? "border-indigo-500 bg-indigo-50" : "border-indigo-200 bg-indigo-50/50 hover:bg-indigo-50"}`}
            >
              <input type="file" accept="application/pdf,.pdf" multiple onChange={handleMergeUpload} className="hidden" id="merge-upload" />
              <label htmlFor="merge-upload" className="cursor-pointer flex flex-col items-center gap-3">
                <div className={`w-14 h-14 rounded-full flex items-center justify-center transition-colors ${isDragging ? "bg-indigo-600 text-white" : "bg-indigo-100 text-indigo-600"}`}>
                  <Upload size={24} />
                </div>
                <div>
                  <span className="font-bold text-slate-700 block text-lg">Klik atau Tarik (Drag & Drop) File PDF ke sini</span>
                  <span className="text-sm text-slate-500">Bisa drop atau pilih lebih dari satu file sekaligus</span>
                </div>
              </label>
            </div>

            {mergeFiles.length > 0 && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div
                  onDragOver={(e) => {
                    if (dragItemIndex === null) handleZoneDragOver(e);
                  }}
                  onDrop={(e) => {
                    if (dragItemIndex === null && e.dataTransfer?.files?.length) {
                      handleZoneDrop(e, "merge");
                    }
                  }}
                  className="lg:col-span-5 bg-slate-50 p-5 rounded-2xl border border-slate-200"
                >
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-bold text-slate-700 flex items-center gap-2">
                      <FileText size={18} /> File Terpilih ({mergeFiles.length})
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setMergeFiles([]);
                        setMergePreviewBytes(null);
                        setMergeTotalPages(0);
                      }}
                      className="text-xs font-bold text-rose-500 hover:text-rose-700"
                    >
                      Hapus Semua
                    </button>
                  </div>
                  <p className="text-xs text-slate-500 mb-4">Tahan dan geser (drag & drop) item ke atas/bawah untuk mengubah urutan PDF.</p>
                  <div className="space-y-2 mb-5 max-h-[380px] overflow-y-auto pr-1">
                    {mergeFiles.map((f, i) => (
                      <div
                        key={`${f.name}-${f.size}-${i}`}
                        draggable
                        onDragStart={() => handleDragStart(i)}
                        onDragEnter={() => handleDragEnter(i)}
                        onDragEnd={handleDragEnd}
                        onDragOver={(e) => e.preventDefault()}
                        className={`flex items-center justify-between bg-white p-3 rounded-xl border shadow-sm cursor-move transition-all ${dragItemIndex === i ? "opacity-50 border-indigo-400" : "border-slate-200 hover:border-indigo-300"}`}
                      >
                        <div className="flex items-center gap-3 overflow-hidden">
                          <div className="text-slate-400 cursor-grab active:cursor-grabbing shrink-0">
                            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="12" r="1"/><circle cx="9" cy="5" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="19" r="1"/></svg>
                          </div>
                          <div className="bg-indigo-100 text-indigo-600 font-black text-xs w-6 h-6 flex items-center justify-center rounded-md shrink-0">
                            {i + 1}
                          </div>
                          <div className="min-w-0">
                            <span className="text-xs font-semibold text-slate-700 truncate block" title={f.name}>{f.name}</span>
                            <span className="text-[10px] text-slate-400">{formatBytes(f.size)}</span>
                          </div>
                        </div>
                        <button onClick={() => removeMergeFile(i)} className="text-rose-500 hover:bg-rose-50 p-1.5 rounded-lg transition-colors shrink-0">
                          <Trash2 size={16} />
                        </button>
                      </div>
                    ))}
                  </div>

                  {mergeFiles.length >= 2 ? (
                    <button
                      onClick={processMerge}
                      disabled={isMerging}
                      className="w-full flex justify-center items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-xl transition-all shadow-md disabled:opacity-50"
                    >
                      {isMerging ? "Memproses..." : <><Download size={18} /> Download Gabungan PDF</>}
                    </button>
                  ) : (
                    <div className="text-center p-3 text-xs font-bold text-amber-600 bg-amber-50 rounded-lg border border-amber-200">
                      Tambah/drop minimal 1 file PDF lagi untuk digabung.
                    </div>
                  )}
                </div>

                <div className="lg:col-span-7">
                  <InlinePdfPreview
                    pdfBytes={mergePreviewBytes}
                    loading={isMerging}
                    loadingText="Menyusun preview gabungan PDF..."
                    title="Live Preview Gabungan PDF"
                    subtitle={`${mergeFiles.length} file • ${mergeTotalPages} halaman`}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* SPLIT UI */}
        {mode === "split" && (
          <div className="space-y-6">
            <div
              onDragOver={handleZoneDragOver}
              onDragLeave={handleZoneDragLeave}
              onDrop={(e) => handleZoneDrop(e, "split")}
              className={`border-2 border-dashed rounded-2xl p-6 text-center transition-colors ${isDragging ? "border-indigo-500 bg-indigo-50" : "border-indigo-200 bg-indigo-50/50 hover:bg-indigo-50"}`}
            >
              <input type="file" accept="application/pdf,.pdf" onChange={handleSplitUpload} className="hidden" id="split-upload" />
              <label htmlFor="split-upload" className="cursor-pointer flex flex-col items-center gap-3">
                <div className={`w-14 h-14 rounded-full flex items-center justify-center transition-colors ${isDragging ? "bg-indigo-600 text-white" : "bg-indigo-100 text-indigo-600"}`}>
                  <Upload size={24} />
                </div>
                <div>
                  <span className="font-bold text-slate-700 block text-lg">
                    {splitFile ? splitFile.name : "Klik atau Tarik (Drag & Drop) PDF ke sini"}
                  </span>
                  <span className="text-sm text-slate-500">
                    {splitFile ? `${pdfTotalPages} halaman • Drag/klik untuk ganti file` : "Pilih atau drop 1 file PDF yang ingin dipisah/diambil halamannya"}
                  </span>
                </div>
              </label>
            </div>

            {splitFile && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-5 bg-slate-50 p-5 rounded-2xl border border-slate-200 space-y-5">
                  <div className="bg-white p-3.5 rounded-xl border border-slate-200 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-500 uppercase">Total Halaman Asli</span>
                    <span className="text-lg font-black text-indigo-600">{pdfTotalPages} Hal</span>
                  </div>

                  <div>
                    <label className="text-sm font-bold text-slate-700 block mb-2">Halaman yang Ingin Diambil:</label>
                    <input
                      type="text"
                      value={pageRange}
                      onChange={(e) => setPageRange(e.target.value)}
                      placeholder="Contoh: 1, 3-5, 9"
                      className="w-full p-3 border border-slate-300 bg-white rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-sm font-medium"
                    />
                    <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                      Gunakan koma (,) untuk memisahkan halaman, dan strip (-) untuk rentang halaman.
                      Preview di sebelah akan langsung menampilkan halaman yang terpilih.
                    </p>
                    {pageRange.trim() && splitSelectedIndices.length === 0 && (
                      <p className="text-xs text-rose-600 font-bold mt-2">
                        Rentang halaman tidak valid atau melebihi {pdfTotalPages} halaman.
                      </p>
                    )}
                  </div>

                  <button
                    onClick={processSplit}
                    disabled={isSplitting || splitSelectedIndices.length === 0}
                    className="w-full flex justify-center items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-xl transition-all shadow-md disabled:opacity-50"
                  >
                    {isSplitting ? "Memproses..." : <><Scissors size={18} /> Download Hasil Pisah ({splitSelectedIndices.length} Hal)</>}
                  </button>
                </div>

                <div className="lg:col-span-7">
                  <InlinePdfPreview
                    pdfBytes={effectiveSplitPreviewBytes}
                    loading={isSplitting}
                    loadingText="Mengambil halaman terpilih..."
                    title={
                      pageRange.trim() && splitSelectedIndices.length > 0
                        ? `Live Preview Hasil Pisah (${splitSelectedIndices.length} Hal)`
                        : `Live Preview PDF Asli (${pdfTotalPages} Hal)`
                    }
                    subtitle={
                      pageRange.trim() && splitSelectedIndices.length > 0
                        ? `Halaman terpilih: ${pageRange}`
                        : "Ketik rentang halaman di kiri untuk mempreview hasil potongan"
                    }
                    emptyText="Rentang halaman belum valid. Masukkan nomor halaman antara 1 sampai jumlah halaman PDF."
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* ROTATE UI */}
        {mode === "rotate" && (
          <div className="space-y-6">
            <div
              onDragOver={handleZoneDragOver}
              onDragLeave={handleZoneDragLeave}
              onDrop={(e) => handleZoneDrop(e, "rotate")}
              className={`border-2 border-dashed rounded-2xl p-6 text-center transition-colors ${isDragging ? "border-indigo-500 bg-indigo-50" : "border-indigo-200 bg-indigo-50/50 hover:bg-indigo-50"}`}
            >
              <input type="file" accept="application/pdf,.pdf" onChange={handleRotateUpload} className="hidden" id="rotate-upload" />
              <label htmlFor="rotate-upload" className="cursor-pointer flex flex-col items-center gap-3">
                <div className={`w-14 h-14 rounded-full flex items-center justify-center transition-colors ${isDragging ? "bg-indigo-600 text-white" : "bg-indigo-100 text-indigo-600"}`}>
                  <Upload size={24} />
                </div>
                <div>
                  <span className="font-bold text-slate-700 block text-lg">
                    {rotateFile ? rotateFile.name : "Klik atau Tarik (Drag & Drop) File PDF ke sini"}
                  </span>
                  <span className="text-sm text-slate-500">
                    {rotateFile ? `${rotatePagesInfo.length} halaman siap diatur (klik/drop untuk ganti file)` : "Bisa putar semua halaman sekaligus atau per halaman"}
                  </span>
                </div>
              </label>
            </div>

            {rotateFile && rotatePagesInfo.length > 0 && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-6 bg-slate-50 p-5 rounded-2xl border border-slate-200 space-y-5">
                  {/* Kontrol Cepat Massal / Rentang Halaman */}
                  <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
                    <div className="flex flex-col gap-2">
                      <div>
                        <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Rotasi Cepat</span>
                        <span className="text-xs text-slate-400">Kosongkan rentang halaman untuk memutar semua halaman sekaligus.</span>
                      </div>
                      <input
                        type="text"
                        value={rotateRange}
                        onChange={(e) => setRotateRange(e.target.value)}
                        placeholder="Rentang opsional, misal: 1, 3-5"
                        className="px-3 py-2 text-sm border border-slate-200 rounded-xl outline-none focus:border-indigo-400 bg-slate-50 w-full"
                      />
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => applyRotationDelta(-90)}
                        className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs border border-indigo-200 transition-colors"
                      >
                        <RotateCcw size={14} /> Kiri 90°
                      </button>
                      <button
                        type="button"
                        onClick={() => applyRotationDelta(90)}
                        className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs border border-indigo-200 transition-colors"
                      >
                        <RotateCw size={14} /> Kanan 90°
                      </button>
                      <button
                        type="button"
                        onClick={() => applyRotationDelta(180)}
                        className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs border border-indigo-200 transition-colors"
                      >
                        <RefreshCw size={14} /> Putar 180°
                      </button>
                      <button
                        type="button"
                        onClick={resetAllRotations}
                        className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-600 font-bold text-xs border border-slate-200 transition-colors ml-auto"
                      >
                        Reset
                      </button>
                    </div>
                  </div>

                  {/* Grid Halaman */}
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                        Atur Per Halaman ({rotatePagesInfo.length} Hal)
                      </span>
                      <span className="text-xs font-semibold text-indigo-600">
                        {pageRotations.filter((d) => d !== 0).length} halaman diputar
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-[340px] overflow-y-auto pr-1">
                      {rotatePagesInfo.map((info, idx) => {
                        const delta = pageRotations[idx] || 0;
                        const isRotated = delta !== 0;
                        return (
                          <div
                            key={info.pageNum}
                            className={`bg-white rounded-xl p-2.5 border flex flex-col items-center gap-2 transition-all ${
                              isRotated ? "border-indigo-400 ring-2 ring-indigo-100 shadow-sm" : "border-slate-200"
                            }`}
                          >
                            <div className="w-full flex items-center justify-between text-[11px] font-bold">
                              <span className="text-slate-600">Hal {info.pageNum}</span>
                              <span className={`px-1.5 py-0.5 rounded text-[10px] ${
                                isRotated ? "bg-indigo-100 text-indigo-700" : "bg-slate-100 text-slate-400"
                              }`}>
                                {delta === 0 ? "0°" : `+${delta}°`}
                              </span>
                            </div>

                            <div className="h-16 w-full flex items-center justify-center bg-slate-50 rounded-lg border border-slate-100 overflow-hidden">
                              <div
                                className={`bg-white border-2 rounded shadow-sm flex flex-col justify-between p-1 transition-transform duration-300 ${
                                  isRotated ? "border-indigo-500" : "border-slate-300"
                                } ${info.isLandscape ? "w-10 h-7" : "w-7 h-10"}`}
                                style={{ transform: `rotate(${delta}deg)` }}
                              >
                                <div className="h-1 w-2/3 bg-indigo-400 rounded-full" />
                                <div className="space-y-0.5">
                                  <div className="h-0.5 w-full bg-slate-200 rounded" />
                                  <div className="h-0.5 w-full bg-slate-200 rounded" />
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1 w-full">
                              <button
                                type="button"
                                onClick={() => rotateSinglePage(idx, -90)}
                                className="flex-1 py-1 rounded-lg bg-slate-100 hover:bg-indigo-100 text-slate-700 hover:text-indigo-700 flex items-center justify-center transition-colors"
                                title="Putar kiri 90°"
                              >
                                <RotateCcw size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => rotateSinglePage(idx, 90)}
                                className="flex-1 py-1 rounded-lg bg-slate-100 hover:bg-indigo-100 text-slate-700 hover:text-indigo-700 flex items-center justify-center transition-colors"
                                title="Putar kanan 90°"
                              >
                                <RotateCw size={13} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={processRotate}
                    disabled={isRotating || pageRotations.every((deg) => deg === 0)}
                    className="w-full flex justify-center items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-xl transition-all shadow-md disabled:opacity-50"
                  >
                    {isRotating ? "Memproses..." : <><Download size={18} /> Simpan & Download PDF</>}
                  </button>
                </div>

                <div className="lg:col-span-6">
                  <InlinePdfPreview
                    pdfBytes={rotatePreviewBytes}
                    loading={isRotating}
                    loadingText="Memperbarui preview rotasi PDF..."
                    title="Live Preview Hasil Rotate PDF"
                    subtitle={`${pageRotations.filter((d) => d !== 0).length} dari ${rotatePagesInfo.length} halaman diputar`}
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
