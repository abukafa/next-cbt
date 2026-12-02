import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import crypto from "crypto";
import { cleanPlainField } from "@/lib/htmlNormalizer";

export async function POST(request) {
  try {
    const body = await request.json();

    if (!Array.isArray(body) || body.length === 0) {
      return NextResponse.json(
        { error: "Data kosong atau format salah" },
        { status: 400 },
      );
    }

    const existingSiswa = await prisma.siswa.findMany({
      select: { nim: true },
    });
    const existingNims = new Set(existingSiswa.map((s) => s.nim.trim()));

    let successCount = 0;
    let skippedCount = 0;
    let failCount = 0;

    for (const row of body) {
      const nim = cleanPlainField(row.nim);
      const nama = cleanPlainField(row.nama);
      const jurusan = cleanPlainField(row.jurusan); // legacy maps Kelas to jurusan
      const id_jurusan = cleanPlainField(row.id_jurusan); // legacy maps Jurusan to id_jurusan

      if (!nim || !nama) {
        failCount++;
        continue;
      }

      if (existingNims.has(nim)) {
        skippedCount++;
        continue;
      }

      try {
        const newSiswa = await prisma.siswa.create({
          data: {
            nim,
            nama,
            jurusan,
            id_jurusan,
          },
        });

        const md5Password = crypto.createHash("md5").update(nim).digest("hex");

        await prisma.admin.create({
          data: {
            username: nim,
            password: md5Password,
            level: "siswa",
            kon_id: newSiswa.id,
          },
        });

        existingNims.add(nim);
        successCount++;
      } catch (err) {
        console.error("Error inserting siswa row:", row, err);
        failCount++;
      }
    }

    const parts = [`Berhasil import ${successCount} siswa.`];
    if (skippedCount > 0) parts.push(`Duplikat dilewati: ${skippedCount}.`);
    if (failCount > 0) parts.push(`Gagal: ${failCount}.`);

    return NextResponse.json({
      success: true,
      successCount,
      skippedCount,
      failCount,
      message: parts.join(" "),
    });
  } catch (error) {
    console.error("Siswa import API error:", error);
    return NextResponse.json(
      { error: "Failed to import data" },
      { status: 500 },
    );
  }
}
