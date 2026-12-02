import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { htmlToExcelText, excelTextToCleanHtml } from "@/lib/htmlNormalizer";

export async function GET(request) {
  try {
    const session = await getServerSession(authOptions);
    const { searchParams } = new URL(request.url);
    const isExport = searchParams.get("export") === "1";
    const filterMapel = searchParams.get("id_mapel");
    const filterKelas = searchParams.get("id_kelas");

    const whereClause = {};

    if (session?.user?.role === "guru" && session?.user?.kon_id) {
      whereClause.id_guru = parseInt(session.user.kon_id);
    }
    if (filterMapel) {
      const parsedMapel = parseInt(filterMapel);
      if (!isNaN(parsedMapel)) whereClause.id_mapel = parsedMapel;
    }
    if (filterKelas) {
      const parsedKelas = parseInt(filterKelas);
      if (!isNaN(parsedKelas)) whereClause.id_kelas = parsedKelas;
    }

    const [soal, gurus, mapels, kelas] = await Promise.all([
      prisma.soal.findMany({
        where: whereClause,
        orderBy: { id: "desc" },
        select: isExport
          ? {
              id: true,
              id_guru: true,
              id_mapel: true,
              id_kelas: true,
              bobot: true,
              file: true,
              tipe_file: true,
              soal: true,
              opsi_a: true,
              opsi_b: true,
              opsi_c: true,
              opsi_d: true,
              opsi_e: true,
              jawaban: true,
            }
          : {
              id: true,
              id_guru: true,
              id_mapel: true,
              id_kelas: true,
              bobot: true,
              tipe_file: true,
              soal: true,
              jawaban: true,
            },
      }),
      prisma.guru.findMany({ select: { id: true, nama: true } }),
      prisma.mapel.findMany({ select: { id: true, nama: true } }),
      prisma.kelas.findMany({ select: { id: true, kelas: true } }),
    ]);

    const guruMap = Object.fromEntries(gurus.map((g) => [g.id, g.nama]));
    const mapelMap = Object.fromEntries(mapels.map((m) => [m.id, m.nama]));
    const kelasMap = Object.fromEntries(kelas.map((k) => [k.id, k.kelas]));

    if (isExport) {
      const exportData = soal.map((s) => ({
        ...s,
        soal_text: htmlToExcelText(s.soal, { isOption: false }),
        opsi_a_text: htmlToExcelText(s.opsi_a, { isOption: true }),
        opsi_b_text: htmlToExcelText(s.opsi_b, { isOption: true }),
        opsi_c_text: htmlToExcelText(s.opsi_c, { isOption: true }),
        opsi_d_text: htmlToExcelText(s.opsi_d, { isOption: true }),
        opsi_e_text: htmlToExcelText(s.opsi_e, { isOption: true }),
        nama_guru: guruMap[s.id_guru] || "Unknown",
        nama_mapel: mapelMap[s.id_mapel] || "Unknown",
        nama_kelas: kelasMap[s.id_kelas] || "Unknown",
      }));
      return NextResponse.json(exportData);
    }

    // Clean HTML preview on the server so the table stays fast and free of raw HTML entities
    const strippedSoal = soal.map((s) => {
      const plainText = htmlToExcelText(s.soal, { isOption: false }).replace(
        /\n+/g,
        " ",
      );
      return {
        ...s,
        soal:
          plainText.length > 80
            ? plainText.substring(0, 80) + "..."
            : plainText,
      };
    });

    const data = strippedSoal.map((s) => ({
      ...s,
      nama_guru: guruMap[s.id_guru] || "Unknown",
      nama_mapel: mapelMap[s.id_mapel] || "Unknown",
      nama_kelas: kelasMap[s.id_kelas] || "Unknown",
    }));

    return NextResponse.json(data);
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Failed to fetch data", details: error.message },
      { status: 500 },
    );
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const data = await prisma.soal.create({
      data: {
        id_guru: parseInt(body.id_guru) || 0,
        id_mapel: parseInt(body.id_mapel) || 0,
        id_kelas: parseInt(body.id_kelas) || 0,
        bobot:
          body.bobot !== undefined && body.bobot !== ""
            ? parseInt(body.bobot)
            : 1,
        file: body.file || "",
        tipe_file: body.tipe_file || "",
        soal: excelTextToCleanHtml(body.soal, { isOption: false }),
        opsi_a: excelTextToCleanHtml(body.opsi_a, { isOption: true }),
        opsi_b: excelTextToCleanHtml(body.opsi_b, { isOption: true }),
        opsi_c: excelTextToCleanHtml(body.opsi_c, { isOption: true }),
        opsi_d: excelTextToCleanHtml(body.opsi_d, { isOption: true }),
        opsi_e: excelTextToCleanHtml(body.opsi_e, { isOption: true }),
        jawaban: body.jawaban || "A",
        tgl_input: new Date(),
        jml_benar: 0,
        jml_salah: 0,
      },
    });
    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Failed to create data" },
      { status: 500 },
    );
  }
}
