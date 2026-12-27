"use client";

import { useEffect, useState } from "react";
import { PDFDocument, degrees } from "pdf-lib";
import Swal from "sweetalert2";
import { Layers, Scissors, Upload, Download, Trash2, FileText, RotateCw, RotateCcw, RefreshCw, Eye, X } from "lucide-react";

export default function PdfTools() {
  const [mode, setMode] = useState("merge"); // "merge" | "split" | "rotate"
  
  // State for Merge
  const [mergeFiles, setMergeFiles] = useState([]);
  const [isMerging, setIsMerging] = useState(false);
  const [dragItemIndex, setDragItemIndex] = useState(null);
  const [dragOverItemIndex, setDragOverItemIndex] = useState(null);

  // State for Split
  const [splitFile, setSplitFile] = useState(null);
  const [pageRange, setPageRange] = useState("");
  const [isSplitting, setIsSplitting] = useState(false);
  const [pdfTotalPages, setPdfTotalPages] = useState(0);

  // State for Rotate
  const [rotateFile, setRotateFile] = useState(null);
  const [rotatePagesInfo, setRotatePagesInfo] = useState([]); // [{ pageNum, isLandscape }]
  const [pageRotations, setPageRotations] = useState([]); // extra delta degrees (0, 90, 180, 270)
  const [rotateRange, setRotateRange] = useState("");
  const [isRotating, setIsRotating] = useState(false);
  const [rotatePreviewUrl, setRotatePreviewUrl] = useState(null);

  useEffect(() => {
    return () => {
      if (rotatePreviewUrl) URL.revokeObjectURL(rotatePreviewUrl);
    };
  }, [rotatePreviewUrl]);

  // --- MERGE LOGIC ---
  const handleMergeUpload = (e) => {
    if (e.target.files) {
      const newFiles = Array.from(e.target.files).filter(f => f.type === "application/pdf");
      if (newFiles.length === 0) {
        Swal.fire("Gagal", "Pilih minimal 1 file PDF", "error");
        return;
      }
      setMergeFiles(prev => [...prev, ...newFiles]);
    }
  };

  const removeMergeFile = (index) => {
    setMergeFiles(prev => prev.filter((_, i) => i !== index));
  };

  const handleDragStart = (index) => {
    setDragItemIndex(index);
  };

  const handleDragEnter = (index) => {
    setDragOverItemIndex(index);
  };

  const handleDragEnd = () => {
    if (dragItemIndex !== null && dragOverItemIndex !== null && dragItemIndex !== dragOverItemIndex) {
      const _mergeFiles = [...mergeFiles];
      const draggedItem = _mergeFiles.splice(dragItemIndex, 1)[0];
      _mergeFiles.splice(dragOverItemIndex, 0, draggedItem);
      setMergeFiles(_mergeFiles);
    }
    setDragItemIndex(null);
    setDragOverItemIndex(null);
  };

  const processMerge = async () => {
    if (mergeFiles.length < 2) {
      Swal.fire("Kurang File", "Pilih minimal 2 file PDF untuk digabungkan.", "warning");
      return;
    }
    
    setIsMerging(true);
    try {
      const mergedPdf = await PDFDocument.create();
      
      for (const file of mergeFiles) {
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await PDFDocument.load(arrayBuffer);
        const copiedPages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
        copiedPages.forEach((page) => mergedPdf.addPage(page));
      }
      
      const pdfBytes = await mergedPdf.save();
      downloadBlob(pdfBytes, "Gabungan-PDF.pdf", "application/pdf");
      Swal.fire("Berhasil!", "File PDF berhasil digabungkan.", "success");
    } catch (err) {
      console.error(err);
      Swal.fire("Error", "Gagal menggabungkan PDF. Pastikan file tidak dipassword.", "error");
    } finally {
      setIsMerging(false);
    }
  };

  // --- SPLIT LOGIC ---
  const handleSplitUpload = async (e) => {
    const file = e.target.files?.[0];
    if (file && file.type === "application/pdf") {
      setSplitFile(file);
      try {
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await PDFDocument.load(arrayBuffer);
        setPdfTotalPages(pdf.getPageCount());
      } catch (err) {
        Swal.fire("Gagal Membaca", "Pastikan PDF valid dan tidak dipassword.", "error");
        setSplitFile(null);
      }
    } else {
      Swal.fire("Gagal", "Harap pilih file PDF", "error");
    }
  };

  const parsePageRange = (rangeStr, maxPages) => {
    const pages = new Set();
    const parts = rangeStr.split(",");
    
    for (let part of parts) {
      part = part.trim();
      if (!part) continue;
      
      if (part.includes("-")) {
        const [start, end] = part.split("-").map(num => parseInt(num.trim(), 10));
        if (!isNaN(start) && !isNaN(end) && start <= end) {
          for (let i = start; i <= end; i++) {
            if (i > 0 && i <= maxPages) pages.add(i - 1); // 0-indexed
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

  const processSplit = async () => {
    if (!splitFile || !pageRange) {
      Swal.fire("Data Kurang", "Pilih file PDF dan isi rentang halaman.", "warning");
      return;
    }

    const pagesToExtract = parsePageRange(pageRange, pdfTotalPages);
    if (pagesToExtract.length === 0) {
      Swal.fire("Halaman Tidak Valid", "Rentang halaman yang dimasukkan salah atau melebihi batas.", "error");
      return;
    }

    setIsSplitting(true);
    try {
      const arrayBuffer = await splitFile.arrayBuffer();
      const pdf = await PDFDocument.load(arrayBuffer);
      const newPdf = await PDFDocument.create();
      
      const copiedPages = await newPdf.copyPages(pdf, pagesToExtract);
      copiedPages.forEach((page) => newPdf.addPage(page));
      
      const pdfBytes = await newPdf.save();
      downloadBlob(pdfBytes, "Hasil-Pisah.pdf", "application/pdf");
      Swal.fire("Berhasil!", "Halaman PDF berhasil diambil/dipisah.", "success");
    } catch (err) {
      console.error(err);
      Swal.fire("Error", "Gagal memproses PDF.", "error");
    } finally {
      setIsSplitting(false);
    }
  };

  // --- ROTATE LOGIC ---
  const isPdfFile = (file) =>
    Boolean(file && (file.type === "application/pdf" || file.name?.toLowerCase().endsWith(".pdf")));

  const handleRotateUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!isPdfFile(file)) {
      Swal.fire("Gagal", "Harap pilih file PDF", "error");
      return;
    }

    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await PDFDocument.load(arrayBuffer);
      const pages = pdf.getPages();
      const info = pages.map((page, idx) => {
        const { width, height } = page.getSize();
        const baseAngle = ((page.getRotation()?.angle || 0) % 360 + 360) % 360;
        const isLandscape = baseAngle === 90 || baseAngle === 270 ? height > width : width > height;
        return { pageNum: idx + 1, isLandscape };
      });
      if (rotatePreviewUrl) URL.revokeObjectURL(rotatePreviewUrl);
      setRotatePreviewUrl(null);
      setRotateFile(file);
      setRotatePagesInfo(info);
      setPageRotations(new Array(pages.length).fill(0));
      setRotateRange("");
    } catch (err) {
      console.error(err);
      Swal.fire("Gagal Membaca", "Pastikan PDF valid dan tidak dipassword.", "error");
      setRotateFile(null);
      setRotatePagesInfo([]);
      setPageRotations([]);
    }
    e.target.value = "";
  };

  const normalizeAngle = (deg) => ((deg % 360) + 360) % 360;

  const rotateTargetIndices = () => {
    if (!rotateRange.trim()) return rotatePagesInfo.map((_, i) => i);
    return parsePageRange(rotateRange, rotatePagesInfo.length);
  };

  const applyRotationDelta = (delta) => {
    const targets = rotateTargetIndices();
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
    const pdf = await PDFDocument.load(arrayBuffer);
    const pages = pdf.getPages();
    pages.forEach((page, idx) => {
      const delta = pageRotations[idx] || 0;
      if (delta !== 0) {
        const current = page.getRotation()?.angle || 0;
        page.setRotation(degrees(normalizeAngle(current + delta)));
      }
    });
    return pdf.save();
  };

  const handlePreviewRotate = async () => {
    if (!rotateFile) return;
    setIsRotating(true);
    try {
      const pdfBytes = await buildRotatedPdfBytes();
      if (rotatePreviewUrl) URL.revokeObjectURL(rotatePreviewUrl);
      const url = URL.createObjectURL(new Blob([pdfBytes], { type: "application/pdf" }));
      setRotatePreviewUrl(url);
    } catch (err) {
      console.error(err);
      Swal.fire("Error", "Gagal membuat preview PDF.", "error");
    } finally {
      setIsRotating(false);
    }
  };

  const processRotate = async () => {
    if (!rotateFile) {
      Swal.fire("Data Kurang", "Pilih file PDF terlebih dahulu.", "warning");
      return;
    }
    if (pageRotations.every((deg) => deg === 0)) {
      Swal.fire("Belum Diputar", "Putar minimal 1 halaman sebelum mengunduh PDF.", "info");
      return;
    }

    setIsRotating(true);
    try {
      const pdfBytes = await buildRotatedPdfBytes();
      const baseName = rotateFile.name.replace(/\.pdf$/i, "") || "Hasil-Rotate";
      downloadBlob(pdfBytes, `${baseName}-rotated.pdf`, "application/pdf");
      Swal.fire("Berhasil!", "File PDF berhasil di-rotate dan diunduh.", "success");
    } catch (err) {
      console.error(err);
      Swal.fire("Error", "Gagal memproses rotate PDF.", "error");
    } finally {
      setIsRotating(false);
    }
  };

  // --- UTILS ---
  const downloadBlob = (bytes, filename, type) => {
    const blob = new Blob([bytes], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-4xl mx-auto pb-16 animate-in fade-in zoom-in-95 duration-500">
      <div className="bg-white rounded-3xl p-6 md:p-8 border border-slate-200 shadow-sm mb-8">
        <h1 className="text-2xl font-extrabold text-slate-800 mb-2">Manajemen PDF</h1>
        <p className="text-slate-500 mb-6 text-sm">Gabungkan beberapa PDF, ambil halaman tertentu, atau putar orientasi halaman PDF (rotate). Proses instan tanpa upload ke server.</p>

        {/* Mode Selector */}
        <div className="flex flex-wrap justify-center bg-slate-100 p-1.5 rounded-xl mb-8 w-fit mx-auto shadow-inner gap-1">
          <button 
            onClick={() => setMode('merge')}
            className={`flex items-center gap-2 py-2.5 px-5 rounded-lg text-sm font-bold transition-all ${mode === 'merge' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            <Layers size={18} /> Gabung PDF
          </button>
          <button 
            onClick={() => setMode('split')}
            className={`flex items-center gap-2 py-2.5 px-5 rounded-lg text-sm font-bold transition-all ${mode === 'split' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            <Scissors size={18} /> Pisah / Ambil Halaman
          </button>
          <button 
            onClick={() => setMode('rotate')}
            className={`flex items-center gap-2 py-2.5 px-5 rounded-lg text-sm font-bold transition-all ${mode === 'rotate' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            <RotateCw size={18} /> Rotate PDF
          </button>
        </div>

        {/* MERGE UI */}
        {mode === "merge" && (
          <div className="space-y-6">
            <div className="border-2 border-dashed border-indigo-200 bg-indigo-50/50 rounded-2xl p-6 text-center hover:bg-indigo-50 transition-colors">
              <input type="file" accept="application/pdf" multiple onChange={handleMergeUpload} className="hidden" id="merge-upload" />
              <label htmlFor="merge-upload" className="cursor-pointer flex flex-col items-center gap-3">
                <div className="w-14 h-14 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center">
                  <Upload size={24} />
                </div>
                <div>
                  <span className="font-bold text-slate-700 block text-lg">Pilih File PDF</span>
                  <span className="text-sm text-slate-500">Bisa pilih lebih dari satu sekaligus</span>
                </div>
              </label>
            </div>

            {mergeFiles.length > 0 && (
              <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200">
                <h3 className="font-bold text-slate-700 mb-2 flex items-center gap-2">
                  <FileText size={18}/> File Terpilih ({mergeFiles.length})
                </h3>
                <p className="text-xs text-slate-500 mb-4">Tahan dan geser (drag & drop) item ke atas/bawah untuk mengubah urutan PDF.</p>
                <div className="space-y-2 mb-6">
                  {mergeFiles.map((f, i) => (
                    <div 
                      key={i} 
                      draggable 
                      onDragStart={() => handleDragStart(i)}
                      onDragEnter={() => handleDragEnter(i)}
                      onDragEnd={handleDragEnd}
                      onDragOver={(e) => e.preventDefault()}
                      className={`flex items-center justify-between bg-white p-3 rounded-xl border shadow-sm cursor-move transition-all ${dragItemIndex === i ? 'opacity-50 border-indigo-400' : 'border-slate-200 hover:border-indigo-300'}`}
                    >
                      <div className="flex items-center gap-3 overflow-hidden">
                        <div className="text-slate-400 cursor-grab active:cursor-grabbing">
                          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="12" r="1"/><circle cx="9" cy="5" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="19" r="1"/></svg>
                        </div>
                        <div className="bg-indigo-100 text-indigo-600 font-black text-xs w-6 h-6 flex items-center justify-center rounded-md shrink-0">
                          {i + 1}
                        </div>
                        <span className="text-sm font-semibold text-slate-600 truncate" title={f.name}>{f.name}</span>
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
                    {isMerging ? "Memproses..." : <><Layers size={18} /> Gabungkan Semua PDF</>}
                  </button>
                ) : (
                  <div className="text-center p-3 text-sm font-bold text-amber-600 bg-amber-50 rounded-lg border border-amber-200">
                    Pilih minimal 1 file PDF lagi untuk digabung.
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* SPLIT UI */}
        {mode === "split" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
            <div className="border-2 border-dashed border-indigo-200 bg-indigo-50/50 rounded-2xl p-6 text-center hover:bg-indigo-50 transition-colors h-full flex flex-col justify-center">
              <input type="file" accept="application/pdf" onChange={handleSplitUpload} className="hidden" id="split-upload" />
              <label htmlFor="split-upload" className="cursor-pointer flex flex-col items-center gap-3">
                <div className="w-14 h-14 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center">
                  <Upload size={24} />
                </div>
                <div>
                  <span className="font-bold text-slate-700 block text-lg">Upload PDF</span>
                  <span className="text-sm text-slate-500">{splitFile ? splitFile.name : "Pilih 1 file PDF yang ingin dipisah"}</span>
                </div>
              </label>
            </div>

            {splitFile ? (
              <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200 space-y-5">
                <div className="bg-white p-3 rounded-lg border border-slate-200 flex items-center justify-between">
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
                    className="w-full p-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                  <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                    Gunakan koma (,) untuk memisahkan halaman, dan strip (-) untuk rentang halaman. <br/>
                    Misal: <strong className="text-slate-500">1, 3-5</strong> akan mengambil halaman 1, 3, 4, dan 5.
                  </p>
                </div>

                <button 
                  onClick={processSplit} 
                  disabled={isSplitting || !pageRange}
                  className="w-full flex justify-center items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-xl transition-all shadow-md disabled:opacity-50"
                >
                  {isSplitting ? "Memproses..." : <><Scissors size={18} /> Potong & Download</>}
                </button>
              </div>
            ) : (
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 h-full flex flex-col items-center justify-center text-center opacity-70">
                <Scissors size={32} className="text-slate-400 mb-3" />
                <p className="text-sm font-semibold text-slate-500">Upload file PDF terlebih dahulu untuk mengatur halaman mana yang akan dipisah.</p>
              </div>
            )}
          </div>
        )}

        {/* ROTATE UI */}
        {mode === "rotate" && (
          <div className="space-y-6">
            <div className="border-2 border-dashed border-indigo-200 bg-indigo-50/50 rounded-2xl p-6 text-center hover:bg-indigo-50 transition-colors">
              <input type="file" accept="application/pdf,.pdf" onChange={handleRotateUpload} className="hidden" id="rotate-upload" />
              <label htmlFor="rotate-upload" className="cursor-pointer flex flex-col items-center gap-3">
                <div className="w-14 h-14 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center">
                  <Upload size={24} />
                </div>
                <div>
                  <span className="font-bold text-slate-700 block text-lg">
                    {rotateFile ? rotateFile.name : "Pilih File PDF untuk Diputar"}
                  </span>
                  <span className="text-sm text-slate-500">
                    {rotateFile ? `${rotatePagesInfo.length} halaman siap diatur (klik di sini untuk ganti file)` : "Bisa putar semua halaman sekaligus atau per halaman"}
                  </span>
                </div>
              </label>
            </div>

            {rotateFile && rotatePagesInfo.length > 0 && (
              <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200 space-y-5">
                {/* Kontrol Cepat Massal / Rentang Halaman */}
                <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div>
                      <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Rotasi Cepat</span>
                      <span className="text-xs text-slate-400">Kosongkan rentang halaman untuk memutar semua halaman sekaligus.</span>
                    </div>
                    <input
                      type="text"
                      value={rotateRange}
                      onChange={(e) => setRotateRange(e.target.value)}
                      placeholder="Rentang opsional, misal: 1, 3-5"
                      className="px-3 py-2 text-sm border border-slate-200 rounded-xl outline-none focus:border-indigo-400 bg-slate-50 w-full md:w-64"
                    />
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => applyRotationDelta(-90)}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs border border-indigo-200 transition-colors"
                    >
                      <RotateCcw size={15} /> Putar Kiri 90°
                    </button>
                    <button
                      type="button"
                      onClick={() => applyRotationDelta(90)}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs border border-indigo-200 transition-colors"
                    >
                      <RotateCw size={15} /> Putar Kanan 90°
                    </button>
                    <button
                      type="button"
                      onClick={() => applyRotationDelta(180)}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs border border-indigo-200 transition-colors"
                    >
                      <RefreshCw size={15} /> Putar 180°
                    </button>
                    <button
                      type="button"
                      onClick={resetAllRotations}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-600 font-bold text-xs border border-slate-200 transition-colors ml-auto"
                    >
                      Reset (0°)
                    </button>
                  </div>
                </div>

                {/* Grid Halaman */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                      Atur Per Halaman ({rotatePagesInfo.length} Halaman)
                    </span>
                    <span className="text-xs font-semibold text-indigo-600">
                      {pageRotations.filter((d) => d !== 0).length} halaman diputar
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 max-h-[380px] overflow-y-auto pr-1">
                    {rotatePagesInfo.map((info, idx) => {
                      const delta = pageRotations[idx] || 0;
                      const isRotated = delta !== 0;
                      return (
                        <div
                          key={info.pageNum}
                          className={`bg-white rounded-xl p-3 border flex flex-col items-center gap-2.5 transition-all ${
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

                          <div className="h-20 w-full flex items-center justify-center bg-slate-50 rounded-lg border border-slate-100 overflow-hidden">
                            <div
                              className={`bg-white border-2 rounded shadow-sm flex flex-col justify-between p-1.5 transition-transform duration-300 ${
                                isRotated ? "border-indigo-500" : "border-slate-300"
                              } ${info.isLandscape ? "w-12 h-9" : "w-9 h-12"}`}
                              style={{ transform: `rotate(${delta}deg)` }}
                            >
                              <div className="h-1 w-2/3 bg-indigo-400 rounded-full" />
                              <div className="space-y-0.5">
                                <div className="h-0.5 w-full bg-slate-200 rounded" />
                                <div className="h-0.5 w-4/5 bg-slate-200 rounded" />
                                <div className="h-0.5 w-full bg-slate-200 rounded" />
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 w-full">
                            <button
                              type="button"
                              onClick={() => rotateSinglePage(idx, -90)}
                              className="flex-1 py-1.5 rounded-lg bg-slate-100 hover:bg-indigo-100 text-slate-700 hover:text-indigo-700 flex items-center justify-center transition-colors"
                              title="Putar kiri 90°"
                            >
                              <RotateCcw size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => rotateSinglePage(idx, 90)}
                              className="flex-1 py-1.5 rounded-lg bg-slate-100 hover:bg-indigo-100 text-slate-700 hover:text-indigo-700 flex items-center justify-center transition-colors"
                              title="Putar kanan 90°"
                            >
                              <RotateCw size={14} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Tombol Preview & Download */}
                <div className="flex flex-col sm:flex-row gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handlePreviewRotate}
                    disabled={isRotating}
                    className="sm:w-1/3 flex justify-center items-center gap-2 bg-white hover:bg-slate-100 text-slate-700 font-bold py-3 rounded-xl border border-slate-300 transition-all disabled:opacity-50"
                  >
                    <Eye size={18} /> Preview PDF
                  </button>
                  <button
                    type="button"
                    onClick={processRotate}
                    disabled={isRotating || pageRotations.every((deg) => deg === 0)}
                    className="sm:w-2/3 flex justify-center items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-xl transition-all shadow-md disabled:opacity-50"
                  >
                    {isRotating ? "Memproses..." : <><Download size={18} /> Simpan & Download PDF</>}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

      </div>

      {/* Modal Preview Hasil Rotate PDF */}
      {rotatePreviewUrl && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-in fade-in"
          onClick={() => {
            URL.revokeObjectURL(rotatePreviewUrl);
            setRotatePreviewUrl(null);
          }}
        >
          <div
            className="w-full max-w-5xl h-[85vh] bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3 bg-slate-900 text-white flex items-center justify-between">
              <span className="text-sm font-bold flex items-center gap-2">
                <Eye size={16} className="text-indigo-400" /> Preview Hasil Rotate PDF
              </span>
              <button
                type="button"
                onClick={() => {
                  URL.revokeObjectURL(rotatePreviewUrl);
                  setRotatePreviewUrl(null);
                }}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-600 text-slate-300 hover:text-white transition-colors"
              >
                <X size={18} />
              </button>
            </div>
            <iframe src={rotatePreviewUrl} className="flex-1 w-full border-0" title="Preview Rotate PDF" />
          </div>
        </div>
      )}
    </div>
  );
}
