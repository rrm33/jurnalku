"use client";

import { useSyncExternalStore } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";

const EVENT_NAME = "jurnalku-sidebar-groups";

function subscribeSidebarGroups(callback) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(EVENT_NAME, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(EVENT_NAME, callback);
    window.removeEventListener("storage", callback);
  };
}

/**
 * Mengelola status buka/tutup tiap grup menu sidebar di localStorage
 * tanpa memicu hydration mismatch atau setState di dalam useEffect.
 */
export function useSidebarGroupState(storageKey, defaultOpenMap) {
  const defaultJson = JSON.stringify(defaultOpenMap);

  const rawJson = useSyncExternalStore(
    subscribeSidebarGroups,
    () => {
      try {
        return localStorage.getItem(storageKey) || defaultJson;
      } catch {
        return defaultJson;
      }
    },
    () => defaultJson
  );

  let parsed = defaultOpenMap;
  try {
    parsed = { ...defaultOpenMap, ...JSON.parse(rawJson) };
  } catch {
    parsed = defaultOpenMap;
  }

  const toggleGroup = (groupKey) => {
    const next = { ...parsed, [groupKey]: !(parsed[groupKey] ?? true) };
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      window.dispatchEvent(new Event(EVENT_NAME));
    } catch {
      // Abaikan jika storage diblokir browser
    }
  };

  return { groupState: parsed, toggleGroup };
}

/**
 * Komponen grup menu sidebar yang dapat dikelompokkan dan di-collapse.
 */
export function CollapsibleSidebarGroup({
  title,
  isOpen,
  onToggle,
  badgeCount = 0,
  accent = "rose",
  children,
}) {
  const hoverText = accent === "teal" ? "hover:text-teal-700" : "hover:text-rose-600";

  return (
    <div className="pt-2 first:pt-0">
      <button
        type="button"
        onClick={onToggle}
        className={`w-full flex items-center justify-between px-3 py-1.5 text-[10px] font-bold text-slate-400 ${hoverText} uppercase tracking-widest rounded-lg hover:bg-slate-50 transition-colors select-none`}
      >
        <span className="flex items-center gap-2">
          {title}
          {!isOpen && badgeCount > 0 && (
            <span className="bg-red-500 text-white text-[9px] font-black px-1.5 py-0.2 rounded-full">
              {badgeCount}
            </span>
          )}
        </span>
        {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
      </button>

      {isOpen && <div className="mt-1 space-y-1">{children}</div>}
    </div>
  );
}
