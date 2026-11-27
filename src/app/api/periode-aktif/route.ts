import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [belajar, pendaftaranList] = await Promise.all([
      prisma.periode.findFirst({
        where: { statusAktif: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.periode.findMany({
        where: { statusPendaftaran: true },
        orderBy: { createdAt: "desc" },
        select: { id: true, nama: true },
      }),
    ]);

    return NextResponse.json({
      ...(belajar || {}),
      belajar: belajar ? { id: belajar.id, nama: belajar.nama } : null,
      pendaftaran: pendaftaranList,
    });
  } catch {
    return NextResponse.json(null, { status: 500 });
  }
}
