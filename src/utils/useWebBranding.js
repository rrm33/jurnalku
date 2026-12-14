"use client";

import { useState, useEffect } from "react";
import { getPublicBranding } from "@/actions/pengaturan";

/** Mengambil Logo Web & nama sekolah kustom serta menyimak pembaruan dari halaman Pengaturan Admin. */
export function useWebBranding() {
  const [branding, setBranding] = useState({
    logo_web: null,
    nama_sekolah: "SMKN NEGERI 6 JEMBER",
  });

  useEffect(() => {
    let active = true;
    const load = () => {
      getPublicBranding().then((res) => {
        if (!active) return;
        if (res?.success && res.data) {
          setBranding(res.data);
        }
      });
    };
    load();
    window.addEventListener("refreshSchoolBranding", load);
    return () => {
      active = false;
      window.removeEventListener("refreshSchoolBranding", load);
    };
  }, []);

  return branding;
}
