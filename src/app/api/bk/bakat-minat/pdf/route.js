import { NextResponse } from "next/server";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { prisma } from "@/lib/prisma";
import { getSessionFromCookies, isBkOrAdminSession } from "@/lib/session";
import { parseTargetKelas, computeBakatMinatAnalysis } from "@/utils/bakat-minat-template";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const session = await getSessionFromCookies();
    if (!isBkOrAdminSession(session)) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const tesId = parseInt(searchParams.get("tesId") || "", 10);
    const kelasId = parseInt(searchParams.get("kelasId") || "", 10);

    if (Number.isNaN(tesId)) {
      return NextResponse.json({ message: "Parameter tesId tidak valid." }, { status: 400 });
    }

    const tes = await prisma.bakatMinatTes.findUnique({
      where: { id: tesId },
      include: {
        butirs: { orderBy: [{ urutan: "asc" }, { id: "asc" }] },
      },
    });

    if (!tes || tes.deleted_at) {
      return NextResponse.json({ message: "Tes Bakat Minat tidak ditemukan." }, { status: 404 });
    }

    const targetKelasIds = parseTargetKelas(tes.target_kelas);
    const siswaWhere = {};
    if (!Number.isNaN(kelasId)) {
      if (targetKelasIds.length > 0 && !targetKelasIds.includes(kelasId)) {
        siswaWhere.id = -1;
      } else {
        siswaWhere.kelas_id = kelasId;
      }
    } else if (targetKelasIds.length > 0) {
      siswaWhere.kelas_id = { in: targetKelasIds };
    }

    const [targetSiswaList, kelasObj] = await Promise.all([
      prisma.siswa.findMany({
        where: siswaWhere,
        select: {
          id: true,
          nisn: true,
          nama: true,
          kelas_id: true,
          kelas: { select: { id: true, nama: true } },
        },
        orderBy: [{ kelas: { nama: "asc" } }, { nama: "asc" }],
      }),
      !Number.isNaN(kelasId)
        ? prisma.kelas.findUnique({ where: { id: kelasId }, select: { nama: true } })
        : Promise.resolve(null),
    ]);

    const targetSiswaIds = targetSiswaList.map((s) => s.id);
    const responList =
      targetSiswaIds.length > 0
        ? await prisma.bakatMinatRespon.findMany({
            where: {
              tes_id: tesId,
              siswa_id: { in: targetSiswaIds },
            },
            include: { jawaban: true },
          })
        : [];

    const analysis = computeBakatMinatAnalysis(tes.butirs, targetSiswaList, responList);

    const doc = new jsPDF({
      orientation: "landscape",
      unit: "mm",
      format: "a4",
    });

    doc.setFontSize(15);
    doc.setFont("helvetica", "bold");
    doc.text("LAPORAN HASIL TES BAKAT & MINAT (RIASEC HOLLAND)", 14, 15);

    const tanggalCetak = new Date().toLocaleString("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(`Judul Tes : ${tes.judul}${tes.tahun_ajaran ? ` (${tes.tahun_ajaran})` : ""}`, 14, 22);
    doc.text(`Filter Kelas : ${kelasObj?.nama || "Semua Kelas Sasaran"}`, 14, 27);
    doc.text(
      `Partisipasi : ${analysis.totalResponden} / ${analysis.totalTarget} siswa (${analysis.partisipasiPersen}%)`,
      283,
      22,
      { align: "right" }
    );
    doc.text(`Dicetak : ${tanggalCetak} WIB`, 283, 27, { align: "right" });

    // Tabel 1: Ringkasan 6 Dimensi RIASEC
    autoTable(doc, {
      startY: 31,
      head: [["Dimensi RIASEC", "Rata-rata Skor (%)", "Jumlah Siswa Tipe Dominan"]],
      body: analysis.dimensiStats.map((d) => [
        d.fullName,
        `${d.rataPersen}%`,
        `${d.jumlahDominan} siswa`,
      ]),
      styles: { fontSize: 9, cellPadding: 2.5 },
      headStyles: { fillColor: [99, 102, 241], textColor: 255, fontStyle: "bold" },
      columnStyles: {
        1: { halign: "center", fontStyle: "bold" },
        2: { halign: "center" },
      },
      margin: { left: 14, right: 14 },
    });

    const nextY = (doc.lastAutoTable?.finalY || 72) + 7;
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.text("Profil Bakat & Minat Per Siswa", 14, nextY);

    const bodyRows = analysis.respondenSiswa.map((r, idx) => {
      const scoreMap = new Map(r.dimensiScores.map((d) => [d.code, d.persen]));
      return [
        String(idx + 1),
        `${r.siswa.nama}\n(${r.siswa.nisn})`,
        r.siswa.kelas?.nama || "-",
        r.hollandCode,
        r.dominantNama,
        `${scoreMap.get("R") || 0}%`,
        `${scoreMap.get("I") || 0}%`,
        `${scoreMap.get("A") || 0}%`,
        `${scoreMap.get("S") || 0}%`,
        `${scoreMap.get("E") || 0}%`,
        `${scoreMap.get("C") || 0}%`,
        r.rekomendasiJurusan,
      ];
    });

    if (bodyRows.length === 0) {
      bodyRows.push(["-", "Belum ada siswa yang mengisi tes ini.", "-", "-", "-", "-", "-", "-", "-", "-", "-", "-"]);
    }

    autoTable(doc, {
      startY: nextY + 3,
      head: [["No", "Nama Siswa", "Kelas", "Kode", "Dominan", "R", "I", "A", "S", "E", "C", "Rekomendasi Jurusan / Studi"]],
      body: bodyRows,
      styles: { fontSize: 8, cellPadding: 2, valign: "top", overflow: "linebreak" },
      headStyles: { fillColor: [13, 148, 136], textColor: 255, fontStyle: "bold" },
      columnStyles: {
        0: { cellWidth: 9, halign: "center" },
        1: { cellWidth: 40 },
        2: { cellWidth: 20 },
        3: { cellWidth: 16, halign: "center", fontStyle: "bold" },
        4: { cellWidth: 24, fontStyle: "bold" },
        5: { cellWidth: 11, halign: "center" },
        6: { cellWidth: 11, halign: "center" },
        7: { cellWidth: 11, halign: "center" },
        8: { cellWidth: 11, halign: "center" },
        9: { cellWidth: 11, halign: "center" },
        10: { cellWidth: 11, halign: "center" },
        11: { cellWidth: 94 },
      },
      margin: { left: 14, right: 14 },
    });

    const pdfArrayBuffer = doc.output("arraybuffer");

    return new NextResponse(Buffer.from(pdfArrayBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'inline; filename="laporan-bakat-minat.pdf"',
        "Cache-Control": "no-store, max-age=0",
      },
    });
  } catch (error) {
    console.error("Error generating Bakat Minat PDF:", error);
    return NextResponse.json({ message: "Gagal membuat laporan PDF Tes Bakat Minat." }, { status: 500 });
  }
}
