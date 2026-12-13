"use client";

import { useState, useEffect } from "react";
import { getStudentAkpdList, submitStudentAkpd } from "@/actions/akpd";
import { getStudentBakatMinatList, submitStudentBakatMinat } from "@/actions/bakat-minat";
import { AKPD_BIDANG_LIST } from "@/utils/akpd-template";
import { LIKERT_BAKAT_MINAT, RIASEC_META } from "@/utils/bakat-minat-template";
import {
  FileSpreadsheet,
  Compass,
  CheckCircle2,
  Clock,
  Send,
  ChevronRight,
  ArrowLeft,
  GraduationCap,
  Briefcase,
  Award,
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
  const [activeTab, setActiveTab] = useState("akpd"); // akpd | bakat

  // AKPD state
  const [angkets, setAngkets] = useState([]);
  const [activeAngket, setActiveAngket] = useState(null);
  const [jawabanMap, setJawabanMap] = useState({});

  // Tes Bakat Minat state
  const [tesList, setTesList] = useState([]);
  const [activeTes, setActiveTes] = useState(null);
  const [bakatMode, setBakatMode] = useState("form"); // form | result
  const [bakatJawabanMap, setBakatJawabanMap] = useState({});

  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    const [resAkpd, resBakat] = await Promise.all([
      getStudentAkpdList(),
      getStudentBakatMinatList(),
    ]);
    if (resAkpd.success) {
      setSiswa(resAkpd.data.siswa);
      setAngkets(resAkpd.data.angkets || []);
    }
    if (resBakat.success) {
      if (!resAkpd.success) setSiswa(resBakat.data.siswa);
      setTesList(resBakat.data.tesList || []);
    }
    setLoading(false);
    return {
      angkets: resAkpd.data?.angkets || [],
      tesList: resBakat.data?.tesList || [],
    };
  };

  useEffect(() => {
    let active = true;
    Promise.all([getStudentAkpdList(), getStudentBakatMinatList()]).then(([resAkpd, resBakat]) => {
      if (!active) return;
      if (resAkpd.success) {
        setSiswa(resAkpd.data.siswa);
        setAngkets(resAkpd.data.angkets || []);
      }
      if (resBakat.success) {
        if (!resAkpd.success) setSiswa(resBakat.data.siswa);
        setTesList(resBakat.data.tesList || []);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  // === AKPD HANDLERS ===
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

  const handleSubmitAkpd = async (e) => {
    e.preventDefault();
    if (!activeAngket) return;

    const totalButir = activeAngket.butirs?.length || 0;
    const answeredCount = activeAngket.butirs.filter(
      (b) => jawabanMap[b.id] === "YA" || jawabanMap[b.id] === "TIDAK"
    ).length;

    if (answeredCount < totalButir) {
      Swal.fire(
        "Belum Lengkap",
        `Masih ada ${totalButir - answeredCount} pernyataan yang belum dijawab.`,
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

  // === TES BAKAT MINAT HANDLERS ===
  const handleOpenBakatTes = (tes, mode = "form") => {
    const initialMap = {};
    if (tes.myRespon?.jawaban) {
      for (const j of tes.myRespon.jawaban) {
        initialMap[j.butir_id] = j.skor;
      }
    }
    setBakatJawabanMap(initialMap);
    setBakatMode(mode);
    setActiveTes(tes);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmitBakat = async (e) => {
    e.preventDefault();
    if (!activeTes) return;

    const totalButir = activeTes.butirs?.length || 0;
    const answeredCount = activeTes.butirs.filter((b) => typeof bakatJawabanMap[b.id] === "number").length;

    if (answeredCount < totalButir) {
      Swal.fire(
        "Belum Lengkap",
        `Masih ada ${totalButir - answeredCount} pernyataan yang belum dipilih skalanya.`,
        "warning"
      );
      return;
    }

    setSaving(true);
    const res = await submitStudentBakatMinat(activeTes.id, bakatJawabanMap);
    setSaving(false);

    if (res.success) {
      const refreshed = await loadData();
      const updatedTes = refreshed.tesList.find((t) => t.id === activeTes.id);
      if (updatedTes) {
        setActiveTes(updatedTes);
        setBakatMode("result");
      } else {
        setActiveTes(null);
      }
      Swal.fire({
        title: "Tes Selesai!",
        text: "Ini hasil pemetaan bakat & minat (RIASEC) kamu!",
        icon: "success",
        confirmButtonColor: "#4f46e5",
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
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

  // VIEW: FILL AKPD FORM
  if (activeAngket) {
    const totalButir = activeAngket.butirs?.length || 0;
    const answeredCount = activeAngket.butirs.filter(
      (b) => jawabanMap[b.id] === "YA" || jawabanMap[b.id] === "TIDAK"
    ).length;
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
            Pilih <b>&ldquo;Ya&rdquo;</b> jika pernyataan sesuai dengan kondisi/kebutuhan kamu saat ini, atau pilih <b>&ldquo;Tidak&rdquo;</b> jika tidak sesuai. Jawabanmu bersifat rahasia dan digunakan Guru BK untuk membantumu.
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

        <form onSubmit={handleSubmitAkpd} className="space-y-6">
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
                            onClick={() => setJawabanMap((prev) => ({ ...prev, [b.id]: "YA" }))}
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
                            onClick={() => setJawabanMap((prev) => ({ ...prev, [b.id]: "TIDAK" }))}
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

  // VIEW: TES BAKAT MINAT (RESULT OR FORM)
  if (activeTes) {
    if (bakatMode === "result" && activeTes.resultProfile) {
      const profile = activeTes.resultProfile;
      const domMeta = profile.dominantMeta;
      return (
        <div className="max-w-4xl mx-auto pb-20 space-y-6 animate-in fade-in duration-300">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              onClick={() => setActiveTes(null)}
              className="inline-flex items-center gap-2 text-sm font-bold text-slate-600 hover:text-indigo-700"
            >
              <ArrowLeft size={16} /> Kembali ke Daftar Asesmen
            </button>
            <button
              onClick={() => handleOpenBakatTes(activeTes, "form")}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
            >
              Ubah / Isi Ulang Tes
            </button>
          </div>

          <div className="bg-gradient-to-br from-indigo-600 via-purple-600 to-indigo-800 rounded-2xl p-6 md:p-8 text-white shadow-xl">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/20 rounded-full text-xs font-bold mb-3">
              <Award size={14} /> Hasil Pemetaan Bakat & Minat Kamu
            </div>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl md:text-3xl font-black">{domMeta.nama}</h1>
                <p className="text-indigo-100 text-sm mt-1.5 max-w-xl leading-relaxed">{domMeta.deskripsi}</p>
              </div>
              <div className="bg-white/15 backdrop-blur-md px-5 py-4 rounded-2xl border border-white/20 text-center shrink-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-100">Kode Holland Kamu</div>
                <div className="text-3xl font-black tracking-widest mt-1">{profile.hollandCode}</div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="font-bold text-indigo-700 text-sm flex items-center gap-2 mb-2">
                <GraduationCap size={18} /> Rekomendasi Jurusan / Studi Lanjut
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">{domMeta.jurusan}</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="font-bold text-teal-700 text-sm flex items-center gap-2 mb-2">
                <Briefcase size={18} /> Contoh Profesi & Bidang Karier
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">{domMeta.profesi}</p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <h3 className="font-bold text-slate-800 text-base">Profil Lengkap 6 Dimensi Bakat & Minat</h3>
            <div className="space-y-3">
              {profile.sorted.map((d) => {
                const meta = RIASEC_META[d.code];
                return (
                  <div key={d.code} className="space-y-1.5">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-slate-700">
                        {d.code} — {meta?.nama}
                      </span>
                      <span className="text-slate-900 font-black">{d.persen}%</span>
                    </div>
                    <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${d.persen}%`, backgroundColor: meta?.color || "#4f46e5" }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      );
    }

    // FORM TES BAKAT MINAT
    const totalButir = activeTes.butirs?.length || 0;
    const answeredCount = activeTes.butirs.filter((b) => typeof bakatJawabanMap[b.id] === "number").length;
    const progressPct = totalButir > 0 ? Math.round((answeredCount / totalButir) * 100) : 0;

    return (
      <div className="max-w-4xl mx-auto pb-20 space-y-6 animate-in fade-in duration-300">
        <button
          onClick={() => setActiveTes(null)}
          className="inline-flex items-center gap-2 text-sm font-bold text-slate-600 hover:text-indigo-700"
        >
          <ArrowLeft size={16} /> Kembali ke Daftar Asesmen
        </button>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h1 className="text-xl md:text-2xl font-black text-slate-800">{activeTes.judul}</h1>
          {activeTes.deskripsi && <p className="text-sm text-slate-600 mt-1">{activeTes.deskripsi}</p>}
          <div className="mt-4 p-3.5 rounded-xl bg-indigo-50 border border-indigo-100 text-xs text-indigo-900 font-medium leading-relaxed">
            Pilih skala <b>1 (Sangat Tidak Sesuai)</b> sampai <b>5 (Sangat Sesuai)</b> sesuai minat, kesukaan, dan kemampuan dirimu. Tidak ada jawaban benar atau salah!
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
                className="h-full bg-indigo-600 rounded-full transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmitBakat} className="space-y-3">
          {(activeTes.butirs || []).map((b, idx) => {
            const selected = bakatJawabanMap[b.id];
            return (
              <div key={b.id} className="bg-white rounded-2xl border border-slate-200 p-4 md:p-5 shadow-sm space-y-3">
                <div className="flex items-start gap-3">
                  <span className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-black flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <p className="text-sm font-semibold text-slate-800 leading-relaxed">{b.pernyataan}</p>
                </div>

                <div className="grid grid-cols-5 gap-1.5 sm:gap-2 pl-0 sm:pl-10">
                  {LIKERT_BAKAT_MINAT.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setBakatJawabanMap((prev) => ({ ...prev, [b.id]: opt.value }))}
                      className={`py-2 px-1 rounded-xl border text-center transition-all ${
                        selected === opt.value
                          ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                          : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-indigo-50"
                      }`}
                    >
                      <div className="text-xs font-black">{opt.value}</div>
                      <div className="text-[9px] sm:text-[10px] font-medium leading-tight mt-0.5 hidden sm:block">
                        {opt.label}
                      </div>
                      <div className="text-[9px] font-bold sm:hidden">{opt.short}</div>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}

          <div className="sticky bottom-20 md:bottom-4 bg-white/95 backdrop-blur-md p-4 rounded-2xl border border-slate-200 shadow-lg flex items-center justify-between gap-3">
            <div className="text-xs font-bold text-slate-600">
              Terjawab: <span className="text-indigo-600">{answeredCount}</span> / {totalButir}
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold rounded-xl shadow-sm disabled:opacity-50"
            >
              <Send size={16} /> {saving ? "Menghitung..." : "Simpan & Lihat Hasil"}
            </button>
          </div>
        </form>
      </div>
    );
  }

  const pendingAkpd = angkets.filter((a) => !a.myRespon).length;
  const pendingBakat = tesList.filter((t) => !t.myRespon).length;

  return (
    <div className="max-w-4xl mx-auto pb-20 space-y-6 animate-in fade-in duration-300">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex items-start gap-4">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-md shrink-0">
          <FileSpreadsheet size={24} />
        </div>
        <div>
          <h1 className="text-2xl font-black text-slate-800">Asesmen BK</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Angket Kebutuhan Peserta Didik (AKPD) & Tes Bakat Minat {siswa?.kelas?.nama ? `• Kelas ${siswa.kelas.nama}` : ""}
          </p>
        </div>
      </div>

      {/* Tabs: AKPD | Tes Bakat Minat */}
      <div className="flex flex-wrap gap-2 bg-white p-2 rounded-2xl border border-slate-200 shadow-sm">
        <button
          onClick={() => setActiveTab("akpd")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all ${
            activeTab === "akpd" ? "bg-emerald-600 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <FileSpreadsheet size={16} /> Angket AKPD
          {pendingAkpd > 0 && (
            <span className={`text-xs px-2 py-0.5 rounded-full ${activeTab === "akpd" ? "bg-white/20 text-white" : "bg-amber-100 text-amber-700"}`}>
              {pendingAkpd} Baru
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab("bakat")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all ${
            activeTab === "bakat" ? "bg-indigo-600 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <Compass size={16} /> Tes Bakat & Minat
          {pendingBakat > 0 && (
            <span className={`text-xs px-2 py-0.5 rounded-full ${activeTab === "bakat" ? "bg-white/20 text-white" : "bg-amber-100 text-amber-700"}`}>
              {pendingBakat} Baru
            </span>
          )}
        </button>
      </div>

      {/* LIST TAB: AKPD */}
      {activeTab === "akpd" &&
        (angkets.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-sm">
            <FileSpreadsheet size={40} className="mx-auto text-slate-300 mb-3" />
            <h3 className="text-base font-bold text-slate-700">Belum Ada Angket AKPD Aktif</h3>
            <p className="text-sm text-slate-500 mt-1">Saat ini belum ada angket AKPD dari Guru BK untuk kelasmu.</p>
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
                      {a.tahun_ajaran && <span className="text-xs font-bold text-slate-400">TA {a.tahun_ajaran}</span>}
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
        ))}

      {/* LIST TAB: TES BAKAT MINAT */}
      {activeTab === "bakat" &&
        (tesList.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-sm">
            <Compass size={40} className="mx-auto text-slate-300 mb-3" />
            <h3 className="text-base font-bold text-slate-700">Belum Ada Tes Bakat & Minat Aktif</h3>
            <p className="text-sm text-slate-500 mt-1">Saat ini belum ada Tes Bakat Minat dari Guru BK untuk kelasmu.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {tesList.map((t) => {
              const isDone = Boolean(t.myRespon);
              return (
                <div
                  key={t.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                      {isDone ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-bold">
                          <CheckCircle2 size={12} /> Selesai ({t.resultProfile?.hollandCode})
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-xs font-bold">
                          <Clock size={12} /> Belum Diisi
                        </span>
                      )}
                      {t.tahun_ajaran && <span className="text-xs font-bold text-slate-400">TA {t.tahun_ajaran}</span>}
                    </div>
                    <h3 className="text-lg font-bold text-slate-800">{t.judul}</h3>
                    {t.deskripsi && <p className="text-xs text-slate-500 mt-1">{t.deskripsi}</p>}
                    <p className="text-xs text-slate-400 mt-2">
                      {t.butirs?.length || 0} butir skala RIASEC • Guru BK: {t.guru?.nama || "-"}
                    </p>
                  </div>

                  <button
                    onClick={() => handleOpenBakatTes(t, isDone ? "result" : "form")}
                    className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold shrink-0 transition-colors ${
                      isDone
                        ? "bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200"
                        : "bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm"
                    }`}
                  >
                    {isDone ? "Lihat Hasil & Rekomendasi" : "Mulai Tes"} <ChevronRight size={16} />
                  </button>
                </div>
              );
            })}
          </div>
        ))}
    </div>
  );
}
