"use client";

import { useState, useEffect } from "react";
import { getLegerOptions, getLegerData } from "@/actions/leger";
import { ClipboardList, Printer } from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export default function LegerGuruPage() {
  const [mapels, setMapels] = useState([]);
  const [kelasList, setKelasList] = useState([]);
  const [selectedMapel, setSelectedMapel] = useState("");
  const [selectedKelas, setSelectedKelas] = useState("");
  
  const [tugasList, setTugasList] = useState([]);
  const [siswaList, setSiswaList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingData, setLoadingData] = useState(false);
  const [isSortedByRank, setIsSortedByRank] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  useEffect(() => {
    const savedMapel = sessionStorage.getItem('leger_mapel');
    const savedKelas = sessionStorage.getItem('leger_kelas');
    if (savedMapel) setSelectedMapel(savedMapel);
    if (savedKelas) setSelectedKelas(savedKelas);
    fetchOptions();
  }, []);

  const fetchOptions = async () => {
    setLoading(true);
    const res = await getLegerOptions();
    if (res.success) {
      setMapels(res.mapels);
      setKelasList(res.kelasList);
    }
    setLoading(false);
  };

  const handleTampilkan = async () => {
    if (!selectedMapel || !selectedKelas) return;
    setLoadingData(true);
    const res = await getLegerData(selectedMapel, selectedKelas);
    if (res.success) {
      setTugasList(res.data.tugasList);
      setSiswaList(res.data.siswaList);
      setHasSearched(true);
    }
    setLoadingData(false);
  };

  const handleFilterChange = (setter, value) => {
    setter(value);
    setHasSearched(false);
  };

  const displayedSiswa = isSortedByRank 
    ? [...siswaList].sort((a, b) => {
        if (a.peringkatKelas === "-") return 1;
        if (b.peringkatKelas === "-") return -1;
        return a.peringkatKelas - b.peringkatKelas;
      })
    : siswaList;

  const handlePrintPDF = () => {
    if (!hasSearched || displayedSiswa.length === 0) return;

    const mapelObj = mapels.find((m) => String(m.id) === String(selectedMapel));
    const kelasObj = kelasList.find((k) => String(k.id) === String(selectedKelas));
    const mapelNama = mapelObj?.nama || "Mapel";
    const kelasNama = kelasObj?.nama || "Kelas";

    const doc = new jsPDF({
      orientation: "landscape",
      unit: "mm",
      format: "a4",
    });

    // Header Dokumen
    doc.setFontSize(15);
    doc.setFont("helvetica", "bold");
    doc.text("LEGER NILAI SISWA", 14, 16);

    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(`Mata Pelajaran : ${mapelNama}`, 14, 23);
    doc.text(`Kelas : ${kelasNama}`, 14, 28);

    const tanggalCetak = new Date().toLocaleDateString("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
    doc.text(`Urutan : ${isSortedByRank ? "Berdasarkan Peringkat" : "Berdasarkan Abjad"}`, 283, 23, { align: "right" });
    doc.text(`Tanggal Cetak : ${tanggalCetak}`, 283, 28, { align: "right" });

    // Susun Kolom & Baris Tabel
    const headCols = [
      "No",
      "Nama Siswa",
      ...tugasList.map((_, idx) => `T${idx + 1}`),
      "Jumlah",
      "Rata-rata",
      "Profil",
      "Peringkat",
    ];

    const bodyRows = displayedSiswa.map((siswa, idx) => [
      idx + 1,
      siswa.nama,
      ...tugasList.map((tugas) => siswa.nilaiTugas[tugas.id] ?? 0),
      siswa.jumlah,
      siswa.rataRata,
      `${Math.round(siswa.profile_completeness || 0)}%`,
      siswa.peringkatKelas,
    ]);

    const tugasCount = tugasList.length;
    const columnStyles = {
      0: { halign: "center", cellWidth: 10 },
      1: { halign: "left", cellWidth: "auto" },
    };
    for (let i = 0; i < tugasCount; i++) {
      columnStyles[2 + i] = { halign: "center" };
    }
    columnStyles[2 + tugasCount] = { halign: "center", fontStyle: "bold" };
    columnStyles[3 + tugasCount] = { halign: "center", fontStyle: "bold" };
    columnStyles[4 + tugasCount] = { halign: "center" };
    columnStyles[5 + tugasCount] = { halign: "center", fontStyle: "bold", textColor: [190, 18, 60] };

    autoTable(doc, {
      head: [headCols],
      body: bodyRows,
      startY: 33,
      theme: "grid",
      styles: {
        fontSize: tugasCount > 10 ? 7.5 : 8.5,
        cellPadding: 2,
        valign: "middle",
      },
      headStyles: {
        fillColor: [225, 29, 72],
        textColor: [255, 255, 255],
        fontStyle: "bold",
        halign: "center",
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      columnStyles,
      didParseCell: (data) => {
        if (data.section === "body") {
          const colIdx = data.column.index;
          // Warnai merah angka 0 pada kolom tugas, jumlah, dan rata-rata
          if (colIdx >= 2 && colIdx <= 3 + tugasCount) {
            if (Number(data.cell.raw) === 0) {
              data.cell.styles.textColor = [220, 38, 38];
              data.cell.styles.fontStyle = "bold";
            }
          }
        }
      },
    });

    // Keterangan Kode Tugas di bagian bawah tabel
    if (tugasList.length > 0) {
      let finalY = (doc.lastAutoTable?.finalY || 33) + 7;
      const pageHeight = doc.internal.pageSize.getHeight();
      if (finalY > pageHeight - 20) {
        doc.addPage();
        finalY = 16;
      }

      doc.setFontSize(8.5);
      doc.setFont("helvetica", "bold");
      doc.text("Keterangan Tugas:", 14, finalY);
      doc.setFont("helvetica", "normal");

      let curY = finalY + 4.5;
      tugasList.forEach((tugas, idx) => {
        if (curY > pageHeight - 10) {
          doc.addPage();
          curY = 16;
        }
        const pertLabel = tugas.rpp?.pertemuan_ke ? ` (Pert. ${tugas.rpp.pertemuan_ke})` : "";
        doc.text(`T${idx + 1}: ${tugas.judul || "-"}${pertLabel}`, 14, curY);
        curY += 4;
      });
    }

    const safeMapel = mapelNama.replace(/[^a-zA-Z0-9]+/g, "_");
    const safeKelas = kelasNama.replace(/[^a-zA-Z0-9]+/g, "_");
    doc.save(`Leger_Nilai_${safeMapel}_${safeKelas}.pdf`);
  };

  return (
    <div className="max-w-7xl mx-auto pb-16 animate-in fade-in zoom-in-95 duration-500">
      
      <header className="mb-8">
        <h2 className="text-2xl font-bold text-slate-800">Leger Nilai Siswa</h2>
        <p className="text-slate-500 mt-1">Rekapitulasi nilai dan peringkat berdasarkan kelas.</p>
      </header>

      {/* Filter Section */}
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 mb-8 flex flex-col md:flex-row gap-4 items-end">
        <div className="flex-1 w-full">
          <label className="block text-sm font-semibold text-slate-700 mb-2">Mata Pelajaran</label>
          <select 
            value={selectedMapel}
            onChange={(e) => handleFilterChange(setSelectedMapel, e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 text-slate-700 px-4 py-2.5 rounded-xl focus:ring-2 focus:ring-rose-200 focus:outline-none"
          >
            <option value="">-- Pilih Mapel --</option>
            {mapels.map(m => <option key={m.id} value={m.id}>{m.nama}</option>)}
          </select>
        </div>
        
        <div className="flex-1 w-full">
          <label className="block text-sm font-semibold text-slate-700 mb-2">Kelas</label>
          <select 
            value={selectedKelas}
            onChange={(e) => handleFilterChange(setSelectedKelas, e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 text-slate-700 px-4 py-2.5 rounded-xl focus:ring-2 focus:ring-rose-200 focus:outline-none"
          >
            <option value="">-- Pilih Kelas --</option>
            {kelasList.map(k => <option key={k.id} value={k.id}>{k.nama}</option>)}
          </select>
        </div>

        <button 
          onClick={handleTampilkan}
          disabled={!selectedMapel || !selectedKelas || loadingData}
          className="w-full md:w-auto px-6 py-2.5 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-bold rounded-xl shadow-md transition-all"
        >
          {loadingData ? "Memuat..." : "Tampilkan Leger"}
        </button>
      </div>

      {loadingData ? (
        <div className="flex justify-center items-center py-20">
          <div className="w-10 h-10 border-4 border-rose-500 border-t-transparent rounded-full animate-spin"></div>
        </div>
      ) : hasSearched && siswaList.length > 0 ? (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap justify-between items-center gap-3 px-2">
            <h3 className="font-bold text-slate-700">Data Leger Nilai</h3>
            <div className="flex flex-wrap items-center gap-2">
              <button 
                onClick={() => setIsSortedByRank(!isSortedByRank)}
                className={`px-4 py-2 rounded-xl text-xs md:text-sm font-bold transition-colors ${isSortedByRank ? 'bg-rose-100 text-rose-700 border border-rose-200' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'}`}
              >
                {isSortedByRank ? 'Kembalikan Urutan Abjad' : 'Urutkan Berdasar Peringkat'}
              </button>
              <button
                type="button"
                onClick={handlePrintPDF}
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs md:text-sm font-bold bg-slate-800 hover:bg-slate-900 text-white shadow-sm transition-colors"
              >
                <Printer size={16} />
                Cetak PDF
              </button>
            </div>
          </div>
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-bold whitespace-nowrap">No</th>
                  <th className="px-4 py-3 font-bold whitespace-nowrap min-w-[200px]">Nama Siswa</th>
                  {tugasList.map((tugas, idx) => (
                    <th key={tugas.id} className="px-4 py-3 font-bold text-center whitespace-nowrap">
                      T{idx + 1}
                    </th>
                  ))}
                  <th className="px-4 py-3 font-bold text-center whitespace-nowrap">Jumlah</th>
                  <th className="px-4 py-3 font-bold text-center whitespace-nowrap">Rata-rata</th>
                  <th className="px-4 py-3 font-bold text-center whitespace-nowrap">Profil</th>
                  <th className="px-4 py-3 font-bold text-center whitespace-nowrap text-rose-600">Peringkat<br/>Kelas</th>
                </tr>
              </thead>
              <tbody>
                {displayedSiswa.map((siswa, idx) => (
                  <tr key={siswa.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-3 text-slate-500">{idx + 1}</td>
                    <td className="px-4 py-3 font-semibold text-slate-700">{siswa.nama}</td>
                    {tugasList.map(tugas => (
                      <td key={tugas.id} className={`px-4 py-3 text-center ${siswa.nilaiTugas[tugas.id] === 0 || siswa.nilaiTugas[tugas.id] === "0" ? "text-red-600 font-bold" : ""}`}>
                        {siswa.nilaiTugas[tugas.id]}
                      </td>
                    ))}
                    <td className={`px-4 py-3 text-center font-bold ${siswa.jumlah === 0 || siswa.jumlah === "0" ? "text-red-600" : "text-slate-700"}`}>{siswa.jumlah}</td>
                    <td className={`px-4 py-3 text-center font-bold ${siswa.rataRata === 0 || siswa.rataRata === "0" ? "text-red-600" : "text-slate-700"}`}>{siswa.rataRata}</td>
                    <td className="px-4 py-3 text-center text-slate-500 font-medium">
                      {Math.round(siswa.profile_completeness || 0)}%
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-rose-100 text-rose-700 font-black">
                        {siswa.peringkatKelas}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        !loading && hasSearched && siswaList.length === 0 && (
          <div className="bg-white border border-slate-200 border-dashed rounded-3xl p-16 flex flex-col items-center justify-center text-center">
            <ClipboardList size={40} className="text-slate-300 mb-4" />
            <h1 className="text-xl font-bold text-slate-700 mb-2">Tidak Ada Data</h1>
            <p className="text-slate-500">Siswa di kelas ini belum memiliki nilai untuk mapel yang dipilih.</p>
          </div>
        )
      )}
    </div>
  );
}
