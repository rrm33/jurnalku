import { NextResponse } from "next/server";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { prisma } from "@/lib/prisma";
import { getSessionFromCookies, isBkOrAdminSession } from "@/lib/session";
import { parseTargetKelas, computeAkpdAnalysis } from "@/utils/akpd-template";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const session = await getSessionFromCookies();
    if (!isBkOrAdminSession(session)) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const angketId = parseInt(searchParams.get("angketId") || "", 10);
    const kelasId = parseInt(searchParams.get("kelasId") || "", 10);

    if (Number.isNaN(angketId)) {
      return NextResponse.json({ message: "Parameter angketId tidak valid." }, { status: 400 });
    }

    const angket = await prisma.akpdAngket.findUnique({
      where: { id: angketId },
      include: {
        butirs: { orderBy: [{ urutan: "asc" }, { id: "asc" }] },
      },
    });

    if (!angket || angket.deleted_at) {
      return NextResponse.json({ message: "Angket AKPD tidak ditemukan." }, { status: 404 });
    }

    const targetKelasIds = parseTargetKelas(angket.target_kelas);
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
        ? await prisma.akpdRespon.findMany({
            where: {
              angket_id: angketId,
              siswa_id: { in: targetSiswaIds },
            },
            include: { jawaban: true },
          })
        : [];

    const analysis = computeAkpdAnalysis(angket.butirs, targetSiswaList, responList);

    const doc = new jsPDF({
      orientation: "landscape",
      unit: "mm",
      format: "a4",
    });

    doc.setFontSize(15);
    doc.setFont("helvetica", "bold");
    doc.text("LAPORAN HASIL & ANALISIS AKPD (ANGKET KEBUTUHAN PESERTA DIDIK)", 14, 15);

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
    doc.text(`Judul Angket : ${angket.judul}${angket.tahun_ajaran ? ` (${angket.tahun_ajaran})` : ""}`, 14, 22);
    doc.text(`Filter Kelas : ${kelasObj?.nama || "Semua Kelas Sasaran"}`, 14, 27);
    doc.text(
      `Partisipasi : ${analysis.totalResponden} / ${analysis.totalTarget} siswa (${analysis.partisipasiPersen}%)`,
      283,
      22,
      { align: "right" }
    );
    doc.text(`Dicetak : ${tanggalCetak} WIB`, 283, 27, { align: "right" });

    // Tabel 1: Ringkasan 4 Bidang Layanan
    autoTable(doc, {
      startY: 31,
      head: [["Bidang Layanan", "Jumlah Butir", "Total Jawaban Ya", "Tingkat Kebutuhan (%)"]],
      body: analysis.bidangStats.map((b) => [
        `Bidang ${b.bidang}`,
        String(b.jumlahButir),
        String(b.totalYa),
        `${b.persen}%`,
      ]),
      styles: { fontSize: 9, cellPadding: 2.5 },
      headStyles: { fillColor: [16, 185, 129], textColor: 255, fontStyle: "bold" },
      columnStyles: {
        1: { halign: "center" },
        2: { halign: "center" },
        3: { halign: "center", fontStyle: "bold" },
      },
      margin: { left: 14, right: 14 },
    });

    const nextY = (doc.lastAutoTable?.finalY || 65) + 7;
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.text("Prioritas Kebutuhan Peserta Didik (Diurutkan dari Persentase Tertinggi)", 14, nextY);

    const bodyRows = analysis.prioritasButir.map((b, idx) => [
      String(idx + 1),
      b.bidang,
      b.pernyataan,
      `${b.yaCount} siswa`,
      `${b.persen}%`,
      `${b.rekomendasi.label} (${b.rekomendasi.level})`,
    ]);

    if (bodyRows.length === 0) {
      bodyRows.push(["-", "-", "Belum ada butir pernyataan pada angket ini.", "-", "-", "-"]);
    }

    autoTable(doc, {
      startY: nextY + 3,
      head: [["Rank", "Bidang", "Butir Kebutuhan / Pernyataan", "Jumlah Ya", "Persentase", "Rekomendasi Layanan BK"]],
      body: bodyRows,
      styles: { fontSize: 8.5, cellPadding: 2.5, valign: "top", overflow: "linebreak" },
      headStyles: { fillColor: [13, 148, 136], textColor: 255, fontStyle: "bold" },
      columnStyles: {
        0: { cellWidth: 12, halign: "center" },
        1: { cellWidth: 22 },
        2: { cellWidth: 138 },
        3: { cellWidth: 25, halign: "center" },
        4: { cellWidth: 22, halign: "center", fontStyle: "bold" },
        5: { cellWidth: 50 },
      },
      margin: { left: 14, right: 14 },
    });

    const pdfArrayBuffer = doc.output("arraybuffer");

    return new NextResponse(Buffer.from(pdfArrayBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'inline; filename="laporan-akpd.pdf"',
        "Cache-Control": "no-store, max-age=0",
      },
    });
  } catch (error) {
    console.error("Error generating AKPD PDF:", error);
    return NextResponse.json({ message: "Gagal membuat laporan PDF AKPD." }, { status: 500 });
  }
}
