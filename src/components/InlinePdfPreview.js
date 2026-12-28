"use client";

import { useEffect, useMemo } from "react";
import { Eye, ExternalLink, FileText, Loader2 } from "lucide-react";
import { formatBytes } from "@/utils/browser-media";

export default function InlinePdfPreview({
  pdfBytes,
  loading = false,
  loadingText = "Menyiapkan preview PDF...",
  title = "Live Preview PDF",
  subtitle = "",
  emptyText = "Preview PDF akan muncul otomatis di sini.",
  heightClass = "h-[460px] md:h-[540px]",
}) {
  const blobUrl = useMemo(() => {
    if (!pdfBytes || pdfBytes.length === 0) return null;
    return URL.createObjectURL(new Blob([pdfBytes], { type: "application/pdf" }));
  }, [pdfBytes]);

  useEffect(() => {
    return () => {
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
  }, [blobUrl]);

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-2xl overflow-hidden flex flex-col">
      <div className="px-4 py-3 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Eye size={16} className="text-indigo-600 shrink-0" />
          <div className="min-w-0">
            <h4 className="text-xs font-bold text-slate-800 truncate">{title}</h4>
            {subtitle && <p className="text-[11px] text-slate-500 truncate">{subtitle}</p>}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {pdfBytes && pdfBytes.length > 0 && (
            <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-100 text-[11px] font-bold">
              {formatBytes(pdfBytes.length)}
            </span>
          )}
          {blobUrl && (
            <a
              href={blobUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold transition-colors"
              title="Buka preview PDF di tab baru"
            >
              <ExternalLink size={12} /> Buka Penuh
            </a>
          )}
        </div>
      </div>

      <div className={`relative w-full ${heightClass} bg-slate-100 flex items-center justify-center`}>
        {blobUrl ? (
          <iframe
            src={blobUrl}
            className="w-full h-full border-0"
            title={title}
          />
        ) : !loading ? (
          <div className="p-6 text-center text-slate-400 flex flex-col items-center gap-2">
            <FileText size={32} className="opacity-60" />
            <p className="text-xs font-semibold max-w-xs">{emptyText}</p>
          </div>
        ) : null}

        {loading && (
          <div className="absolute inset-0 bg-white/80 backdrop-blur-[1px] flex flex-col items-center justify-center gap-2 z-10 p-4 text-center">
            <Loader2 size={28} className="text-indigo-600 animate-spin" />
            <span className="text-xs font-bold text-slate-700">{loadingText}</span>
          </div>
        )}
      </div>
    </div>
  );
}
