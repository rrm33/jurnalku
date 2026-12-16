"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { getTugasDenganPenilaian, simpanNilaiMasal, toggleActiveTugas } from "@/actions/penilaian";
import { ArrowLeft, CheckCircle2, Clock, Download, FileText, CheckSquare, FileWarning, Search, Save, AlertCircle, X, ExternalLink, Code2, Copy, Check, Play } from "lucide-react";
import FileViewerModal from "@/components/FileViewerModal";
import CodePreviewModal from "@/components/CodePreviewModal";
import Linkify from "@/components/Linkify";
import Countdown from "@/components/Countdown";
import Link from "next/link";
import Swal from "sweetalert2";

export default function PenilaianPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const source = searchParams.get('source');
  
  const handleBack = () => {
    if (source === 'penilaian') {
      router.push('/beranda/penilaian');
    } else {
      router.push('/beranda/rpp');
    }
  };
  
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [fileToView, setFileToView] = useState(null);
  const [codeModalData, setCodeModalData] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  
  // State untuk melacak form input nilai (key = siswa_id, value = nilai string)
  const [nilaiState, setNilaiState] = useState({});
  const [jawabanState, setJawabanState] = useState({});
  const [catatanState, setCatatanState] = useState({});


  const fetchData = async () => {
    setLoading(true);
    const res = await getTugasDenganPenilaian(params.id);
    
    if (res.success && res.data.tugas) {
      setData(res.data);
      
      // Initialize nilai dan jawaban state dari data yang ada di database
      const initialNilai = {};
      const initialJawaban = {};
      const initialCatatan = {};
      res.data.siswaList.forEach(siswa => {
        const pengumpulan = siswa.pengumpulanTugas && siswa.pengumpulanTugas.length > 0 ? siswa.pengumpulanTugas[0] : null;
        if (pengumpulan && pengumpulan.nilai !== null) {
          initialNilai[siswa.id] = pengumpulan.nilai.toString();
        } else {
          initialNilai[siswa.id] = "";
        }
        
        if (pengumpulan && pengumpulan.input_jawaban !== null) {
          initialJawaban[siswa.id] = pengumpulan.input_jawaban || "";
        } else {
          initialJawaban[siswa.id] = "";
        }

        if (pengumpulan && pengumpulan.catatan_guru !== null) {
          initialCatatan[siswa.id] = pengumpulan.catatan_guru || "";
        } else {
          initialCatatan[siswa.id] = "";
        }
      });
      setNilaiState(initialNilai);
      setJawabanState(initialJawaban);
      setCatatanState(initialCatatan);
    } else {
      // Jika tugas null atau gagal
      setData(res.success ? res.data : null);
    }
    
    setLoading(false);
  };

  const handleCopyCode = async (siswaId, kode) => {
    if (!kode) return;
    try {
      await navigator.clipboard.writeText(kode);
      setCopiedId(siswaId);
      setTimeout(() => setCopiedId((prev) => (prev === siswaId ? null : prev)), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  useEffect(() => {
    if (!params.id) return;
    let active = true;
    (async () => {
      const res = await getTugasDenganPenilaian(params.id);
      if (!active) return;

      if (res.success && res.data.tugas) {
        setData(res.data);
        const initialNilai = {};
        const initialJawaban = {};
        const initialCatatan = {};
        res.data.siswaList.forEach(siswa => {
          const pengumpulan = siswa.pengumpulanTugas && siswa.pengumpulanTugas.length > 0 ? siswa.pengumpulanTugas[0] : null;
          initialNilai[siswa.id] = (pengumpulan && pengumpulan.nilai !== null) ? pengumpulan.nilai.toString() : "";
          initialJawaban[siswa.id] = (pengumpulan && pengumpulan.input_jawaban !== null) ? (pengumpulan.input_jawaban || "") : "";
          initialCatatan[siswa.id] = (pengumpulan && pengumpulan.catatan_guru !== null) ? (pengumpulan.catatan_guru || "") : "";
        });
        setNilaiState(initialNilai);
        setJawabanState(initialJawaban);
        setCatatanState(initialCatatan);
      } else {
        setData(res.success ? res.data : null);
      }
      setLoading(false);
    })();
    return () => { active = false; };
  }, [params.id]);

  const handleNilaiChange = (siswaId, value) => {
    // Validasi angka 0-100
    if (value === "") {
      setNilaiState(prev => ({ ...prev, [siswaId]: "" }));
      return;
    }
    
    const num = parseInt(value);
    if (!isNaN(num)) {
       let val = num;
       if (val < 0) val = 0;
       if (val > 100) val = 100;
       setNilaiState(prev => ({ ...prev, [siswaId]: val.toString() }));
    }
  };

  const handleJawabanChange = (siswaId, value) => {
    setJawabanState(prev => ({ ...prev, [siswaId]: value }));
  };
  
  const handleCatatanChange = (siswaId, value) => {
    setCatatanState(prev => ({ ...prev, [siswaId]: value }));
  };

  const handleSaveBulk = async () => {
    if (!data || !data.tugas) return;
    
    setSaving(true);
    
    // Siapkan array data yang akan dikirim ke backend
    const dataToSend = data.siswaList.map(siswa => {
      const sId = siswa.id;
      return {
        siswa_id: sId,
        nilai: (nilaiState[sId] === undefined || nilaiState[sId] === "") ? null : parseInt(nilaiState[sId]),
        jawaban: jawabanState[sId] || "",
        catatan: catatanState[sId] || ""
      };
    });

    const res = await simpanNilaiMasal(data.tugas.id, dataToSend);
    
    setSaving(false);

    if (res.success) {
      Swal.fire({
        title: "Tersimpan!",
        text: "Semua nilai berhasil diperbarui.",
        icon: "success",
        timer: 2000,
        showConfirmButton: false
      });
      window.dispatchEvent(new Event('refreshNotifs'));
      fetchData(); // Refresh data untuk melihat status terbaru
    } else {
      Swal.fire("Gagal", res.message || "Terjadi kesalahan sistem.", "error");
    }
  };

  const handleToggleActive = async () => {
    if (!data?.rpp || !data?.tugas) return;
    if (data.rpp.is_active === false) {
      Swal.fire(
        "RPP Sedang Nonaktif",
        "Penilaian otomatis nonaktif karena RPP terkait berstatus Nonaktif. Aktifkan RPP terlebih dahulu di Daftar RPP.",
        "info"
      );
      return;
    }

    const res = await toggleActiveTugas(data.tugas.id, data.tugas.is_active !== false);
    if (res.success) {
      window.dispatchEvent(new Event('refreshNotifs'));
      fetchData();
    } else {
      Swal.fire("Gagal", res.message || "Gagal mengubah status penilaian.", "error");
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return "-";
    const date = new Date(dateString);
    return date.toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }) + ' WIB';
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-[60vh]">
        <div className="w-10 h-10 border-4 border-pink-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  // Handle Jika RPP tidak ditemukan atau gagal
  if (!data || !data.rpp) {
    return (
      <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6 flex flex-col items-center justify-center min-h-[60vh] text-center">
        <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center text-slate-400 mb-4 shadow-inner">
          <FileWarning size={40} />
        </div>
        <h1 className="text-2xl font-bold text-slate-800">RPP Tidak Ditemukan</h1>
        <p className="text-slate-500 max-w-md">Data KBM tidak valid atau telah dihapus.</p>
        <Link href="/beranda/rpp" className="px-6 py-2.5 bg-pink-600 hover:bg-pink-700 text-white rounded-xl font-bold transition-colors">
          Kembali ke Daftar RPP
        </Link>
      </div>
    );
  }

  // Handle Jika KBM/RPP tersebut tidak punya tugas
  if (!data.tugas) {
    return (
      <div className="p-6 md:p-8 max-w-7xl mx-auto animate-in fade-in duration-500">
        <button onClick={handleBack} className="flex items-center gap-2 text-slate-500 hover:text-pink-600 font-semibold mb-6 transition-colors">
          <ArrowLeft size={18} /> Kembali
        </button>
        <div className="bg-white border border-slate-200 rounded-2xl p-12 flex flex-col items-center justify-center text-center shadow-sm">
          <div className="w-20 h-20 bg-slate-50 text-slate-400 rounded-full flex items-center justify-center mb-4">
            <CheckSquare size={40} />
          </div>
          <h1 className="text-2xl font-bold text-slate-800 mb-2">Tidak Ada Tugas</h1>
          <p className="text-slate-500 max-w-md">Anda tidak membuat tugas atau evaluasi pada KBM (RPP) ini sehingga tidak ada yang perlu dinilai.</p>
        </div>
      </div>
    );
  }

  const { rpp, tugas, siswaList } = data;

  // Filter pencarian nama siswa
  const filteredSiswa = siswaList.filter(s => s.nama.toLowerCase().includes(search.toLowerCase()));

  // Menghitung status ringkasan
  const totalSiswa = siswaList.length;
  const totalMengerjakan = siswaList.filter(s => s.pengumpulanTugas && s.pengumpulanTugas.length > 0).length;
  const totalDinilai = siswaList.filter(s => s.pengumpulanTugas && s.pengumpulanTugas.length > 0 && s.pengumpulanTugas[0].nilai !== null).length;

  return (
    <div className="max-w-7xl mx-auto pb-16 animate-in fade-in zoom-in-95 duration-500">
      
      {/* Tombol Back */}
      <button onClick={handleBack} className="flex items-center gap-2 text-slate-500 hover:text-pink-600 font-semibold mb-6 transition-colors">
        <ArrowLeft size={18} /> Kembali
      </button>

      {/* Header Info KBM */}
      <div className="bg-white rounded-3xl p-8 border border-slate-200 shadow-sm mb-8 flex flex-col lg:flex-row gap-8 justify-between relative overflow-hidden">
        {/* Dekorasi BG */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-pink-50 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3 opacity-60"></div>
        
        <div className="flex-1 relative z-10">
          <div className="flex flex-wrap items-center gap-2 mb-3">
             <span className="px-3 py-1 bg-rose-50 text-rose-700 text-xs font-bold rounded-lg border border-rose-100">{rpp.mapel?.nama}</span>
             <span className="px-3 py-1 bg-pink-50 text-pink-700 text-xs font-bold rounded-lg border border-pink-100">{rpp.kelas?.nama}</span>
             {tugas.gunakan_code_editor && (
               <span className="px-3 py-1 bg-slate-900 text-emerald-400 text-xs font-bold rounded-lg border border-slate-700 inline-flex items-center gap-1.5">
                 <Code2 size={14} /> Tugas Code Editor
               </span>
             )}
             {rpp.is_active === false ? (
               <button
                 type="button"
                 onClick={handleToggleActive}
                 className="px-3 py-1 bg-red-50 text-red-600 hover:bg-red-100 text-xs font-bold rounded-lg border border-red-100 transition-colors"
               >
                 Nonaktif (RPP Nonaktif)
               </button>
             ) : tugas.is_active !== false ? (
               <button
                 type="button"
                 onClick={handleToggleActive}
                 className="px-3 py-1 bg-blue-50 text-blue-600 hover:bg-blue-100 text-xs font-bold rounded-lg border border-blue-100 transition-colors"
                 title="Klik untuk menonaktifkan penilaian & menyembunyikan tugas"
               >
                 Penilaian Aktif (Terlihat)
               </button>
             ) : (
               <button
                 type="button"
                 onClick={handleToggleActive}
                 className="px-3 py-1 bg-red-50 text-red-600 hover:bg-red-100 text-xs font-bold rounded-lg border border-red-100 transition-colors"
                 title="Klik untuk mengaktifkan kembali penilaian & tugas"
               >
                 Penilaian Nonaktif (Sembunyi)
               </button>
             )}
          </div>
          {(rpp.is_active === false || tugas.is_active === false) && (
            <div className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold flex items-center gap-2">
              <AlertCircle size={16} className="shrink-0 text-amber-600" />
              <span>
                {rpp.is_active === false
                  ? "RPP ini sedang Nonaktif, sehingga penilaian otomatis nonaktif, tugas disembunyikan dari siswa, dan nilai tidak dihitung di Leger."
                  : "Penilaian ini sedang dinonaktifkan: tugas tidak ditampilkan ke siswa dan tidak dihitung dalam Leger Nilai."}
              </span>
            </div>
          )}
          <h1 className="text-2xl md:text-3xl font-extrabold text-slate-800 tracking-tight mb-2">{tugas.judul}</h1>
          <p className="text-slate-600 font-medium mb-6 whitespace-pre-wrap">{tugas.deskripsi}</p>
          
          <div className="flex flex-wrap items-center gap-2 mt-4">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-500 bg-slate-50 w-fit px-4 py-2 rounded-xl border border-slate-100">
              <Clock size={16} className="text-rose-500" />
              Batas Pengumpulan: <span className="text-rose-600">{formatDate(tugas.deadline)}</span>
            </div>
            {tugas.deadline && <Countdown deadline={tugas.deadline} size="normal" />}
          </div>
        </div>

        {/* Ringkasan */}
        <div className="w-full lg:w-72 shrink-0 flex flex-col gap-3 relative z-10">
          <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
             <div className="flex justify-between items-center mb-1">
               <span className="text-xs font-bold text-slate-500 uppercase">Terkumpul</span>
               <span className="text-sm font-black text-slate-800">{totalMengerjakan} / {totalSiswa}</span>
             </div>
             <div className="w-full bg-slate-200 rounded-full h-2 mt-2">
               <div className="bg-emerald-500 h-2 rounded-full" style={{ width: `${totalSiswa === 0 ? 0 : (totalMengerjakan/totalSiswa)*100}%` }}></div>
             </div>
          </div>
          <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
             <div className="flex justify-between items-center mb-1">
               <span className="text-xs font-bold text-slate-500 uppercase">Dinilai</span>
               <span className="text-sm font-black text-slate-800">{totalDinilai} / {totalSiswa}</span>
             </div>
              <div className="w-full bg-slate-200 rounded-full h-2 mt-2">
               <div className={`${totalDinilai === 0 ? 'bg-rose-500' : (totalDinilai >= totalMengerjakan && totalMengerjakan > 0) ? 'bg-emerald-500' : 'bg-amber-500'} h-2 rounded-full`} style={{ width: `${totalSiswa === 0 ? 0 : (totalDinilai/totalSiswa)*100}%` }}></div>
             </div>
          </div>
        </div>
      </div>

      {/* Area Tabel */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
        
        {/* Toolbar Tabel */}
        <div className="p-6 border-b border-slate-100 flex flex-col sm:flex-row justify-between items-center gap-4 bg-slate-50/50">
           <div className="relative w-full sm:w-80">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
              <input 
                type="text"
                placeholder="Cari nama siswa..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-12 pr-10 py-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-pink-100 focus:border-pink-400 transition-all text-sm font-medium"
              />
              {search && (
                <button 
                  type="button"
                  onClick={() => setSearch("")}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors p-1"
                  title="Bersihkan pencarian"
                >
                  <X size={16} />
                </button>
              )}
           </div>
           
           <button 
             onClick={handleSaveBulk}
             disabled={saving}
             className="w-full sm:w-auto flex items-center justify-center gap-2 bg-pink-600 hover:bg-pink-700 disabled:opacity-50 disabled:cursor-not-allowed text-white px-6 py-2.5 rounded-xl font-bold shadow-md shadow-pink-200 transition-all"
           >
             <Save size={18} />
             {saving ? "Menyimpan..." : "Simpan Semua Penilaian"}
           </button>
        </div>

        {/* Tabel */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-500 text-[11px] uppercase tracking-wider font-bold">
                <th className="p-4 border-b border-slate-200 w-12 text-center">No</th>
                <th className="p-4 border-b border-slate-200 min-w-[200px]">Nama Siswa</th>
                <th className="p-4 border-b border-slate-200 w-32">Status</th>
                <th className="p-4 border-b border-slate-200 min-w-[300px]">Pekerjaan Siswa</th>
                <th className="p-4 border-b border-slate-200 w-32 text-center bg-pink-50/50">Nilai</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredSiswa.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-slate-400 font-medium">Siswa tidak ditemukan.</td>
                </tr>
              ) : filteredSiswa.map((siswa, index) => {
                const submission = siswa.pengumpulanTugas && siswa.pengumpulanTugas.length > 0 ? siswa.pengumpulanTugas[0] : null;
                const isSubmitted = !!submission;
                
                return (
                  <tr key={siswa.id} className="hover:bg-slate-50/50 transition-colors group">
                    <td className="p-4 text-center text-slate-400 font-semibold">{index + 1}</td>
                    
                    <td className="p-4 font-bold text-slate-700">
                      {siswa.nama}
                      <span className="block text-xs text-slate-400 font-normal mt-0.5">{siswa.nisn || "-"}</span>
                    </td>
                    
                    <td className="p-4">
                      {isSubmitted ? (
                        <div className="flex flex-col gap-1.5">
                          {submission.nilai !== null ? (
                            <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-1 rounded-lg w-fit border border-emerald-100">
                              <CheckCircle2 size={14} /> Dinilai
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-600 bg-amber-50 px-2 py-1 rounded-lg w-fit border border-amber-100">
                              <Clock size={14} /> Mengerjakan
                            </div>
                          )}
                          {(() => {
                            const displayDate = submission.updated_at || submission.created_at;
                            if (!displayDate) return null;
                            const isEdited = Boolean(
                              submission.updated_at &&
                              submission.created_at &&
                              new Date(submission.updated_at).getTime() - new Date(submission.created_at).getTime() > 1000
                            );
                            return (
                              <div 
                                className="text-[9px] font-bold text-slate-400 flex items-center gap-1 flex-wrap"
                                title={isEdited ? `Pertama dikirim: ${new Date(submission.created_at).toLocaleString('id-ID', {day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'})}` : undefined}
                              >
                                <Clock size={10} className="shrink-0" />
                                <span>
                                  {new Date(displayDate).toLocaleString('id-ID', {day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'})}
                                </span>
                                {isEdited && (
                                  <span className="text-amber-500 font-semibold">(edited)</span>
                                )}
                              </div>
                            );
                          })()}
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-400 bg-slate-100 px-2 py-1 rounded-lg w-fit">
                          <Clock size={14} /> Belum
                        </div>
                      )}
                    </td>
                    
                    <td className="p-4">
                      <div className="space-y-3">
                        {/* Jawaban Code Editor (tampil jika tugas mengaktifkan code editor atau siswa mengirim kode) */}
                        {(tugas.gunakan_code_editor || submission?.kode_jawaban) && (
                          <div className="rounded-xl overflow-hidden border border-slate-700 bg-slate-900 shadow-sm">
                            <div className="px-3 py-1.5 bg-slate-800 border-b border-slate-700 flex items-center justify-between gap-2">
                              <span className="text-[11px] font-bold text-emerald-400 inline-flex items-center gap-1.5">
                                <Code2 size={13} /> Jawaban Code Editor
                              </span>
                              {submission?.kode_jawaban && (
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleCopyCode(siswa.id, submission.kode_jawaban)}
                                    className="px-2 py-0.5 rounded bg-slate-700 hover:bg-slate-600 text-slate-200 text-[10px] font-bold inline-flex items-center gap-1 transition-colors"
                                    title="Salin kode siswa"
                                  >
                                    {copiedId === siswa.id ? <Check size={11} className="text-emerald-400" /> : <Copy size={11} />}
                                    {copiedId === siswa.id ? "Tersalin" : "Salin"}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setCodeModalData({ nama: siswa.nama, nisn: siswa.nisn, kode: submission.kode_jawaban })}
                                    className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold inline-flex items-center gap-1 transition-colors"
                                    title="Perbesar & jalankan di DartPad"
                                  >
                                    <Play size={11} /> Jalankan / Perbesar
                                  </button>
                                </div>
                              )}
                            </div>
                            {submission?.kode_jawaban ? (
                              <pre className="p-3 text-[11px] font-mono text-emerald-300 leading-relaxed max-h-48 overflow-auto whitespace-pre">
                                {submission.kode_jawaban}
                              </pre>
                            ) : (
                              <div className="p-3 text-xs italic text-slate-400">
                                Tidak ada jawaban kode.
                              </div>
                            )}
                          </div>
                        )}

                        {/* Teks Jawaban Siswa (Read-only) */}
                        <div className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-200 min-h-[40px] max-h-32 overflow-y-auto whitespace-pre-wrap">
                           {jawabanState[siswa.id] ? jawabanState[siswa.id] : <span className="italic text-slate-400">Tidak ada teks jawaban.</span>}
                        </div>
                        
                        {/* Input Tanggapan Guru */}
                        <textarea
                          value={catatanState[siswa.id] ?? ""}
                          onChange={(e) => handleCatatanChange(siswa.id, e.target.value)}
                          placeholder="Beri tanggapan/catatan untuk siswa..."
                          className="w-full text-xs text-slate-700 bg-white p-2.5 rounded-lg border border-emerald-200 min-h-[60px] focus:outline-none focus:ring-2 focus:ring-emerald-200 focus:border-emerald-500 transition-all shadow-inner placeholder:text-slate-400"
                        />
                        {/* Tampilkan link yang bisa diklik dari jawaban */}
                        {jawabanState[siswa.id] && jawabanState[siswa.id].match(/(https?:\/\/[^\s]+)/g) && (
                          <div className="flex flex-wrap gap-2 mt-1">
                            {jawabanState[siswa.id].match(/(https?:\/\/[^\s]+)/g).map((url, idx) => (
                              <a 
                                key={idx} 
                                href={url} 
                                target="_blank" 
                                rel="noopener noreferrer" 
                                className="inline-flex items-center gap-1.5 text-[11px] font-bold text-blue-600 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 rounded-md transition-colors border border-blue-100"
                              >
                                <ExternalLink size={12} /> Buka Link
                              </a>
                            ))}
                          </div>
                        )}
                        
                        {isSubmitted && submission.upload_file && (
                          <button onClick={() => setFileToView(submission.upload_file)} className="inline-flex items-center gap-2 text-xs font-bold text-pink-600 bg-pink-50 hover:bg-pink-100 px-3 py-1.5 rounded-lg transition-colors border border-pink-100">
                            <FileText size={14} /> Buka Lampiran Jawaban
                          </button>
                        )}
                        {!isSubmitted && (
                          <div className="text-[10px] text-slate-400 italic flex items-center gap-1">
                            <AlertCircle size={12} /> Siswa belum mengumpulkan secara mandiri.
                          </div>
                        )}
                      </div>
                    </td>
                    
                    <td className="p-4 bg-pink-50/20 group-hover:bg-pink-50/50 transition-colors">
                      <div className="flex items-center gap-2 justify-center">
                        <div className="relative w-20">
                          <input 
                            type="number"
                            min="0"
                            max="100"
                            value={nilaiState[siswa.id] ?? ""}
                            onChange={(e) => handleNilaiChange(siswa.id, e.target.value)}
                            onWheel={(e) => e.target.blur()}
                            placeholder="-"
                            className={`w-full text-center px-2 py-2 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-pink-200 focus:border-pink-500 font-bold transition-all ${nilaiState[siswa.id] === "0" || nilaiState[siswa.id] === 0 ? "text-red-600" : "text-slate-800"}`}
                          />
                        </div>
                        {nilaiState[siswa.id] !== "" && (
                          <button 
                            onClick={() => handleNilaiChange(siswa.id, "")}
                            className="text-slate-400 hover:text-rose-500 p-1 bg-white border border-slate-200 rounded hover:bg-rose-50 hover:border-rose-200 transition-colors"
                            title="Hapus Nilai"
                          >
                            <X size={14} strokeWidth={3} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      
      {/* Modal File Viewer */}
      <FileViewerModal url={fileToView} onClose={() => setFileToView(null)} />

      {/* Modal Preview & Jalankan Code Editor */}
      {codeModalData && <CodePreviewModal data={codeModalData} onClose={() => setCodeModalData(null)} />}
    </div>
  );
}
