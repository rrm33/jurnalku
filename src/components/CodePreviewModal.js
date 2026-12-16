"use client";

import { useEffect, useRef, useState } from "react";
import { Code2, Copy, Check, Play, X } from "lucide-react";

export default function CodePreviewModal({ data, onClose }) {
  const iframeRef = useRef(null);
  const [dartpadReady, setDartpadReady] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const handleMessage = (e) => {
      if (e.origin === "https://dartpad.dev" && e.data && e.data.type === "ready") {
        setDartpadReady(true);
      }
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  useEffect(() => {
    if (data?.kode && dartpadReady && iframeRef.current?.contentWindow) {
      iframeRef.current.contentWindow.postMessage(
        { sourceCode: data.kode, type: "sourceCode" },
        "*"
      );
    }
  }, [data, dartpadReady]);

  if (!data) return null;

  const handleRun = () => {
    if (!iframeRef.current?.contentWindow) return;
    iframeRef.current.contentWindow.postMessage(
      { sourceCode: data.kode, type: "sourceCode" },
      "*"
    );
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(data.kode || "");
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard failure
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-in fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-6xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <Code2 size={18} />
            </div>
            <div>
              <h3 className="text-sm font-bold leading-tight">{data.nama}</h3>
              <p className="text-[11px] text-slate-400">NISN: {data.nisn || "-"} • Jawaban Code Editor</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition-colors border border-slate-700"
            >
              {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
              {copied ? "Tersalin" : "Salin Kode"}
            </button>
            <button
              type="button"
              onClick={handleRun}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold transition-colors"
            >
              <Play size={14} /> Jalankan di DartPad
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-600 text-slate-300 hover:text-white transition-colors"
              title="Tutup"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 flex-1 min-h-[480px] overflow-hidden">
          <div className="bg-[#1e1e1e] flex flex-col overflow-hidden border-b lg:border-b-0 lg:border-r border-slate-800">
            <div className="px-4 py-2 bg-slate-800/80 text-[11px] font-bold text-slate-300 border-b border-slate-700">
              Kode Jawaban Siswa
            </div>
            <pre className="flex-1 p-4 text-emerald-300 font-mono text-xs leading-relaxed overflow-auto whitespace-pre">
              {data.kode}
            </pre>
          </div>

          <div className="bg-slate-50 flex flex-col min-h-[360px]">
            <div className="px-4 py-2 bg-white text-[11px] font-bold text-slate-600 border-b border-slate-200 flex items-center justify-between">
              <span>Preview Output DartPad</span>
              {!dartpadReady && (
                <span className="text-[10px] text-amber-600 font-semibold">Memuat engine DartPad...</span>
              )}
            </div>
            <iframe
              ref={iframeRef}
              src="https://dartpad.dev/embed-flutter.html?theme=light&run=true&split=100"
              className="flex-1 w-full h-full border-0 min-h-[380px]"
              title="Preview DartPad Guru"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
