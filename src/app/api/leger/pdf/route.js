import { NextResponse } from "next/server";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { computeLegerReport } from "@/lib/leger";
import { getSessionFromCookies } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const session = await getSessionFromCookies();
    if (!session) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const mapelId = searchParams.get("mapelId");
    const kelasId = searchParams.get("kelasId");
    const sort = searchParams.get("sort") || "abjad";

    if (!mapelId || !kelasId) {
      return NextResponse.json(
        { message: "Parameter mapelId dan kelasId wajib diisi." },
        { status: 400 }
      );
    }

    if (session.role === "siswa") {
      const siswa = await prisma.siswa.findUnique({
        where: { id: parseInt(session.id) },
        select: { kelas_id: true },
      });
      if (!siswa || String(siswa.kelas_id) !== String(kelasId)) {
        return NextResponse.json({ message: "Access Denied" }, { status: 403 });
      }
    } else if (session.role !== "guru" && session.role !== "admin") {
      return NextResponse.json({ message: "Access Denied" }, { status: 403 });
    }

    const { mapel, kelas, tugasList, siswaList } = await computeLegerReport(
      mapelId,
      kelasId,
      session.id,
      session.role
    );

    const displayedSiswa =
      sort === "rank"
        ? [...siswaList].sort((a, b) => {
            if (a.peringkatKelas === "-") return 1;
            if (b.peringkatKelas === "-") return -1;
            return a.peringkatKelas - b.peringkatKelas;
          })
        : siswaList;

    const mapelNama = mapel?.nama || "Mapel";
    const kelasNama = kelas?.nama || "Kelas";

    const doc = new jsPDF({
      orientation: "landscape",
      unit: "mm",
      format: "a4",
    });

    doc.setFontSize(15);
    doc.setFont("helvetica", "bold");
    doc.text("LEGER NILAI SISWA", 14, 16);

    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(`Mata Pelajaran : ${mapelNama}`, 14, 23);
    doc.text(`Kelas : ${kelasNama}`, 14, 28);

    const tanggalCetak = new Date().toLocaleString("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
    doc.text(
      `Urutan : ${sort === "rank" ? "Berdasarkan Peringkat" : "Berdasarkan Abjad"}`,
      283,
      23,
      { align: "right" }
    );
    doc.text(`Diperbarui : ${tanggalCetak} WIB`, 283, 28, { align: "right" });

    const headCols = [
      "No",
      "Nama Siswa",
      ...tugasList.map((tugas, idx) =>
        tugas.rpp?.pertemuan_ke ? `T${idx + 1}\n(P${tugas.rpp.pertemuan_ke})` : `T${idx + 1}`
      ),
      "Jumlah",
      "Rata-rata",
      "Profil",
      "Peringkat",
    ];

    const bodyRows = displayedSiswa.map((siswa, idx) => [
      idx + 1,
      siswa.nama,
      ...tugasList.map((tugas) => siswa.nilaiTugas[tugas.id] ?? 0),
      siswa.jumlah,
      siswa.rataRata,
      `${Math.round(siswa.profile_completeness || 0)}%`,
      siswa.peringkatKelas,
    ]);

    const tugasCount = tugasList.length;
    const columnStyles = {
      0: { halign: "center", cellWidth: 10 },
      1: { halign: "left", cellWidth: "auto" },
    };
    for (let i = 0; i < tugasCount; i++) {
      columnStyles[2 + i] = { halign: "center" };
    }
    columnStyles[2 + tugasCount] = { halign: "center", fontStyle: "bold" };
    columnStyles[3 + tugasCount] = { halign: "center", fontStyle: "bold" };
    columnStyles[4 + tugasCount] = { halign: "center" };
    columnStyles[5 + tugasCount] = {
      halign: "center",
      fontStyle: "bold",
      textColor: [190, 18, 60],
    };

    autoTable(doc, {
      head: [headCols],
      body: bodyRows,
      startY: 33,
      theme: "grid",
      styles: {
        fontSize: tugasCount > 10 ? 7.5 : 8.5,
        cellPadding: 2,
        valign: "middle",
      },
      headStyles: {
        fillColor: [225, 29, 72],
        textColor: [255, 255, 255],
        fontStyle: "bold",
        halign: "center",
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      columnStyles,
      didParseCell: (data) => {
        if (data.section === "body") {
          const colIdx = data.column.index;
          if (colIdx >= 2 && colIdx <= 3 + tugasCount) {
            if (Number(data.cell.raw) === 0) {
              data.cell.styles.textColor = [220, 38, 38];
              data.cell.styles.fontStyle = "bold";
            }
          }
        }
      },
    });

    if (tugasList.length > 0) {
      let finalY = (doc.lastAutoTable?.finalY || 33) + 7;
      const pageHeight = doc.internal.pageSize.getHeight();
      if (finalY > pageHeight - 20) {
        doc.addPage();
        finalY = 16;
      }

      doc.setFontSize(8.5);
      doc.setFont("helvetica", "bold");
      doc.text("Keterangan Tugas:", 14, finalY);
      doc.setFont("helvetica", "normal");

      let curY = finalY + 4.5;
      tugasList.forEach((tugas, idx) => {
        if (curY > pageHeight - 10) {
          doc.addPage();
          curY = 16;
        }
        const pertLabel = tugas.rpp?.pertemuan_ke
          ? ` (Pert. ${tugas.rpp.pertemuan_ke})`
          : "";
        doc.text(`T${idx + 1}: ${tugas.judul || "-"}${pertLabel}`, 14, curY);
        curY += 4;
      });
    }

    const safeMapel = mapelNama.replace(/[^a-zA-Z0-9]+/g, "_");
    const safeKelas = kelasNama.replace(/[^a-zA-Z0-9]+/g, "_");
    const pdfBytes = new Uint8Array(doc.output("arraybuffer"));

    return new NextResponse(pdfBytes, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="Leger_Nilai_${safeMapel}_${safeKelas}.pdf"`,
        "Cache-Control": "no-store, no-cache, must-revalidate, private",
        Pragma: "no-cache",
        Expires: "0",
      },
    });
  } catch (error) {
    console.error("Error generating Leger PDF:", error);
    return NextResponse.json(
      { message: "Gagal membuat PDF leger." },
      { status: 500 }
    );
  }
}
