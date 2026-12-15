import { NextResponse } from "next/server";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { prisma } from "@/lib/prisma";
import { getSessionFromCookies, isBkOrAdminSession } from "@/lib/session";
import { getBkGuidanceScope } from "@/lib/bk-scope";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const session = await getSessionFromCookies();
    if (!isBkOrAdminSession(session)) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const kelasId = searchParams.get("kelasId") || "";
    const kategori = searchParams.get("kategori") || "";
    const status = searchParams.get("status") || "";
    const search = (searchParams.get("search") || "").trim().toLowerCase();
    const startDate = searchParams.get("startDate") || "";
    const endDate = searchParams.get("endDate") || "";

    const bkScope = await getBkGuidanceScope(prisma, session);

    const where = {};
    const andClauses = [];
    if (kategori) where.kategori = kategori;
    if (status) where.status = status;
    if (bkScope.isScoped) {
      andClauses.push({
        OR: [
          { kelas_id: { in: bkScope.kelasIds } },
          { siswa: { kelas_id: { in: bkScope.kelasIds } } },
        ],
      });
    }
    if (kelasId) {
      const parsedKelasId = parseInt(kelasId);
      if (!Number.isNaN(parsedKelasId)) {
        andClauses.push({
          OR: [
            { kelas_id: parsedKelasId },
            { siswa: { kelas_id: parsedKelasId } },
          ],
        });
      }
    }
    if (andClauses.length > 0) {
      where.AND = andClauses;
    }
    if (startDate || endDate) {
      where.tanggal = {};
      if (startDate) where.tanggal.gte = new Date(`${startDate}T00:00:00+07:00`);
      if (endDate) where.tanggal.lte = new Date(`${endDate}T23:59:59+07:00`);
    }

    const [rawList, kelasObj] = await Promise.all([
      prisma.catatanBk.findMany({
        where,
        include: {
          siswa: {
            select: {
              id: true,
              nama: true,
              nisn: true,
              kelas: { select: { nama: true } },
            },
          },
          kelas: { select: { nama: true } },
          guru: { select: { nama: true } },
        },
        orderBy: [{ tanggal: "desc" }, { created_at: "desc" }],
      }),
      kelasId && !Number.isNaN(parseInt(kelasId))
        ? prisma.kelas.findUnique({ where: { id: parseInt(kelasId) }, select: { nama: true } })
        : Promise.resolve(null),
    ]);

    const filteredList = search
      ? rawList.filter((item) => {
          const nama = item.siswa?.nama?.toLowerCase() || "";
          const nisn = item.siswa?.nisn?.toLowerCase() || "";
          const kelasNama = item.kelas?.nama?.toLowerCase() || "";
          const judul = item.judul?.toLowerCase() || "";
          const deskripsi = item.deskripsi?.toLowerCase() || "";
          const tindakan = item.tindakan?.toLowerCase() || "";
          return (
            nama.includes(search) ||
            nisn.includes(search) ||
            kelasNama.includes(search) ||
            judul.includes(search) ||
            deskripsi.includes(search) ||
            tindakan.includes(search)
          );
        })
      : rawList;

    const poinPelanggaran = filteredList
      .filter((c) => c.kategori === "Pelanggaran")
      .reduce((acc, c) => acc + (c.poin || 0), 0);
    const poinPrestasi = filteredList
      .filter((c) => c.kategori === "Prestasi")
      .reduce((acc, c) => acc + (c.poin || 0), 0);

    const doc = new jsPDF({
      orientation: "landscape",
      unit: "mm",
      format: "a4",
    });

    doc.setFontSize(15);
    doc.setFont("helvetica", "bold");
    doc.text("LAPORAN REKAP LAYANAN BIMBINGAN KONSELING (BK)", 14, 16);

    const filterInfo = [
      `Kelas: ${kelasObj?.nama || "Semua Kelas"}`,
      `Kategori: ${kategori || "Semua"}`,
      `Status: ${status || "Semua"}`,
      startDate || endDate ? `Periode: ${startDate || "..."} s/d ${endDate || "..."}` : "Periode: Semua Waktu",
    ].join("  |  ");

    doc.setFontSize(9.5);
    doc.setFont("helvetica", "normal");
    doc.text(filterInfo, 14, 23);

    const tanggalCetak = new Date().toLocaleString("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

    doc.text(
      `Total Layanan: ${filteredList.length}  |  Poin Prestasi: +${poinPrestasi}  |  Poin Pelanggaran: -${poinPelanggaran}`,
      283,
      23,
      { align: "right" }
    );
    doc.text(`Dicetak : ${tanggalCetak} WIB`, 283, 28, { align: "right" });

    const headCols = [
      "No",
      "Tanggal",
      "Siswa & Kelas",
      "Kategori",
      "Judul & Uraian Layanan",
      "Tindak Lanjut",
      "Poin",
      "Status",
      "Pencatat",
    ];

    const bodyRows = filteredList.map((c, idx) => {
      const tgl = new Date(c.tanggal).toLocaleDateString("id-ID", {
        timeZone: "Asia/Jakarta",
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
      const poinStr =
        c.poin > 0
          ? c.kategori === "Prestasi"
            ? `+${c.poin}`
            : c.kategori === "Pelanggaran"
            ? `-${c.poin}`
            : `${c.poin}`
          : "-";

      return [
        String(idx + 1),
        tgl,
        c.siswa
          ? `${c.siswa.nama || "-"}\n(${c.siswa.kelas?.nama || "-"} / ${c.siswa.nisn || "-"})`
          : `Kelas ${c.kelas?.nama || "-"}\n(Bimbingan Klasikal)`,
        c.kategori,
        `${c.judul}\n${c.deskripsi}`,
        c.tindakan || "-",
        poinStr,
        c.status,
        c.guru?.nama || "-",
      ];
    });

    if (bodyRows.length === 0) {
      bodyRows.push(["-", "-", "-", "-", "Belum ada data layanan BK sesuai filter.", "-", "-", "-", "-"]);
    }

    autoTable(doc, {
      startY: 32,
      head: [headCols],
      body: bodyRows,
      styles: {
        fontSize: 8.5,
        cellPadding: 2.5,
        valign: "top",
        overflow: "linebreak",
      },
      headStyles: {
        fillColor: [13, 148, 136],
        textColor: 255,
        fontStyle: "bold",
      },
      columnStyles: {
        0: { cellWidth: 9, halign: "center" },
        1: { cellWidth: 23 },
        2: { cellWidth: 38 },
        3: { cellWidth: 28 },
        4: { cellWidth: 72 },
        5: { cellWidth: 42 },
        6: { cellWidth: 13, halign: "center" },
        7: { cellWidth: 23 },
        8: { cellWidth: 22 },
      },
      margin: { left: 14, right: 14 },
    });

    const pdfArrayBuffer = doc.output("arraybuffer");

    return new NextResponse(Buffer.from(pdfArrayBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'inline; filename="laporan-layanan-bk.pdf"',
        "Cache-Control": "no-store, max-age=0",
      },
    });
  } catch (error) {
    console.error("Error generating Layanan BK PDF:", error);
    return NextResponse.json({ message: "Gagal membuat laporan PDF." }, { status: 500 });
  }
}
