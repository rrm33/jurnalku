import fs from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { prisma } from "@/lib/prisma";
import { getSessionFromCookies, isBkOrAdminSession } from "@/lib/session";
import {
  getSekolahKopConfig,
  parseFotoKegiatanList,
  inferSemesterFromDate,
  inferTahunAjaranFromDate,
} from "@/lib/bk-kop";

export const dynamic = "force-dynamic";

function detectImageFormat(buffer) {
  if (!buffer || buffer.length < 12) return null;
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return "PNG";
  }
  if (buffer[0] === 0xff && buffer[1] === 0xd8) {
    return "JPEG";
  }
  return null;
}

function getImageDimensions(buffer, format) {
  if (format === "PNG" && buffer.length >= 24) {
    return {
      width: buffer.readUInt32BE(16),
      height: buffer.readUInt32BE(20),
    };
  }
  if (format === "JPEG") {
    let offset = 2;
    while (offset + 9 < buffer.length) {
      if (buffer[offset] !== 0xff) break;
      const marker = buffer[offset + 1];
      const len = buffer.readUInt16BE(offset + 2);
      if (marker >= 0xc0 && marker <= 0xc3) {
        return {
          height: buffer.readUInt16BE(offset + 5),
          width: buffer.readUInt16BE(offset + 7),
        };
      }
      if (len < 2) break;
      offset += 2 + len;
    }
  }
  return { width: 4, height: 3 };
}

async function loadPublicImage(publicUrl) {
  if (!publicUrl || typeof publicUrl !== "string") return null;
  const cleanRel = publicUrl.replace(/^\/+/, "");
  if (!cleanRel.startsWith("uploads/") && cleanRel !== "icon-192x192.png" && cleanRel !== "icon-512x512.png") {
    return null;
  }

  const publicDir = path.resolve(process.cwd(), "public");
  const targetPath = path.resolve(publicDir, cleanRel);
  if (!targetPath.startsWith(publicDir)) return null;

  try {
    const buffer = await fs.readFile(targetPath);
    const format = detectImageFormat(buffer);
    if (!format) return null;
    const dims = getImageDimensions(buffer, format);
    return {
      dataUri: `data:image/${format.toLowerCase()};base64,${buffer.toString("base64")}`,
      format,
      width: dims.width || 4,
      height: dims.height || 3,
    };
  } catch {
    return null;
  }
}

function fitInBox(origW, origH, maxW, maxH) {
  const ratio = Math.min(maxW / origW, maxH / origH);
  const w = origW * ratio;
  const h = origH * ratio;
  return {
    w,
    h,
    offsetX: (maxW - w) / 2,
    offsetY: (maxH - h) / 2,
  };
}

function drawKopSurat(doc, kop, logoImg) {
  if (logoImg) {
    const fit = fitInBox(logoImg.width, logoImg.height, 21, 23);
    doc.addImage(logoImg.dataUri, logoImg.format, 18 + fit.offsetX, 11 + fit.offsetY, fit.w, fit.h);
  }

  const textCenterX = 114;
  doc.setTextColor(0, 0, 0);
  doc.setFont("times", "normal");
  doc.setFontSize(11);
  doc.text(kop.instansi || "PEMERINTAH PROVINSI JAWA TIMUR", textCenterX, 15, { align: "center" });
  doc.text(kop.dinas || "DINAS PENDIDIKAN", textCenterX, 19.8, { align: "center" });

  doc.setFont("times", "bold");
  doc.setFontSize(13);
  doc.text(kop.nama_sekolah || "SMKN NEGERI 6 JEMBER", textCenterX, 25.2, { align: "center" });

  doc.setFont("times", "normal");
  doc.setFontSize(8.5);
  doc.text(kop.alamat || "", textCenterX, 29.8, { align: "center", maxWidth: 148 });

  if (kop.kontak) {
    doc.setFont("times", "italic");
    doc.setFontSize(8.5);
    doc.text(kop.kontak, textCenterX, 34, { align: "center", maxWidth: 148 });
  }

  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.35);
  doc.line(18, 37.5, 192, 37.5);
  doc.setLineWidth(1.0);
  doc.line(18, 38.8, 192, 38.8);
}

export async function GET(request) {
  try {
    const session = await getSessionFromCookies();
    if (!isBkOrAdminSession(session)) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = parseInt(searchParams.get("id") || "", 10);
    if (Number.isNaN(id)) {
      return NextResponse.json({ message: "Parameter ID layanan tidak valid." }, { status: 400 });
    }

    const [item, kop] = await Promise.all([
      prisma.catatanBk.findUnique({
        where: { id },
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
          guru: { select: { nama: true, nip: true } },
        },
      }),
      getSekolahKopConfig(prisma),
    ]);

    if (!item) {
      return NextResponse.json({ message: "Data layanan BK tidak ditemukan." }, { status: 404 });
    }

    const logoImg = (await loadPublicImage(kop.logo_kop)) || (await loadPublicImage("/icon-192x192.png"));
    const fotoUrls = parseFotoKegiatanList(item.foto_kegiatan);
    const loadedPhotos = (await Promise.all(fotoUrls.map((u) => loadPublicImage(u)))).filter(Boolean);

    const doc = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
    });

    const tglObj = new Date(item.tanggal);
    const hariStr = tglObj.toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", weekday: "long" });
    const tglSlash = tglObj.toLocaleDateString("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
    const tglLengkap = tglObj.toLocaleDateString("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "numeric",
      month: "long",
      year: "numeric",
    });

    const semesterText = (item.semester || inferSemesterFromDate(tglObj)).toUpperCase();
    const taText = item.tahun_ajaran || inferTahunAjaranFromDate(tglObj);

    // ===== HALAMAN 1 =====
    drawKopSurat(doc, kop, logoImg);

    // Kotak RAHASIA di kanan atas judul
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.35);
    doc.rect(165, 44.5, 27, 7.5);
    doc.setFont("times", "bold");
    doc.setFontSize(10);
    doc.text("RAHASIA", 178.5, 49.6, { align: "center" });

    // Judul Laporan
    doc.setFont("times", "bold");
    doc.setFontSize(11);
    doc.text("LAPORAN PELAKSANAAN LAYANAN", 105, 49, { align: "center" });
    doc.text((item.kategori || "KONSELING INDIVIDU").toUpperCase(), 105, 54.5, { align: "center" });
    doc.setFontSize(10.5);
    doc.text(`SEMESTER ${semesterText} TAHUN PELAJARAN ${taText}`, 105, 60, { align: "center" });

    // Metadata 1..8
    const konseliText = item.siswa
      ? item.siswa.nama || "-"
      : item.kelas
      ? `Siswa Kelas ${item.kelas.nama} (Klasikal)`
      : "-";
    const kelasText = item.siswa?.kelas?.nama || item.kelas?.nama || "-";

    let y = 70;
    const labelX = 18;
    const colonX = 68;
    const valX = 71;
    const rowGap = 6.2;

    const drawMetaRow = (num, label, value) => {
      doc.setFont("times", "bold");
      doc.setFontSize(10);
      doc.text(`${num}.`, labelX, y);
      doc.text(label, labelX + 6, y);
      doc.text(`:  ${value}`, colonX, y);
      y += rowGap;
    };

    drawMetaRow("1", "Nama Konseli", konseliText);
    drawMetaRow("2", "Kelas", kelasText);
    drawMetaRow("3", "Hari, Tanggal", `${hariStr}, ${tglSlash}`);
    drawMetaRow("4", "Pertemuan ke-", String(item.pertemuan_ke || 1));
    drawMetaRow("5", "Waktu", item.waktu || "40 menit");
    drawMetaRow("6", "Bidang Layanan", (item.bidang_layanan || "PRIBADI").toUpperCase());

    // Nomor 7: label 2 baris
    doc.setFont("times", "bold");
    doc.setFontSize(10);
    doc.text("7.", labelX, y);
    doc.text("Pendekatan dan teknik", labelX + 6, y);
    doc.text("konseling yang digunakan", labelX + 6, y + 5.2);
    const pendekatanLines = doc.splitTextToSize(`:  ${item.pendekatan || "-"}`, 192 - valX + 3);
    doc.text(pendekatanLines, colonX, y + 5.2);
    y += 5.2 + Math.max(1, pendekatanLines.length) * 5 + 2.5;

    // Nomor 8
    doc.setFont("times", "bold");
    doc.text("8.", labelX, y);
    doc.text("Hasil Proses Konseling", labelX + 6, y);
    y += 4;

    // Tabel Hasil Proses Konseling
    autoTable(doc, {
      startY: y,
      head: [["Tahap Konseling", "Hasil"]],
      body: [
        [
          "Analisis dan Sintesis (Data tentang Klien)",
          item.deskripsi || "-",
        ],
        [
          "Diagnosis (Masalah dan sebab-sebabnya)",
          item.diagnosis || item.judul || "-",
        ],
        [
          "Alternatif Pemecahan Masalah",
          item.tindakan || "-",
        ],
        [
          "Follow Up",
          item.follow_up || item.status || "Pemantauan",
        ],
      ],
      theme: "grid",
      margin: { left: 24, right: 18 },
      styles: {
        font: "times",
        fontSize: 10,
        textColor: [0, 0, 0],
        lineColor: [0, 0, 0],
        lineWidth: 0.3,
        cellPadding: { top: 2.5, right: 3, bottom: 2.5, left: 3 },
        valign: "top",
      },
      headStyles: {
        fillColor: [146, 205, 220],
        textColor: [0, 0, 0],
        fontStyle: "bold",
        halign: "center",
      },
      columnStyles: {
        0: {
          cellWidth: 38,
          fillColor: [238, 243, 232],
          fontStyle: "normal",
        },
        1: {
          cellWidth: 130,
          fillColor: [255, 255, 255],
          fontStyle: "bold",
        },
      },
    });

    const tableEndY = doc.lastAutoTable?.finalY || 240;
    const bannerY = Math.min(tableEndY + 3, 276);
    doc.setFillColor(146, 205, 220);
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.35);
    doc.rect(18, bannerY, 174, 6.2, "FD");
    doc.setFont("times", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(0, 0, 0);
    doc.text("FOTO KEGIATAN", 105, bannerY + 4.3, { align: "center" });

    // ===== HALAMAN 2: FOTO KEGIATAN & TANDA TANGAN =====
    doc.addPage();
    drawKopSurat(doc, kop, logoImg);

    let photoY = 44;
    if (loadedPhotos.length === 0) {
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.35);
      doc.rect(18, photoY, 174, 42);
      doc.setFont("times", "italic");
      doc.setFontSize(10);
      doc.setTextColor(90, 90, 90);
      doc.text("(Belum ada foto kegiatan yang dilampirkan pada layanan ini)", 105, photoY + 22, { align: "center" });
      doc.setTextColor(0, 0, 0);
      photoY += 42;
    } else {
      const colW = 87;
      const rowH = 54;
      const pad = 3;

      for (let i = 0; i < loadedPhotos.length; i += 2) {
        if (photoY + rowH > 265) {
          doc.addPage();
          drawKopSurat(doc, kop, logoImg);
          photoY = 44;
        }

        const pair = loadedPhotos.slice(i, i + 2);
        pair.forEach((photo, colIdx) => {
          const cellX = 18 + colIdx * colW;
          doc.setDrawColor(0, 0, 0);
          doc.setLineWidth(0.35);
          doc.rect(cellX, photoY, colW, rowH);

          const fit = fitInBox(photo.width, photo.height, colW - pad * 2, rowH - pad * 2);
          doc.addImage(
            photo.dataUri,
            photo.format,
            cellX + pad + fit.offsetX,
            photoY + pad + fit.offsetY,
            fit.w,
            fit.h
          );
        });

        // Jika jumlah foto ganjil, gambar kotak kosong di sebelah kanan agar simetris
        if (pair.length === 1) {
          doc.setDrawColor(0, 0, 0);
          doc.setLineWidth(0.35);
          doc.rect(18 + colW, photoY, colW, rowH);
        }

        photoY += rowH;
      }
    }

    let sigY = photoY + 11;
    if (sigY + 42 > 282) {
      doc.addPage();
      drawKopSurat(doc, kop, logoImg);
      sigY = 48;
    }

    doc.setFont("times", "normal");
    doc.setFontSize(10);
    doc.setTextColor(0, 0, 0);
    doc.text(`${kop.kota || "Jember"}, ${tglLengkap}`, 124, sigY);

    const rowSigTop = sigY + 9;
    doc.text("Mengetahui,", 22, rowSigTop);
    doc.text("Kepala Sekolah", 22, rowSigTop + 5);
    doc.text("Guru Bimbingan dan Konseling", 124, rowSigTop + 5);

    const rowNameY = rowSigTop + 28;
    doc.setFont("times", "normal");
    doc.text(kop.nama_kepsek || "Evi Silviana, S. Pd, M.M", 22, rowNameY);
    doc.text(`NIP. ${kop.nip_kepsek || "19750527 199903 2 005"}`, 22, rowNameY + 5);

    doc.text(item.guru?.nama || "-", 124, rowNameY);
    const nipBk = item.guru?.nip && item.guru.nip !== "-" ? item.guru.nip : "-";
    doc.text(`NIP. ${nipBk}`, 124, rowNameY + 5);

    const pdfArrayBuffer = doc.output("arraybuffer");
    return new NextResponse(Buffer.from(pdfArrayBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="laporan-layanan-bk-${item.id}.pdf"`,
        "Cache-Control": "no-store, max-age=0",
      },
    });
  } catch (error) {
    console.error("Error generating Detail Layanan BK PDF:", error);
    return NextResponse.json({ message: "Gagal membuat laporan PDF layanan BK." }, { status: 500 });
  }
}
