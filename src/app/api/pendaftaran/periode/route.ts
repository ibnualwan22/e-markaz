import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    // Hanya kembalikan periode yang secara eksplisit dibuka untuk pendaftaran (PPDB)
    const periodes = await prisma.periode.findMany({
      where: { statusPendaftaran: true },
      orderBy: { tanggalBuka: "desc" },
      select: {
        id: true,
        nama: true,
        tanggalBuka: true,
        tanggalTutup: true,
      },
    });

    return NextResponse.json(periodes);
  } catch {
    return NextResponse.json(
      { error: "Gagal mengambil data periode pendaftaran" },
      { status: 500 },
    );
  }
}
