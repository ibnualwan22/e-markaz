import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { Prisma } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id || session.user.role !== "Santri") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { pendaftaranId, jawaban } = body as {
      pendaftaranId?: string;
      jawaban?: Record<string, unknown>;
    };

    if (!pendaftaranId || !jawaban || typeof jawaban !== "object") {
      return NextResponse.json(
        { error: "Data angket tidak lengkap" },
        { status: 400 },
      );
    }

    const santri = await prisma.santri.findUnique({
      where: { userId: session.user.id },
    });
    if (!santri) {
      return NextResponse.json({ error: "Data santri tidak ditemukan" }, { status: 404 });
    }

    const pendaftaran = await prisma.pendaftaran.findUnique({
      where: { id: pendaftaranId },
      include: { angketRespon: { select: { santriId: true } } },
    });
    if (
      !pendaftaran ||
      (pendaftaran.userId !== session.user.id &&
        santri.pendaftaranId !== pendaftaran.id &&
        pendaftaran.angketRespon?.santriId !== santri.id)
    ) {
      return NextResponse.json(
        { error: "Pendaftaran tidak valid untuk akun ini" },
        { status: 403 },
      );
    }

    // Backfill userId jika data pendaftaran lama belum terhubung ke userId
    if (!pendaftaran.userId) {
      await prisma.pendaftaran.update({
        where: { id: pendaftaran.id },
        data: { userId: session.user.id },
      });
    }

    // Validasi semua pertanyaan wajib yang aktif
    const pertanyaanAktif = await prisma.angketPertanyaan.findMany({
      where: { aktif: true },
      orderBy: [{ urutan: "asc" }, { createdAt: "asc" }],
    });

    for (const q of pertanyaanAktif) {
      if (!q.wajib) continue;
      const val = jawaban[q.id];
      if (q.tipe === "CHECKBOX") {
        if (!Array.isArray(val) || val.length === 0) {
          return NextResponse.json(
            { error: `Pertanyaan wajib belum diisi: "${q.judul}"` },
            { status: 400 },
          );
        }
      } else if (q.tipe === "RATING") {
        const num = Number(val);
        if (!num || num < 1 || num > 5) {
          return NextResponse.json(
            { error: `Rating wajib diisi: "${q.judul}"` },
            { status: 400 },
          );
        }
      } else {
        if (!val || String(val).trim() === "") {
          return NextResponse.json(
            { error: `Pertanyaan wajib belum diisi: "${q.judul}"` },
            { status: 400 },
          );
        }
      }
    }

    const saved = await prisma.angketRespon.upsert({
      where: { pendaftaranId },
      update: { jawaban: jawaban as Prisma.InputJsonValue },
      create: {
        santriId: santri.id,
        pendaftaranId,
        jawaban: jawaban as Prisma.InputJsonValue,
      },
    });

    return NextResponse.json({ success: true, data: saved });
  } catch (error: unknown) {
    console.error("Error simpan angket:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan angket" },
      { status: 500 },
    );
  }
}
