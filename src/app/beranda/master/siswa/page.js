"use client";

import { useState, useEffect, useRef, Suspense } from "react";
import { getSiswa, saveSiswa, deleteSiswa, getKelas, importSiswaBulk } from "@/actions/master";
import { getSessionClient } from "@/actions/auth";
import { Trash2, Edit, Plus, Upload, Download, Search, User, MapPin, ExternalLink, X, ClipboardList, Phone, MessageCircle } from "lucide-react";
import Swal from "sweetalert2";
import * as XLSX from "xlsx";
import { calculateProfileCompletion, getProfileProgressColor } from "@/utils/profile";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import {
  createEmptySiswaForm,
  parseSiswaWorkbookRows,
  SISWA_EXTRA_STRING_KEYS,
  SISWA_EXTRA_DATE_KEYS,
} from "@/utils/dapodik-import";

const formatDateId = (val) => {
  if (!val) return "-";
  const dt = new Date(val);
  return Number.isNaN(dt.getTime()) ? "-" : dt.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
};

const extractCoordinates = (alamatStr) => {
  if (!alamatStr) return null;
  const match = alamatStr.match(/\[Koordinat:\s*(-?\d+\.\d+),\s*(-?\d+\.\d+)\]/);
  return match ? { lat: match[1], lng: match[2] } : null;
};

function SiswaContent() {
  const [dataList, setDataList] = useState([]);
  const [kelasList, setKelasList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isBkOrAdmin, setIsBkOrAdmin] = useState(false);
  const [userRole, setUserRole] = useState("");
  
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [filterKelas, setFilterKelas] = useState(searchParams.get("kelas") || "");
  const [currentPage, setCurrentPage] = useState(() => {
    const p = parseInt(searchParams.get("page") || "1", 10);
    return Number.isFinite(p) && p > 0 ? p : 1;
  });
  const itemsPerPage = 50;

  const buildFilterQuery = () => {
    const params = new URLSearchParams();
    if (filterKelas) params.set("kelas", filterKelas);
    if (search) params.set("search", search);
    if (currentPage > 1) params.set("page", String(currentPage));
    return params.toString();
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    const qs = buildFilterQuery();
    const nextUrl = `${pathname}${qs ? `?${qs}` : ""}`;
    const currUrl = `${window.location.pathname}${window.location.search}`;
    if (nextUrl !== currUrl) {
      window.history.replaceState(null, "", nextUrl);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, filterKelas, search, currentPage]);

  // Modal State
  const [isOpen, setIsOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [modalImage, setModalImage] = useState(null);
  
  // Form State
  const fileInputRef = useRef(null);
  const [previewImage, setPreviewImage] = useState(null);
  const [formData, setFormData] = useState(createEmptySiswaForm);
  
  // Import State
  const importFileInputRef = useRef(null);
  const [importKelasId, setImportKelasId] = useState("");
  const [importUseExcelKelas, setImportUseExcelKelas] = useState(true);
  const [importUpdateExisting, setImportUpdateExisting] = useState(false);

  // Detail Modal State
  const [selectedDetail, setSelectedDetail] = useState(null);

  const fetchData = async () => {
    setLoading(true);
    const [sess, resSiswa, resKelas] = await Promise.all([
      getSessionClient(),
      getSiswa(filterKelas || null),
      getKelas()
    ]);
    setIsAdmin(Boolean(sess && (sess.role === "admin" || sess.id === 1)));
    setIsBkOrAdmin(Boolean(sess && (sess.role === "bk" || sess.role === "admin" || sess.id === 1)));
    setUserRole(sess?.role || "");
    setDataList(resSiswa);
    setKelasList(resKelas);
    setLoading(false);
  };

  const getCatatanPath = (siswaId) => {
    const base = pathname?.startsWith("/beranda-bk") || userRole === "bk"
      ? "/beranda-bk/siswa"
      : "/beranda/master/siswa";
    const qs = buildFilterQuery();
    return qs ? `${base}/${siswaId}/catatan?back=${encodeURIComponent(qs)}` : `${base}/${siswaId}/catatan`;
  };

  useEffect(() => {
    let active = true;
    (async () => {
      const [sess, resSiswa, resKelas] = await Promise.all([
        getSessionClient(),
        getSiswa(filterKelas || null),
        getKelas()
      ]);
      if (!active) return;
      setIsAdmin(Boolean(sess && (sess.role === "admin" || sess.id === 1)));
      setIsBkOrAdmin(Boolean(sess && (sess.role === "bk" || sess.role === "admin" || sess.id === 1)));
      setUserRole(sess?.role || "");
      setDataList(resSiswa);
      setKelasList(resKelas);
      setLoading(false);
    })();
    return () => { active = false; };
  }, [filterKelas]);

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setPreviewImage(reader.result);
      reader.readAsDataURL(file);
    }
  };

  // Helper WA
  const getWaLink = (number) => {
    if (!number) return null;
    let num = number.replace(/\D/g, '');
    if (num.startsWith('0')) num = '62' + num.substring(1);
    return `https://wa.me/${num}`;
  };

  // Handle Form Manual
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.kelas_id) return Swal.fire("Peringatan", "Pilih kelas terlebih dahulu!", "warning");
    
    const submission = new FormData();
    Object.keys(formData).forEach(key => {
      submission.append(key, formData[key] === null ? "" : formData[key]);
    });

    if (fileInputRef.current && fileInputRef.current.files[0]) {
      submission.append("foto", fileInputRef.current.files[0]);
    }

    Swal.fire({ title: "Menyimpan...", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    const res = await saveSiswa(submission);
    
    if (res.success) {
      Swal.fire("Berhasil", "Data siswa berhasil disimpan!", "success");
      setIsOpen(false);
      fetchData();
    } else {
      Swal.fire("Gagal", res.message, "error");
    }
  };

  const handleDelete = async (id) => {
    const confirm = await Swal.fire({
      title: "Hapus Siswa?",
      text: "Data yang dihapus tidak dapat dikembalikan!",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Ya, Hapus",
      cancelButtonText: "Batal"
    });

    if (confirm.isConfirmed) {
      const res = await deleteSiswa(id);
      if (res.success) {
        Swal.fire("Terhapus!", "Data berhasil dihapus.", "success");
        fetchData();
      } else {
        Swal.fire("Gagal", res.message, "error");
      }
    }
  };

  // Handle Import Excel
  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (!importUseExcelKelas && !importKelasId) {
      e.target.value = null;
      return Swal.fire("Peringatan", "Pilih Kelas Tujuan terlebih dahulu sebelum upload file!", "warning");
    }

    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const bstr = evt.target.result;
        const wb = XLSX.read(bstr, { type: "binary" });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" });

        const { records: formattedData, stats } = parseSiswaWorkbookRows(data);

        if (formattedData.length === 0) {
          return Swal.fire("Gagal", "File Excel kosong atau format tidak sesuai (Wajib memiliki kolom NISN dan Nama Lengkap)", "error");
        }

        const hasExcelClasses = stats.classesFound.length > 0;
        if (importUseExcelKelas && !hasExcelClasses && !importKelasId) {
          return Swal.fire("Peringatan", "Kolom Diterima Kelas / Kelas tidak ditemukan di Excel. Silakan pilih Kelas Tujuan terlebih dahulu.", "warning");
        }

        const kelasSummary = importUseExcelKelas && hasExcelClasses
          ? `Kelas terdeteksi (${stats.classesFound.length}): ${stats.classesFound.join(", ")}.`
          : `Semua siswa akan dimasukkan ke kelas tujuan yang dipilih.`;

        const confirm = await Swal.fire({
          title: "Konfirmasi Import Excel",
          html: `<div class="text-left text-sm space-y-2">
            <p>Ditemukan <b>${formattedData.length}</b> data siswa valid${stats.skippedCount > 0 ? ` (${stats.skippedCount} baris dilewati karena NISN/Nama kosong)` : ""}.</p>
            <p>${kelasSummary}</p>
            <p class="text-xs text-slate-500">${importUpdateExisting ? "Mode: Tambah siswa baru & perbarui data jika NISN sudah terdaftar." : "Mode: Tambah siswa baru saja (NISN yang sudah terdaftar diabaikan)."}</p>
          </div>`,
          icon: "question",
          showCancelButton: true,
          confirmButtonColor: "#10b981",
          confirmButtonText: "Ya, Import Sekarang",
          cancelButtonText: "Batal"
        });

        if (confirm.isConfirmed) {
          Swal.fire({ title: "Mengimpor Data...", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
          const res = await importSiswaBulk(formattedData, importKelasId || null, {
            autoMapKelas: importUseExcelKelas && hasExcelClasses,
            updateExisting: importUpdateExisting,
          });

          if (res.success) {
            const parts = [`${res.count} siswa baru ditambahkan`];
            if (res.updatedCount > 0) parts.push(`${res.updatedCount} siswa diperbarui`);
            if (res.skippedCount > 0) parts.push(`${res.skippedCount} dilewati (duplikat/sudah ada)`);
            if (res.createdClasses?.length > 0) parts.push(`Kelas baru dibuat: ${res.createdClasses.join(", ")}`);
            Swal.fire("Impor Selesai", parts.join(". "), "success");
            setIsImportOpen(false);
            fetchData();
          } else {
            Swal.fire("Gagal", res.message, "error");
          }
        } else if (importFileInputRef.current) {
          importFileInputRef.current.value = "";
        }
      } catch (error) {
        console.error(error);
        Swal.fire("Error", "Gagal membaca file Excel. Pastikan formatnya benar.", "error");
      }
    };
    reader.readAsBinaryString(file);
    e.target.value = null;
  };

  const downloadTemplate = () => {
    const ws = XLSX.utils.aoa_to_sheet([
      [
        "No", "Nama Lengkap", "NIS", "NISN", "NIK", "No Registrasi Akte", "Jenis Kelamin",
        "Tempat Lahir", "Tanggal Lahir", "Agama", "Kewarganegaraan", "Alamat Jalan",
        "RT/RW", "Dusun", "Desa/Kelurahan", "Kecamatan", "Kabupaten/Kota", "Provinsi",
        "Kode Pos", "No HP", "No Telepon Rumah", "Nama Ayah", "NIK Ayah", "Nama Ibu",
        "NIK Ibu", "Diterima Kelas", "Diterima Tanggal", "Pindahan Dari Sekolah", "Alasan Pindah Sekolah"
      ],
      [
        1, "Ahmad Dahlan", "1001", "1234567890", "3509000000000001", "3509-LT-01012010-0001", "Laki-laki",
        "Jember", "20 Mei 2010", "Islam", "WNI", "Jl. Merdeka No. 1",
        "001/002", "Krajan", "Tanggul Kulon", "Tanggul", "Jember", "Jawa Timur",
        "68155", "081234567890", "", "Budi Dahlan", "3509000000000002", "Siti Rahma",
        "3509000000000003", "X RPL", "20 Juli 2026", "", ""
      ]
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Format Dapodik");
    XLSX.writeFile(wb, "Template_Import_Siswa_Dapodik.xlsx");
  };

  const exportToPDF = () => {
    const params = new URLSearchParams();
    if (filterKelas) params.set("kelasId", filterKelas);
    if (search.trim()) params.set("search", search.trim());
    const qs = params.toString();
    const url = `/api/siswa/pdf${qs ? `?${qs}` : ""}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const filteredData = dataList.filter(s => s.nama.toLowerCase().includes(search.toLowerCase()) || s.nisn.includes(search));
  
  const totalPages = Math.ceil(filteredData.length / itemsPerPage);
  const safeCurrentPage = totalPages > 0 ? Math.min(currentPage, totalPages) : 1;
  const paginatedData = filteredData.slice((safeCurrentPage - 1) * itemsPerPage, safeCurrentPage * itemsPerPage);

  const formatDateForInput = (dateString) => {
    if (!dateString) return "";
    const date = new Date(dateString);
    return date.toISOString().split('T')[0];
  };

  return (
    <div className="max-w-7xl mx-auto pb-10">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-8 gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Data Siswa</h1>
          <p className="text-slate-500 text-sm mt-1">
            {isAdmin
              ? "Kelola biodata lengkap siswa, ekspor ke PDF, atau impor massal dari Excel."
              : "Lihat biodata lengkap siswa atau ekspor ke PDF."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button 
            onClick={exportToPDF}
            className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-900 text-white px-4 py-2 rounded-lg text-sm font-bold shadow-sm transition-colors"
          >
            <Download size={16} /> Export PDF
          </button>
          {isAdmin && (
            <>
              <button 
                onClick={() => { setImportKelasId(""); setImportUseExcelKelas(true); setImportUpdateExisting(false); setIsImportOpen(true); }}
                className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg text-sm font-bold shadow-sm transition-colors"
              >
                <Upload size={16} /> Impor Excel
              </button>
              <button 
                onClick={() => { 
                  setFormData(createEmptySiswaForm()); 
                  setPreviewImage(null);
                  setIsOpen(true); 
                }}
                className="flex items-center gap-1.5 bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 rounded-lg text-sm font-bold shadow-sm transition-colors"
              >
                <Plus size={16} /> Tambah Siswa
              </button>
            </>
          )}
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        {/* Toolbar Data */}
        <div className="p-4 border-b border-slate-200 bg-slate-50 flex flex-col md:flex-row gap-4 justify-between">
          <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2 w-full md:w-64">
            <Search size={18} className="text-slate-400 shrink-0" />
            <input 
              type="text" placeholder="Cari NISN atau Nama..." 
              value={search} onChange={e => { setSearch(e.target.value); setCurrentPage(1); }}
              className="w-full text-sm outline-none text-slate-700 font-medium bg-transparent"
            />
            {search && (
              <button 
                type="button"
                onClick={() => { setSearch(""); setCurrentPage(1); }} 
                className="text-slate-400 hover:text-slate-600 transition-colors p-0.5"
                title="Bersihkan pencarian"
              >
                <X size={16} />
              </button>
            )}
          </div>
          <select 
            value={filterKelas} onChange={e => { setFilterKelas(e.target.value); setCurrentPage(1); }}
            className="bg-white border border-slate-200 text-slate-700 text-sm font-bold rounded-xl px-4 py-2 outline-none focus:border-rose-400 focus:ring-2 focus:ring-rose-100"
          >
            <option value="">-- Semua Kelas --</option>
            {kelasList.map(k => <option key={k.id} value={k.id}>{k.nama}</option>)}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[900px]">
            <thead>
              <tr className="bg-white border-b border-slate-200 text-xs font-bold text-slate-500 uppercase tracking-wider">
                <th className="p-4 w-12 text-center">No</th>
                <th className="p-4 w-16">Foto</th>
                <th className="p-4 w-40">NISN / NIS</th>
                <th className="p-4">Nama Lengkap</th>
                <th className="p-4 text-center">Kelas</th>
                <th className="p-4 text-center">Kontak WA</th>
                <th className="p-4 text-center w-36">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan="7" className="p-8 text-center text-slate-400 font-medium">Memuat data...</td></tr>
              ) : filteredData.length === 0 ? (
                <tr><td colSpan="7" className="p-8 text-center text-slate-400 font-medium">Data siswa tidak ditemukan.</td></tr>
              ) : paginatedData.map((item, idx) => (
                <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                  <td className="p-4 text-center text-slate-400 font-medium">{(currentPage - 1) * itemsPerPage + idx + 1}</td>
                  <td className="p-4">
                    <div 
                      onClick={() => item.foto && setModalImage(item.foto)}
                      className={`w-10 h-10 rounded-full bg-slate-200 overflow-hidden flex items-center justify-center relative z-10 ${item.foto ? 'cursor-pointer hover:ring-2 ring-rose-400' : ''}`}
                      style={{ transform: "translateZ(0)" }}
                    >
                      {item.foto ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={item.foto} alt="Foto" className="w-full h-full object-cover" />
                      ) : (
                        <User size={18} className="text-slate-400" />
                      )}
                    </div>
                  </td>
                  <td className="p-4">
                    <div className="font-bold text-slate-800">{item.nisn}</div>
                    <div className="text-[11px] text-slate-500">NIS: {item.nis || "-"}</div>
                  </td>
                  <td className="p-4">
                    <div className="font-bold text-slate-800 flex items-center gap-2 mb-1.5">
                      {item.nama}
                      <span className={`inline-flex px-1.5 py-0.5 rounded text-[10px] font-bold ${item.gender === 'P' ? 'bg-pink-50 text-pink-600' : 'bg-rose-50 text-rose-600'}`}>
                        {item.gender}
                      </span>
                    </div>
                    {/* Progress Bar Profil */}
                    <div className="w-48">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Profil</span>
                        <span className="text-[10px] font-bold text-slate-600">{calculateProfileCompletion(item)}%</span>
                      </div>
                      <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                        <div className={`h-full ${getProfileProgressColor(calculateProfileCompletion(item))} transition-all duration-1000`} style={{ width: `${calculateProfileCompletion(item)}%` }}></div>
                      </div>
                    </div>
                  </td>
                  <td className="p-4 text-center font-bold text-slate-600">
                    <span className="bg-slate-100 px-2.5 py-1 rounded-lg text-xs">{item.kelas?.nama}</span>
                  </td>
                  <td className="p-4 text-center">
                    <div className="flex items-center justify-center gap-2">
                      {item.hp ? (
                        <a href={getWaLink(item.hp)} target="_blank" rel="noopener noreferrer" className="p-2 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 hover:text-emerald-700 rounded-lg transition-colors title='Chat Siswa'" title="Chat Siswa">
                          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16">
                            <path d="M13.601 2.326A7.854 7.854 0 0 0 7.994 0C3.627 0 .068 3.558.064 7.926c0 1.399.366 2.76 1.057 3.965L0 16l4.204-1.102a7.933 7.933 0 0 0 3.79.965h.004c4.368 0 7.926-3.558 7.93-7.93A7.898 7.898 0 0 0 13.6 2.326zM7.994 14.521a6.573 6.573 0 0 1-3.356-.92l-.24-.144-2.494.654.666-2.433-.156-.251a6.56 6.56 0 0 1-1.007-3.505c0-3.626 2.957-6.584 6.591-6.584a6.56 6.56 0 0 1 4.66 1.931 6.557 6.557 0 0 1 1.928 4.66c-.004 3.639-2.961 6.592-6.592 6.592zm3.615-4.934c-.197-.099-1.17-.578-1.353-.646-.182-.065-.315-.099-.445.099-.133.197-.513.646-.627.775-.114.133-.232.148-.43.05-.197-.1-.836-.308-1.592-.985-.59-.525-.985-1.175-1.103-1.372-.114-.198-.011-.304.088-.403.087-.088.197-.232.296-.346.1-.114.133-.198.198-.33.065-.134.034-.248-.015-.347-.05-.099-.445-1.076-.612-1.47-.16-.389-.323-.335-.445-.34-.114-.007-.247-.007-.38-.007a.729.729 0 0 0-.529.247c-.182.198-.691.677-.691 1.654 0 .977.71 1.916.81 2.049.098.133 1.394 2.132 3.383 2.992.47.205.84.326 1.129.418.475.152.904.129 1.246.08.38-.058 1.171-.48 1.338-.943.164-.464.164-.86.114-.943-.049-.084-.182-.133-.38-.232z"/>
                          </svg>
                        </a>
                      ) : <span className="p-2 text-slate-200 cursor-not-allowed" title="No HP Siswa Kosong"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16"><path d="M13.601 2.326A7.854 7.854 0 0 0 7.994 0C3.627 0 .068 3.558.064 7.926c0 1.399.366 2.76 1.057 3.965L0 16l4.204-1.102a7.933 7.933 0 0 0 3.79.965h.004c4.368 0 7.926-3.558 7.93-7.93A7.898 7.898 0 0 0 13.6 2.326z"/></svg></span>}
                      
                      {item.hp_ortu ? (
                        <a href={getWaLink(item.hp_ortu)} target="_blank" rel="noopener noreferrer" className="p-2 bg-rose-50 text-rose-600 hover:bg-rose-100 hover:text-rose-700 rounded-lg transition-colors title='Chat Orang Tua'" title="Chat Orang Tua">
                          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16">
                            <path d="M13.601 2.326A7.854 7.854 0 0 0 7.994 0C3.627 0 .068 3.558.064 7.926c0 1.399.366 2.76 1.057 3.965L0 16l4.204-1.102a7.933 7.933 0 0 0 3.79.965h.004c4.368 0 7.926-3.558 7.93-7.93A7.898 7.898 0 0 0 13.6 2.326zM7.994 14.521a6.573 6.573 0 0 1-3.356-.92l-.24-.144-2.494.654.666-2.433-.156-.251a6.56 6.56 0 0 1-1.007-3.505c0-3.626 2.957-6.584 6.591-6.584a6.56 6.56 0 0 1 4.66 1.931 6.557 6.557 0 0 1 1.928 4.66c-.004 3.639-2.961 6.592-6.592 6.592zm3.615-4.934c-.197-.099-1.17-.578-1.353-.646-.182-.065-.315-.099-.445.099-.133.197-.513.646-.627.775-.114.133-.232.148-.43.05-.197-.1-.836-.308-1.592-.985-.59-.525-.985-1.175-1.103-1.372-.114-.198-.011-.304.088-.403.087-.088.197-.232.296-.346.1-.114.133-.198.198-.33.065-.134.034-.248-.015-.347-.05-.099-.445-1.076-.612-1.47-.16-.389-.323-.335-.445-.34-.114-.007-.247-.007-.38-.007a.729.729 0 0 0-.529.247c-.182.198-.691.677-.691 1.654 0 .977.71 1.916.81 2.049.098.133 1.394 2.132 3.383 2.992.47.205.84.326 1.129.418.475.152.904.129 1.246.08.38-.058 1.171-.48 1.338-.943.164-.464.164-.86.114-.943-.049-.084-.182-.133-.38-.232z"/>
                          </svg>
                        </a>
                      ) : <span className="p-2 text-slate-200 cursor-not-allowed" title="No HP Ortu Kosong"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16"><path d="M13.601 2.326A7.854 7.854 0 0 0 7.994 0C3.627 0 .068 3.558.064 7.926c0 1.399.366 2.76 1.057 3.965L0 16l4.204-1.102a7.933 7.933 0 0 0 3.79.965h.004c4.368 0 7.926-3.558 7.93-7.93A7.898 7.898 0 0 0 13.6 2.326z"/></svg></span>}
                    </div>
                  </td>
                  <td className="p-4 flex justify-center gap-1.5">
                    <button 
                      onClick={() => setSelectedDetail(item)}
                      className="p-2 text-pink-600 hover:bg-pink-50 rounded-lg transition-colors"
                      title="Lihat Detail"
                    >
                      <User size={16} />
                    </button>
                    {isBkOrAdmin && (
                      <button
                        onClick={() => router.push(getCatatanPath(item.id))}
                        className="p-2 text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                        title="Catatan BK (Bimbingan, Konseling, Prestasi & Home Visit)"
                      >
                        <ClipboardList size={16} />
                      </button>
                    )}
                    {isAdmin && (
                      <>
                        <button 
                          onClick={() => { 
                            const nextForm = {
                              ...createEmptySiswaForm(),
                              id: item.id,
                              nisn: item.nisn,
                              nis: item.nis || "",
                              nama: item.nama,
                              gender: item.gender || "L",
                              kelas_id: item.kelas_id,
                              email: item.email || "",
                              hp: item.hp || "",
                              hp_ortu: item.hp_ortu || "",
                              nik: item.nik || "",
                              kk: item.kk || "",
                              tmp_lahir: item.tmp_lahir || "",
                              tgl_lahir: item.tgl_lahir ? new Date(item.tgl_lahir).toISOString().split('T')[0] : "",
                              akta_lahir: item.akta_lahir || "",
                              alamat: item.alamat || "",
                              existing_foto: item.foto || "",
                              password: item.password || "",
                            };
                            for (const k of SISWA_EXTRA_STRING_KEYS) nextForm[k] = item[k] || "";
                            for (const k of SISWA_EXTRA_DATE_KEYS) nextForm[k] = item[k] ? new Date(item[k]).toISOString().split('T')[0] : "";
                            setFormData(nextForm); 
                            setPreviewImage(item.foto || null);
                            setIsOpen(true); 
                          }}
                          className="p-2 text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                          title="Edit"
                        >
                          <Edit size={16} />
                        </button>
                        <button 
                          onClick={() => handleDelete(item.id)}
                          className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                          title="Hapus"
                        >
                          <Trash2 size={16} />
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        
        {/* Pagination Controls */}
        <div className="p-4 border-t border-slate-200 bg-slate-50 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="text-sm text-slate-500">
            Menampilkan <span className="font-bold text-slate-700">{filteredData.length === 0 ? 0 : (safeCurrentPage - 1) * itemsPerPage + 1}</span> hingga <span className="font-bold text-slate-700">{Math.min(safeCurrentPage * itemsPerPage, filteredData.length)}</span> dari <span className="font-bold text-slate-700">{filteredData.length}</span> data siswa
          </div>
          <div className="flex items-center gap-1">
            <button 
              disabled={safeCurrentPage === 1}
              onClick={() => setCurrentPage(Math.max(1, safeCurrentPage - 1))}
              className="px-3 py-1.5 text-sm font-medium rounded-lg text-slate-600 hover:bg-slate-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              Sebelumnya
            </button>
            <div className="px-3 py-1.5 text-sm font-bold text-slate-800 bg-white rounded-lg border border-slate-200">
              {safeCurrentPage} / {totalPages || 1}
            </div>
            <button 
              disabled={safeCurrentPage === totalPages || totalPages === 0}
              onClick={() => setCurrentPage(Math.min(totalPages, safeCurrentPage + 1))}
              className="px-3 py-1.5 text-sm font-medium rounded-lg text-slate-600 hover:bg-slate-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              Selanjutnya
            </button>
          </div>
        </div>
      </div>

      {/* Modal Detail Siswa */}
      {selectedDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in overflow-y-auto pt-10 pb-10">
          <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto overflow-x-hidden bg-white border border-slate-200 rounded-3xl shadow-2xl animate-in zoom-in-95 relative">
            <div className="sticky top-4 z-20 flex justify-end pr-4 h-0 overflow-visible pointer-events-none">
              <button onClick={() => setSelectedDetail(null)} className="pointer-events-auto w-8 h-8 bg-white/90 hover:bg-white text-slate-600 rounded-full flex items-center justify-center shadow-md transition-colors">✕</button>
            </div>
            
            <div className="w-full bg-gradient-to-r from-rose-600 to-pink-600 p-6 md:p-8 pr-14 flex flex-col md:flex-row items-center gap-6 rounded-t-3xl">
              <div 
                onClick={() => selectedDetail.foto && setModalImage(selectedDetail.foto)}
                className={`w-32 h-32 rounded-full overflow-hidden bg-slate-100 flex items-center justify-center border-4 border-white shadow-lg relative z-10 flex-shrink-0 ${selectedDetail.foto ? 'cursor-pointer' : ''}`}
                style={{ transform: "translateZ(0)" }}
              >
                {selectedDetail.foto ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={selectedDetail.foto} alt="Foto Profil" className="w-full h-full object-cover" />
                ) : (
                  <User size={48} className="text-slate-300" />
                )}
              </div>
              <div className="text-center md:text-left text-white flex-1">
                <h2 className="text-2xl font-bold mb-1">{selectedDetail.nama}</h2>
                <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 text-sm font-medium text-rose-100 mb-3">
                  <span className="bg-white/20 px-2.5 py-0.5 rounded-lg border border-white/10">NISN: {selectedDetail.nisn}</span>
                  <span className="bg-white/20 px-2.5 py-0.5 rounded-lg border border-white/10">Kelas {selectedDetail.kelas?.nama || "-"}</span>
                  <span className="bg-white/20 px-2.5 py-0.5 rounded-lg border border-white/10">{selectedDetail.gender === 'P' ? 'Perempuan' : 'Laki-laki'}</span>
                  <span className="bg-white/20 px-2.5 py-0.5 rounded-lg border border-white/10">{selectedDetail.status || "Aktif"}</span>
                </div>
                
                <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 mt-2">
                  {selectedDetail.hp && (
                    <a href={getWaLink(selectedDetail.hp)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold rounded-lg shadow-sm transition-colors">
                      <MessageCircle size={14} /> WA Siswa ({selectedDetail.hp})
                    </a>
                  )}
                  {selectedDetail.hp_ortu && (
                    <a href={getWaLink(selectedDetail.hp_ortu)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-lg shadow-sm transition-colors">
                      <MessageCircle size={14} /> WA Ortu ({selectedDetail.hp_ortu})
                    </a>
                  )}
                  {isBkOrAdmin && (
                    <button
                      onClick={() => {
                        const targetId = selectedDetail.id;
                        setSelectedDetail(null);
                        router.push(getCatatanPath(targetId));
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg shadow-sm transition-colors"
                    >
                      <ClipboardList size={14} /> Buka Catatan BK
                    </button>
                  )}
                </div>
                
                {/* Progress Bar Profil */}
                <div className="mt-4 max-w-sm">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[11px] font-bold text-rose-100 uppercase tracking-wider">Kelengkapan Profil</span>
                    <span className="text-xs font-bold text-white">{calculateProfileCompletion(selectedDetail)}%</span>
                  </div>
                  <div className="w-full bg-black/20 rounded-full h-2.5 overflow-hidden">
                    <div className={`h-full ${getProfileProgressColor(calculateProfileCompletion(selectedDetail))} transition-all duration-1000`} style={{ width: `${calculateProfileCompletion(selectedDetail)}%` }}></div>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-6 md:p-8 grid grid-cols-1 md:grid-cols-2 gap-6 bg-slate-50">
              <div className="space-y-4">
                <div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">No. HP / WhatsApp Siswa</div>
                  {selectedDetail.hp ? (
                    <a
                      href={getWaLink(selectedDetail.hp)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 text-sm font-bold text-emerald-600 hover:text-emerald-700 hover:underline"
                    >
                      <Phone size={14} /> {selectedDetail.hp}
                      <span className="px-2 py-0.5 text-[10px] rounded-md bg-emerald-100 text-emerald-700">Buka WA</span>
                    </a>
                  ) : (
                    <div className="text-sm font-bold text-slate-700">-</div>
                  )}
                </div>
                <div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Email</div>
                  <div className="text-sm font-bold text-slate-700">{selectedDetail.email || "-"}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">NIS / NISN</div>
                  <div className="text-sm font-bold text-slate-700">{selectedDetail.nis || "-"} / {selectedDetail.nisn || "-"}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Tempat, Tanggal Lahir</div>
                  <div className="text-sm font-bold text-slate-700">
                    {selectedDetail.tmp_lahir || "-"}, {formatDateId(selectedDetail.tgl_lahir)}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Agama</div>
                    <div className="text-sm font-bold text-slate-700">{selectedDetail.agama || "-"}</div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Kewarganegaraan</div>
                    <div className="text-sm font-bold text-slate-700">{selectedDetail.kewarganegaraan || "-"}</div>
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">No. Telepon Rumah</div>
                  <div className="text-sm font-bold text-slate-700">{selectedDetail.telp_rumah || "-"}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Ekstrakurikuler</div>
                  <div className="text-sm font-bold text-slate-700">{selectedDetail.ekskul || "-"}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Alamat Jalan</div>
                  <div className="text-sm font-bold text-slate-700 leading-relaxed whitespace-pre-line">{selectedDetail.alamat || "-"}</div>
                  {(selectedDetail.rt_rw || selectedDetail.dusun || selectedDetail.desa_kelurahan || selectedDetail.kecamatan || selectedDetail.kabupaten || selectedDetail.provinsi || selectedDetail.kode_pos) && (
                    <div className="mt-1.5 text-xs text-slate-600 space-y-0.5">
                      {(selectedDetail.rt_rw || selectedDetail.dusun) && (
                        <div>RT/RW: <b>{selectedDetail.rt_rw || "-"}</b> • Dusun: <b>{selectedDetail.dusun || "-"}</b></div>
                      )}
                      {(selectedDetail.desa_kelurahan || selectedDetail.kecamatan) && (
                        <div>Desa/Kel: <b>{selectedDetail.desa_kelurahan || "-"}</b> • Kec: <b>{selectedDetail.kecamatan || "-"}</b></div>
                      )}
                      {(selectedDetail.kabupaten || selectedDetail.provinsi || selectedDetail.kode_pos) && (
                        <div>{[selectedDetail.kabupaten, selectedDetail.provinsi, selectedDetail.kode_pos].filter(Boolean).join(", ")}</div>
                      )}
                    </div>
                  )}
                  {extractCoordinates(selectedDetail.alamat) && (
                    <a 
                      href={`https://www.google.com/maps?q=${extractCoordinates(selectedDetail.alamat).lat},${extractCoordinates(selectedDetail.alamat).lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 mt-2 px-3 py-1.5 bg-pink-50 text-pink-600 hover:bg-pink-100 rounded-lg text-xs font-bold transition-colors"
                    >
                      <MapPin size={14} /> Lihat di Google Maps
                    </a>
                  )}
                </div>
              </div>
              <div className="space-y-4">
                <div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Nama Ayah / NIK Ayah</div>
                  <div className="text-sm font-bold text-slate-700">{selectedDetail.nama_ayah || selectedDetail.nama_ortu || "-"}</div>
                  <div className="text-xs text-slate-500">NIK: {selectedDetail.nik_ayah || "-"}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Nama Ibu / NIK Ibu</div>
                  <div className="text-sm font-bold text-slate-700">{selectedDetail.nama_ibu || "-"}</div>
                  <div className="text-xs text-slate-500">NIK: {selectedDetail.nik_ibu || "-"}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Pekerjaan Orang Tua</div>
                  <div className="text-sm font-bold text-slate-700">{selectedDetail.pekerjaan_ortu || "-"}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">No. HP / WhatsApp Orang Tua</div>
                  {selectedDetail.hp_ortu ? (
                    <a
                      href={getWaLink(selectedDetail.hp_ortu)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 text-sm font-bold text-emerald-600 hover:text-emerald-700 hover:underline"
                    >
                      <Phone size={14} /> {selectedDetail.hp_ortu}
                      <span className="px-2 py-0.5 text-[10px] rounded-md bg-emerald-100 text-emerald-700">Buka WA</span>
                    </a>
                  ) : (
                    <div className="text-sm font-bold text-slate-700">-</div>
                  )}
                </div>
                <div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">NIK Kependudukan</div>
                  <div className="text-sm font-bold text-slate-700">{selectedDetail.nik || "-"}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Nomor Kartu Keluarga (KK)</div>
                  <div className="text-sm font-bold text-slate-700">{selectedDetail.kk || "-"}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Nomor Akta Kelahiran</div>
                  <div className="text-sm font-bold text-slate-700">{selectedDetail.akta_lahir || "-"}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Riwayat Penerimaan / Pindahan</div>
                  <div className="text-sm font-bold text-slate-700">
                    Diterima: {selectedDetail.diterima_kelas || "-"} ({formatDateId(selectedDetail.diterima_tanggal)})
                  </div>
                  {(selectedDetail.asal_sekolah_pindahan || selectedDetail.alasan_pindah) && (
                    <div className="text-xs text-slate-600 mt-1">
                      Pindahan dari: <b>{selectedDetail.asal_sekolah_pindahan || "-"}</b>
                      {selectedDetail.alasan_pindah ? ` (${selectedDetail.alasan_pindah})` : ""}
                    </div>
                  )}
                </div>
                <div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Status Siswa & Akun Login</div>
                  <div className="text-sm font-bold text-slate-700">
                    {selectedDetail.status || "Aktif"} • {selectedDetail.password ? "Password Sudah Diatur" : "Belum Pernah Login"}
                  </div>
                </div>
              </div>
              <div className="md:col-span-2 pt-2 border-t border-slate-200">
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Catatan Profil Siswa</div>
                <div className="text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-xl p-3 whitespace-pre-line">
                  {selectedDetail.catatan || "-"}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Form Tambah/Edit Manual Lengkap */}
      {isAdmin && isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in overflow-y-auto pt-10 pb-10">
          <div className="w-full max-w-4xl bg-white border border-slate-200 rounded-2xl shadow-2xl p-6 md:p-8 my-auto animate-in zoom-in-95 relative">
            <button onClick={() => setIsOpen(false)} className="absolute top-6 right-6 w-8 h-8 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-full flex items-center justify-center transition-colors">✕</button>
            <h3 className="text-xl font-bold text-slate-800 mb-6 pb-4 border-b border-slate-100">{formData.id ? 'Edit' : 'Tambah'} Biodata Siswa</h3>
            
            <form onSubmit={handleSubmit}>
              <div className="flex flex-col md:flex-row gap-8">
                
                {/* Kolom Kiri: Foto & Akses */}
                <div className="w-full md:w-1/3 space-y-6">
                  <div className="flex flex-col items-center">
                    <div 
                      onClick={() => previewImage && setModalImage(previewImage)}
                      className={`w-32 h-32 rounded-2xl bg-slate-100 border-2 border-dashed border-slate-300 flex items-center justify-center overflow-hidden mb-4 relative group z-10 ${previewImage ? 'cursor-pointer' : ''}`}
                      style={{ transform: "translateZ(0)" }}
                    >
                      {previewImage ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={previewImage} alt="Preview" className="w-full h-full object-cover" />
                      ) : (
                        <div className="text-center text-slate-400">
                          <User size={32} className="mx-auto mb-2 opacity-50" />
                          <span className="text-[10px] font-bold">Pilih Foto</span>
                        </div>
                      )}
                      <label className="absolute inset-0 bg-black/40 flex items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer">
                        <Upload size={24} />
                        <input type="file" accept="image/*" className="hidden" ref={fileInputRef} onChange={handleImageChange} />
                      </label>
                    </div>
                    <p className="text-xs text-slate-500 text-center font-medium">Klik kotak di atas untuk mengunggah Pas Foto siswa (Maks 2MB).</p>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Pilih Kelas *</label>
                      <select required value={formData.kelas_id} onChange={e => setFormData({...formData, kelas_id: e.target.value})} className="w-full px-3 py-2 border border-slate-200 rounded-xl outline-none focus:border-rose-400 focus:ring-2 focus:ring-rose-100 font-bold bg-white">
                        <option value="">-- Kelas --</option>
                        {kelasList.map(k => <option key={k.id} value={k.id}>{k.nama}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Email Aktif</label>
                      <input type="email" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} className="w-full px-3 py-2 border border-slate-200 rounded-xl outline-none focus:border-rose-400 font-medium" />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Jenis Kelamin *</label>
                      <select required value={formData.gender} onChange={e => setFormData({...formData, gender: e.target.value})} className="w-full px-3 py-2 border border-slate-200 rounded-xl outline-none focus:border-rose-400 font-bold bg-white">
                        <option value="L">Laki-laki (L)</option>
                        <option value="P">Perempuan (P)</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Kolom Kanan: Data Diri Lengkap */}
                <div className="w-full md:w-2/3 space-y-4">
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">NISN *</label>
                      <input type="text" required value={formData.nisn} onChange={e => setFormData({...formData, nisn: e.target.value})} className="w-full px-3 py-2 border border-slate-200 rounded-xl outline-none focus:border-rose-400 font-bold bg-slate-50" />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">NIS (Nomor Induk Sekolah)</label>
                      <input type="text" value={formData.nis} onChange={e => setFormData({...formData, nis: e.target.value})} className="w-full px-3 py-2 border border-slate-200 rounded-xl outline-none focus:border-rose-400 font-medium" />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Nama Lengkap Siswa *</label>
                    <input type="text" required value={formData.nama} onChange={e => setFormData({...formData, nama: e.target.value})} className="w-full px-3 py-2 border border-slate-200 rounded-xl outline-none focus:border-rose-400 font-bold" />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">NIK (Nomor Induk Kependudukan)</label>
                      <input type="text" value={formData.nik} onChange={e => setFormData({...formData, nik: e.target.value})} className="w-full px-3 py-2 border border-slate-200 rounded-xl outline-none focus:border-rose-400 font-medium" />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 mb-1">No. KK</label>
                      <input type="text" value={formData.kk} onChange={e => setFormData({...formData, kk: e.target.value})} className="w-full px-3 py-2 border border-slate-200 rounded-xl outline-none focus:border-rose-400 font-medium" />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 mb-1">Password Akses</label>
                      <input type="text" placeholder="Biarkan kosong jika tidak ingin mengubah" value={formData.password} onChange={e => setFormData({...formData, password: e.target.value})} className="w-full px-3 py-2 border border-slate-200 rounded-xl outline-none focus:border-rose-400 font-medium" />
                      <p className="text-[10px] text-slate-400 mt-1">Kosongkan jika ingin mempertahankan password saat ini (jika sedang mengedit).</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Tempat Lahir</label>
                      <input type="text" value={formData.tmp_lahir} onChange={e => setFormData({...formData, tmp_lahir: e.target.value})} className="w-full px-3 py-2 border border-slate-200 rounded-xl outline-none focus:border-rose-400 font-medium" />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Tanggal Lahir</label>
                      <input type="date" value={formData.tgl_lahir} onChange={e => setFormData({...formData, tgl_lahir: e.target.value})} className="w-full px-3 py-2 border border-slate-200 rounded-xl outline-none focus:border-rose-400 font-medium bg-white" />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">No. Akta Kelahiran</label>
                      <input type="text" value={formData.akta_lahir} onChange={e => setFormData({...formData, akta_lahir: e.target.value})} className="w-full px-3 py-2 border border-slate-200 rounded-xl outline-none focus:border-rose-400 font-medium" />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Agama</label>
                      <input type="text" value={formData.agama} onChange={e => setFormData({...formData, agama: e.target.value})} className="w-full px-3 py-2 border border-slate-200 rounded-xl outline-none focus:border-rose-400 font-medium" />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Kewarganegaraan</label>
                      <input type="text" value={formData.kewarganegaraan} onChange={e => setFormData({...formData, kewarganegaraan: e.target.value})} className="w-full px-3 py-2 border border-slate-200 rounded-xl outline-none focus:border-rose-400 font-medium" />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">No. Telepon Rumah</label>
                      <input type="text" value={formData.telp_rumah} onChange={e => setFormData({...formData, telp_rumah: e.target.value})} className="w-full px-3 py-2 border border-slate-200 rounded-xl outline-none focus:border-rose-400 font-medium" />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">No. HP Siswa</label>
                      <input type="text" value={formData.hp} onChange={e => setFormData({...formData, hp: e.target.value})} className="w-full px-3 py-2 border border-slate-200 rounded-xl outline-none focus:border-rose-400 font-medium" />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">No. HP Orang Tua</label>
                      <input type="text" value={formData.hp_ortu} onChange={e => setFormData({...formData, hp_ortu: e.target.value})} className="w-full px-3 py-2 border border-slate-200 rounded-xl outline-none focus:border-rose-400 font-medium" />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Alamat Jalan</label>
                    <textarea rows="2" value={formData.alamat} onChange={e => setFormData({...formData, alamat: e.target.value})} className="w-full px-3 py-2 border border-slate-200 rounded-xl outline-none focus:border-rose-400 font-medium resize-none"></textarea>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">RT / RW</label>
                      <input type="text" value={formData.rt_rw} onChange={e => setFormData({...formData, rt_rw: e.target.value})} className="w-full px-3 py-2 border border-slate-200 rounded-xl outline-none focus:border-rose-400 text-sm" />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Dusun</label>
                      <input type="text" value={formData.dusun} onChange={e => setFormData({...formData, dusun: e.target.value})} className="w-full px-3 py-2 border border-slate-200 rounded-xl outline-none focus:border-rose-400 text-sm" />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Desa / Kelurahan</label>
                      <input type="text" value={formData.desa_kelurahan} onChange={e => setFormData({...formData, desa_kelurahan: e.target.value})} className="w-full px-3 py-2 border border-slate-200 rounded-xl outline-none focus:border-rose-400 text-sm" />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Kecamatan</label>
                      <input type="text" value={formData.kecamatan} onChange={e => setFormData({...formData, kecamatan: e.target.value})} className="w-full px-3 py-2 border border-slate-200 rounded-xl outline-none focus:border-rose-400 text-sm" />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Kabupaten / Kota</label>
                      <input type="text" value={formData.kabupaten} onChange={e => setFormData({...formData, kabupaten: e.target.value})} className="w-full px-3 py-2 border border-slate-200 rounded-xl outline-none focus:border-rose-400 text-sm" />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Provinsi</label>
                      <input type="text" value={formData.provinsi} onChange={e => setFormData({...formData, provinsi: e.target.value})} className="w-full px-3 py-2 border border-slate-200 rounded-xl outline-none focus:border-rose-400 text-sm" />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Kode Pos</label>
                      <input type="text" value={formData.kode_pos} onChange={e => setFormData({...formData, kode_pos: e.target.value})} className="w-full px-3 py-2 border border-slate-200 rounded-xl outline-none focus:border-rose-400 text-sm" />
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Nama Ayah</label>
                      <input type="text" value={formData.nama_ayah} onChange={e => setFormData({...formData, nama_ayah: e.target.value})} className="w-full px-3 py-2 border border-slate-200 rounded-xl outline-none focus:border-rose-400 text-sm" />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">NIK Ayah</label>
                      <input type="text" value={formData.nik_ayah} onChange={e => setFormData({...formData, nik_ayah: e.target.value})} className="w-full px-3 py-2 border border-slate-200 rounded-xl outline-none focus:border-rose-400 text-sm" />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Nama Ibu</label>
                      <input type="text" value={formData.nama_ibu} onChange={e => setFormData({...formData, nama_ibu: e.target.value})} className="w-full px-3 py-2 border border-slate-200 rounded-xl outline-none focus:border-rose-400 text-sm" />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">NIK Ibu</label>
                      <input type="text" value={formData.nik_ibu} onChange={e => setFormData({...formData, nik_ibu: e.target.value})} className="w-full px-3 py-2 border border-slate-200 rounded-xl outline-none focus:border-rose-400 text-sm" />
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Diterima Kelas</label>
                      <input type="text" value={formData.diterima_kelas} onChange={e => setFormData({...formData, diterima_kelas: e.target.value})} className="w-full px-3 py-2 border border-slate-200 rounded-xl outline-none focus:border-rose-400 text-sm" />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Diterima Tanggal</label>
                      <input type="date" value={formData.diterima_tanggal} onChange={e => setFormData({...formData, diterima_tanggal: e.target.value})} className="w-full px-3 py-2 border border-slate-200 rounded-xl outline-none focus:border-rose-400 text-sm bg-white" />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Pindahan Dari Sekolah</label>
                      <input type="text" value={formData.asal_sekolah_pindahan} onChange={e => setFormData({...formData, asal_sekolah_pindahan: e.target.value})} className="w-full px-3 py-2 border border-slate-200 rounded-xl outline-none focus:border-rose-400 text-sm" />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Alasan Pindah Sekolah</label>
                      <input type="text" value={formData.alasan_pindah} onChange={e => setFormData({...formData, alasan_pindah: e.target.value})} className="w-full px-3 py-2 border border-slate-200 rounded-xl outline-none focus:border-rose-400 text-sm" />
                    </div>
                  </div>
                </div>

              </div>

              <div className="flex gap-3 justify-end mt-8 pt-6 border-t border-slate-100">
                <button type="submit" className="px-6 py-2.5 rounded-xl font-bold text-white bg-rose-600 hover:bg-rose-700 shadow-md shadow-rose-200 transition-colors">Simpan Biodata Lengkap</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Import Excel */}
      {isAdmin && isImportOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-2xl p-6 animate-in zoom-in-95">
            <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2"><Upload size={20} className="text-emerald-600" /> Impor Excel Massal</h3>
            
            <div className="mb-4 bg-rose-50 border border-rose-200 p-4 rounded-xl text-sm text-rose-800">
              <p className="font-bold mb-1">Langkah-langkah (Mendukung Format Dapodik):</p>
              <ol className="list-decimal pl-4 space-y-1 text-xs">
                <li>Gunakan file Excel Format Dapodik langsung atau download template di bawah.</li>
                <li>Aktifkan opsi <b>Otomatis dari kolom Diterima Kelas</b> untuk impor banyak kelas sekaligus (kelas baru dibuat otomatis).</li>
                <li>Pilih file Excel lalu konfirmasi jumlah siswa sebelum diproses.</li>
              </ol>
              <button onClick={downloadTemplate} className="mt-3 flex items-center gap-2 px-3 py-1.5 bg-white border border-rose-200 text-rose-700 font-bold rounded-lg shadow-sm hover:bg-rose-100 transition-colors text-xs">
                <Download size={14} /> Download Template Excel (Dapodik)
              </button>
            </div>

            <div className="space-y-3 mb-5">
              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={importUseExcelKelas}
                  onChange={e => setImportUseExcelKelas(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span className="text-xs font-medium text-slate-700">
                  <b className="block text-slate-800">Petakan kelas otomatis dari Excel (kolom Diterima Kelas)</b>
                  Cocok untuk impor multi-kelas sekaligus (misal X MP, X RPL, X AK, dll).
                </span>
              </label>

              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={importUpdateExisting}
                  onChange={e => setImportUpdateExisting(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span className="text-xs font-medium text-slate-700">
                  <b className="block text-slate-800">Perbarui data jika NISN sudah terdaftar</b>
                  Kosongkan centang ini jika hanya ingin menambahkan siswa yang belum ada.
                </span>
              </label>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  {importUseExcelKelas ? "Kelas Tujuan Cadangan (jika kolom Diterima Kelas kosong):" : "Pilih Kelas Tujuan: *"}
                </label>
                <select 
                  value={importKelasId} 
                  onChange={e => setImportKelasId(e.target.value)} 
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-xl outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100 transition-all font-bold bg-white text-sm"
                >
                  <option value="">{importUseExcelKelas ? "-- Otomatis Sesuai Excel --" : "-- Pilih Kelas --"}</option>
                  {kelasList.map(k => <option key={k.id} value={k.id}>{k.nama}</option>)}
                </select>
              </div>
            </div>
            
            <div className="flex gap-3 justify-end pt-4 border-t border-slate-100">
              <button onClick={() => setIsImportOpen(false)} className="px-5 py-2 rounded-xl font-bold text-slate-500 hover:bg-slate-100 transition-colors">Batal</button>
              <label className="px-5 py-2 rounded-xl font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-md shadow-emerald-200 transition-colors cursor-pointer">
                Pilih File & Impor
                <input type="file" accept=".xlsx, .xls" className="hidden" ref={importFileInputRef} onChange={handleFileUpload} />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* Modal Preview Foto */}
      {modalImage && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm animate-in fade-in" onClick={() => setModalImage(null)}>
          <div className="relative max-w-2xl max-h-[90vh] rounded-xl overflow-hidden shadow-2xl" onClick={e => e.stopPropagation()}>
            <button onClick={() => setModalImage(null)} className="absolute top-4 right-4 w-8 h-8 bg-black/50 hover:bg-black/80 text-white rounded-full flex items-center justify-center backdrop-blur-md transition-colors">✕</button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={modalImage} alt="Preview Foto" className="w-full h-auto object-contain max-h-[85vh]" />
          </div>
        </div>
      )}
    </div>
  );
}

export default function SiswaPage() {
  return (
    <Suspense fallback={<div className="flex justify-center items-center min-h-[60vh]"><div className="w-10 h-10 border-4 border-rose-500 border-t-transparent rounded-full animate-spin"></div></div>}>
      <SiswaContent />
    </Suspense>
  );
}
