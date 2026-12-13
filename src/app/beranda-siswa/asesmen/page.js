"use client";

import { useState, useEffect } from "react";
import { getStudentAkpdList, submitStudentAkpd } from "@/actions/akpd";
import { AKPD_BIDANG_LIST } from "@/utils/akpd-template";
import {
  FileSpreadsheet,
  CheckCircle2,
  Clock,
  Send,
  ChevronRight,
  ArrowLeft,
} from "lucide-react";
import Swal from "sweetalert2";

const BIDANG_STYLE = {
  Pribadi: "border-l-teal-500 bg-teal-50/40 text-teal-800",
  Sosial: "border-l-indigo-500 bg-indigo-50/40 text-indigo-800",
  Belajar: "border-l-amber-500 bg-amber-50/40 text-amber-800",
  Karier: "border-l-pink-500 bg-pink-50/40 text-pink-800",
};

export default function AsesmenSiswaPage() {
  const [loading, setLoading] = useState(true);
  const [siswa, setSiswa] = useState(null);
  const [angkets, setAngkets] = useState([]);
  const [activeAngket, setActiveAngket] = useState(null);
  const [jawabanMap, setJawabanMap] = useState({});
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    const res = await getStudentAkpdList();
    if (res.success) {
      setSiswa(res.data.siswa);
      setAngkets(res.data.angkets || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    getStudentAkpdList().then((res) => {
      if (!active) return;
      if (res.success) {
        setSiswa(res.data.siswa);
        setAngkets(res.data.angkets || []);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleOpenAngket = (angket) => {
    const initialMap = {};
    if (angket.myRespon?.jawaban) {
      for (const j of angket.myRespon.jawaban) {
        initialMap[j.butir_id] = j.ya ? "YA" : "TIDAK";
      }
    }
    setJawabanMap(initialMap);
    setActiveAngket(angket);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSelectAnswer = (butirId, val) => {
    setJawabanMap((prev) => ({ ...prev, [butirId]: val }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!activeAngket) return;

    const totalButir = activeAngket.butirs?.length || 0;
    const answeredCount = activeAngket.butirs.filter((b) => jawabanMap[b.id] === "YA" || jawabanMap[b.id] === "TIDAK").length;

    if (answeredCount < totalButir) {
      Swal.fire(
        "Belum Lengkap",
        `Masih ada ${totalButir - answeredCount} pernyataan yang belum dijawab. Silakan pilih Ya atau Tidak untuk seluruh pernyataan.`,
        "warning"
      );
      return;
    }

    const booleanPayload = {};
    for (const b of activeAngket.butirs) {
      booleanPayload[b.id] = jawabanMap[b.id] === "YA";
    }

    setSaving(true);
    const res = await submitStudentAkpd(activeAngket.id, booleanPayload);
    setSaving(false);

    if (res.success) {
      Swal.fire({
        title: "Berhasil Dikirim!",
        text: res.message,
        icon: "success",
        confirmButtonColor: "#10b981",
      });
      setActiveAngket(null);
      await loadData();
    } else {
      Swal.fire("Gagal", res.message, "error");
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-[60vh]">
        <div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (activeAngket) {
    const totalButir = activeAngket.butirs?.length || 0;
    const answeredCount = activeAngket.butirs.filter((b) => jawabanMap[b.id] === "YA" || jawabanMap[b.id] === "TIDAK").length;
    const progressPct = totalButir > 0 ? Math.round((answeredCount / totalButir) * 100) : 0;

    return (
      <div className="max-w-4xl mx-auto pb-20 space-y-6 animate-in fade-in duration-300">
        <button
          onClick={() => setActiveAngket(null)}
          className="inline-flex items-center gap-2 text-sm font-bold text-slate-600 hover:text-emerald-700"
        >
          <ArrowLeft size={16} /> Kembali ke Daftar Asesmen
        </button>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h1 className="text-xl md:text-2xl font-black text-slate-800">{activeAngket.judul}</h1>
          {activeAngket.deskripsi && <p className="text-sm text-slate-600 mt-1">{activeAngket.deskripsi}</p>}
          <div className="mt-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-100 text-xs text-emerald-900 font-medium leading-relaxed">
            Pilih <b>&ldquo;Ya&rdquo;</b> jika pernyataan sesuai dengan kondisi/kebutuhan kamu saat ini, atau pilih <b>&ldquo;Tidak&rdquo;</b> jika tidak sesuai. Jawabanmu bersifat rahasia dan digunakan Guru BK untuk membantumu lebih baik.
          </div>

          <div className="mt-4">
            <div className="flex items-center justify-between text-xs font-bold text-slate-600 mb-1.5">
              <span>Progres Pengisian</span>
              <span>
                {answeredCount} / {totalButir} ({progressPct}%)
              </span>
            </div>
            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {AKPD_BIDANG_LIST.map((bidang) => {
            const items = (activeAngket.butirs || []).filter((b) => b.bidang === bidang);
            if (items.length === 0) return null;

            return (
              <div key={bidang} className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className={`px-5 py-3.5 border-b border-slate-100 border-l-4 font-bold text-sm ${BIDANG_STYLE[bidang] || ""}`}>
                  Bidang {bidang} ({items.length} Pernyataan)
                </div>

                <div className="divide-y divide-slate-100">
                  {items.map((b, idx) => {
                    const ans = jawabanMap[b.id];
                    return (
                      <div key={b.id} className="p-4 md:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-start gap-3">
                          <span className="w-7 h-7 rounded-lg bg-slate-100 text-slate-600 text-xs font-bold flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <p className="text-sm font-medium text-slate-800 leading-relaxed">{b.pernyataan}</p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                          <button
                            type="button"
                            onClick={() => handleSelectAnswer(b.id, "YA")}
                            className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all ${
                              ans === "YA"
                                ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                                : "bg-white text-slate-600 border-slate-200 hover:bg-emerald-50"
                            }`}
                          >
                            Ya
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSelectAnswer(b.id, "TIDAK")}
                            className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all ${
                              ans === "TIDAK"
                                ? "bg-slate-700 text-white border-slate-700 shadow-sm"
                                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
                            }`}
                          >
                            Tidak
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}

          <div className="sticky bottom-20 md:bottom-4 bg-white/95 backdrop-blur-md p-4 rounded-2xl border border-slate-200 shadow-lg flex items-center justify-between gap-3">
            <div className="text-xs font-bold text-slate-600">
              Terjawab: <span className="text-emerald-600">{answeredCount}</span> / {totalButir}
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold rounded-xl shadow-sm disabled:opacity-50"
            >
              <Send size={16} /> {saving ? "Mengirim..." : activeAngket.myRespon ? "Perbarui Jawaban" : "Kirim Jawaban AKPD"}
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto pb-20 space-y-6 animate-in fade-in duration-300">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex items-start gap-4">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-md shrink-0">
          <FileSpreadsheet size={24} />
        </div>
        <div>
          <h1 className="text-2xl font-black text-slate-800">Asesmen BK (AKPD)</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Angket Kebutuhan Peserta Didik {siswa?.kelas?.nama ? `• Kelas ${siswa.kelas.nama}` : ""}
          </p>
        </div>
      </div>

      {angkets.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-sm">
          <FileSpreadsheet size={40} className="mx-auto text-slate-300 mb-3" />
          <h3 className="text-base font-bold text-slate-700">Belum Ada Angket Asesmen Aktif</h3>
          <p className="text-sm text-slate-500 mt-1">
            Saat ini belum ada angket AKPD dari Guru BK untuk kelasmu.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {angkets.map((a) => {
            const isDone = Boolean(a.myRespon);
            return (
              <div
                key={a.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    {isDone ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold">
                        <CheckCircle2 size={12} /> Sudah Diisi
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-xs font-bold">
                        <Clock size={12} /> Belum Diisi
                      </span>
                    )}
                    {a.tahun_ajaran && (
                      <span className="text-xs font-bold text-slate-400">TA {a.tahun_ajaran}</span>
                    )}
                  </div>
                  <h3 className="text-lg font-bold text-slate-800">{a.judul}</h3>
                  {a.deskripsi && <p className="text-xs text-slate-500 mt-1">{a.deskripsi}</p>}
                  <p className="text-xs text-slate-400 mt-2">
                    {a.butirs?.length || 0} butir pernyataan • Guru BK: {a.guru?.nama || "-"}
                  </p>
                </div>

                <button
                  onClick={() => handleOpenAngket(a)}
                  className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold shrink-0 transition-colors ${
                    isDone
                      ? "bg-slate-100 hover:bg-slate-200 text-slate-700"
                      : "bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
                  }`}
                >
                  {isDone ? "Lihat / Ubah Jawaban" : "Isi Angket"} <ChevronRight size={16} />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
