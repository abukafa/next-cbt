import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { excelTextToCleanHtml, cleanPlainField } from "@/lib/htmlNormalizer";

const VALID_ANSWERS = new Set(["A", "B", "C", "D", "E"]);

export async function POST(request) {
  try {
    const body = await request.json();

    // Expect body: { id_guru: 1, id_mapel: 2, id_kelas: 3, data: [ { soal, opsi_a..e, jawaban, bobot } ] }
    const { id_guru, id_mapel, id_kelas, data } = body;

    if (
      !id_guru ||
      !id_mapel ||
      !id_kelas ||
      !Array.isArray(data) ||
      data.length === 0
    ) {
      return NextResponse.json(
        { error: "Data referensi atau file excel tidak valid" },
        { status: 400 },
      );
    }

    let successCount = 0;
    let failCount = 0;

    for (const row of data) {
      const normalizedSoal = excelTextToCleanHtml(row.soal, {
        isOption: false,
      });

      if (!normalizedSoal) {
        failCount++;
        continue;
      }

      const rawAnswer = cleanPlainField(row.jawaban || "A").toUpperCase();
      const jawaban = VALID_ANSWERS.has(rawAnswer) ? rawAnswer : "A";
      const parsedBobot = parseInt(row.bobot, 10);
      const bobot = !isNaN(parsedBobot) && parsedBobot >= 0 ? parsedBobot : 1;

      try {
        await prisma.soal.create({
          data: {
            id_guru: parseInt(id_guru, 10),
            id_mapel: parseInt(id_mapel, 10),
            id_kelas: parseInt(id_kelas, 10),
            bobot,
            file: "",
            tipe_file: "",
            soal: normalizedSoal,
            opsi_a: excelTextToCleanHtml(row.opsi_a, { isOption: true }),
            opsi_b: excelTextToCleanHtml(row.opsi_b, { isOption: true }),
            opsi_c: excelTextToCleanHtml(row.opsi_c, { isOption: true }),
            opsi_d: excelTextToCleanHtml(row.opsi_d, { isOption: true }),
            opsi_e: excelTextToCleanHtml(row.opsi_e, { isOption: true }),
            jawaban,
            tgl_input: new Date(),
            jml_benar: 0,
            jml_salah: 0,
          },
        });

        successCount++;
      } catch (err) {
        console.error("Error inserting soal:", err);
        failCount++;
      }
    }

    return NextResponse.json({
      success: true,
      successCount,
      failCount,
      message: `Berhasil import ${successCount} soal.${failCount > 0 ? ` Gagal: ${failCount} soal.` : ""}`,
    });
  } catch (error) {
    console.error("Soal import API error:", error);
    return NextResponse.json(
      { error: "Failed to import soal" },
      { status: 500 },
    );
  }
}
