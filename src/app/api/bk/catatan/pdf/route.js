import { NextResponse } from "next/server";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { prisma } from "@/lib/prisma";
import { getSessionFromCookies, isBkOrAdminSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const session = await getSessionFromCookies();
    if (!isBkOrAdminSession(session)) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const siswaId = parseInt(searchParams.get("siswaId"));
    if (Number.isNaN(siswaId)) {
      return NextResponse.json({ message: "Parameter siswaId tidak valid." }, { status: 400 });
    }

    const siswa = await prisma.siswa.findUnique({
      where: { id: siswaId },
      include: { kelas: true },
    });

    if (!siswa) {
      return NextResponse.json({ message: "Siswa tidak ditemukan." }, { status: 404 });
    }

    const catatanList = await prisma.catatanBk.findMany({
      where: {
        OR: [{ siswa_id: siswaId }, { kelas_id: siswa.kelas_id }],
      },
      include: {
        guru: { select: { nama: true } },
        kelas: { select: { nama: true } },
      },
      orderBy: [{ tanggal: "desc" }, { created_at: "desc" }],
    });

    const poinPelanggaran = catatanList
      .filter((c) => c.kategori === "Pelanggaran")
      .reduce((acc, c) => acc + (c.poin || 0), 0);
    const poinPrestasi = catatanList
      .filter((c) => c.kategori === "Prestasi")
      .reduce((acc, c) => acc + (c.poin || 0), 0);
    const skorBersih = poinPrestasi - poinPelanggaran;

    const doc = new jsPDF({
      orientation: "landscape",
      unit: "mm",
      format: "a4",
    });

    doc.setFontSize(15);
    doc.setFont("helvetica", "bold");
    doc.text("REKAP CATATAN BIMBINGAN KONSELING (BK)", 14, 16);

    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(`Nama Siswa : ${siswa.nama}`, 14, 23);
    doc.text(`NISN / Kelas : ${siswa.nisn} / ${siswa.kelas?.nama || "-"}`, 14, 28);

    const tanggalCetak = new Date().toLocaleString("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
    doc.text(
      `Poin Prestasi: +${poinPrestasi}  |  Poin Pelanggaran: -${poinPelanggaran}  |  Skor Bersih: ${skorBersih}`,
      283,
      23,
      { align: "right" }
    );
    doc.text(`Diperbarui : ${tanggalCetak} WIB`, 283, 28, { align: "right" });

    const headCols = [
      "No",
      "Tanggal",
      "Kategori",
      "Judul & Uraian Catatan",
      "Tindak Lanjut",
      "Poin",
      "Status",
      "Pencatat",
    ];

    const bodyRows = catatanList.map((c, idx) => {
      const tgl = new Date(c.tanggal).toLocaleDateString("id-ID", {
        timeZone: "Asia/Jakarta",
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
      const poinText =
        c.kategori === "Pelanggaran" && c.poin > 0
          ? `-${c.poin}`
          : c.kategori === "Prestasi" && c.poin > 0
          ? `+${c.poin}`
          : String(c.poin || 0);

      return [
        idx + 1,
        tgl,
        c.kelas_id && !c.siswa_id ? `${c.kategori} (Klasikal ${c.kelas?.nama || ""})` : c.kategori,
        `${c.judul}\n${c.deskripsi}`,
        c.tindakan || "-",
        poinText,
        c.status,
        c.guru?.nama || "-",
      ];
    });

    autoTable(doc, {
      head: [headCols],
      body: bodyRows.length > 0 ? bodyRows : [["-", "-", "-", "Belum ada catatan BK.", "-", "-", "-", "-"]],
      startY: 33,
      theme: "grid",
      styles: { fontSize: 8.5, cellPadding: 2.2, valign: "top" },
      headStyles: { fillColor: [13, 148, 136], textColor: [255, 255, 255], fontStyle: "bold" },
      columnStyles: {
        0: { halign: "center", cellWidth: 10 },
        1: { cellWidth: 24 },
        2: { cellWidth: 32 },
        5: { halign: "center", cellWidth: 16, fontStyle: "bold" },
        6: { halign: "center", cellWidth: 28 },
      },
    });

    const safeNama = siswa.nama.replace(/[^a-zA-Z0-9]+/g, "_");
    const pdfBytes = new Uint8Array(doc.output("arraybuffer"));

    return new NextResponse(pdfBytes, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="Catatan_BK_${safeNama}.pdf"`,
        "Cache-Control": "no-store, no-cache, must-revalidate, private",
        Pragma: "no-cache",
        Expires: "0",
      },
    });
  } catch (error) {
    console.error("Error generating Catatan BK PDF:", error);
    return NextResponse.json({ message: "Gagal membuat PDF catatan BK." }, { status: 500 });
  }
}
