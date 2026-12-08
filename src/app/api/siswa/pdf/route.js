import { NextResponse } from "next/server";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { getSessionFromCookies } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const session = await getSessionFromCookies();
    if (!session || (session.role !== "guru" && session.role !== "admin")) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const kelasId = searchParams.get("kelasId") || "";
    const search = (searchParams.get("search") || "").trim().toLowerCase();

    const parsedKelasId = kelasId ? parseInt(kelasId) : null;
    const [kelas, siswaRaw] = await Promise.all([
      parsedKelasId
        ? prisma.kelas.findUnique({ where: { id: parsedKelasId } })
        : null,
      prisma.siswa.findMany({
        where: parsedKelasId ? { kelas_id: parsedKelasId } : {},
        include: { kelas: true },
        orderBy: [{ kelas: { nama: "asc" } }, { nama: "asc" }],
      }),
    ]);

    const filteredData = search
      ? siswaRaw.filter(
          (s) =>
            (s.nama && s.nama.toLowerCase().includes(search)) ||
            (s.nisn && s.nisn.includes(search))
        )
      : siswaRaw;

    const kelasNama = kelas ? kelas.nama : "Semua";
    const title = kelas ? `Data Siswa - Kelas ${kelas.nama}` : "Data Siswa";

    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.text(title, 14, 20);

    const tanggalCetak = new Date().toLocaleString("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.text(`Diperbarui : ${tanggalCetak} WIB`, 14, 26);

    const tableColumn = ["No", "NISN / NIS", "Nama Lengkap", "L/P", "Kelas", "No HP Siswa"];
    const tableRows = filteredData.map((siswa, index) => [
      index + 1,
      `${siswa.nisn}${siswa.nis ? " / " + siswa.nis : ""}`,
      siswa.nama,
      siswa.gender || "-",
      siswa.kelas?.nama || "-",
      siswa.hp || "-",
    ]);

    autoTable(doc, {
      head: [tableColumn],
      body: tableRows,
      startY: 31,
      styles: { fontSize: 9.5 },
      headStyles: { fillColor: [225, 29, 72] },
    });

    const safeKelas = kelasNama.replace(/[^a-zA-Z0-9]+/g, "_");
    const pdfBytes = new Uint8Array(doc.output("arraybuffer"));

    return new NextResponse(pdfBytes, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="Data_Siswa_${safeKelas}.pdf"`,
        "Cache-Control": "no-store, no-cache, must-revalidate, private",
        Pragma: "no-cache",
        Expires: "0",
      },
    });
  } catch (error) {
    console.error("Error generating Siswa PDF:", error);
    return NextResponse.json(
      { message: "Gagal membuat PDF data siswa." },
      { status: 500 }
    );
  }
}
