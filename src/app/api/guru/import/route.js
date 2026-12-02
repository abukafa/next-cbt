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

    const existingGuru = await prisma.guru.findMany({
      select: { nip: true },
    });
    const existingNips = new Set(existingGuru.map((g) => g.nip.trim()));

    let successCount = 0;
    let skippedCount = 0;
    let failCount = 0;

    for (const row of body) {
      const nip = cleanPlainField(row.nip);
      const nama = cleanPlainField(row.nama);

      if (!nip || !nama) {
        failCount++;
        continue;
      }

      if (existingNips.has(nip)) {
        skippedCount++;
        continue;
      }

      try {
        const newGuru = await prisma.guru.create({
          data: {
            nip,
            nama,
          },
        });

        const md5Password = crypto.createHash("md5").update(nip).digest("hex");

        await prisma.admin.create({
          data: {
            username: nip,
            password: md5Password,
            level: "guru",
            kon_id: newGuru.id,
          },
        });

        existingNips.add(nip);
        successCount++;
      } catch (err) {
        console.error("Error inserting guru row:", row, err);
        failCount++;
      }
    }

    const parts = [`Berhasil import ${successCount} guru.`];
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
    console.error("Guru import API error:", error);
    return NextResponse.json(
      { error: "Failed to import data guru" },
      { status: 500 },
    );
  }
}
