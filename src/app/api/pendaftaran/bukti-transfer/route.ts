import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { verifyBuktiUploadToken } from "@/lib/upload-token";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { pendaftaranId, buktiTransferUrl, uploadToken } = body;

    if (!pendaftaranId || typeof pendaftaranId !== "string") {
      return NextResponse.json(
        { error: "ID pendaftaran tidak valid" },
        { status: 400 },
      );
    }

    if (
      !buktiTransferUrl ||
      typeof buktiTransferUrl !== "string" ||
      !buktiTransferUrl.trim()
    ) {
      return NextResponse.json(
        { error: "Bukti transfer wajib diunggah" },
        { status: 400 },
      );
    }

    const pendaftaran = await prisma.pendaftaran.findUnique({
      where: { id: pendaftaranId },
      include: {
        santri: { select: { userId: true } },
      },
    });

    if (!pendaftaran) {
      return NextResponse.json(
        { error: "Data pendaftaran tidak ditemukan" },
        { status: 404 },
      );
    }

    // Otorisasi melalui token Tahap 2 ATAU sesi Santri yang sedang login
    let authorized = false;

    if (typeof uploadToken === "string" && uploadToken.trim()) {
      const verified = verifyBuktiUploadToken(uploadToken.trim(), pendaftaranId);
      if (
        verified &&
        (pendaftaran.userId === verified.userId ||
          pendaftaran.santri?.userId === verified.userId)
      ) {
        authorized = true;
      }
    }

    if (!authorized) {
      const session = await getServerSession(authOptions);
      if (
        session?.user?.id &&
        session.user.role === "Santri" &&
        (pendaftaran.userId === session.user.id ||
          pendaftaran.santri?.userId === session.user.id)
      ) {
        authorized = true;
      }
    }

    if (!authorized) {
      return NextResponse.json(
        {
          error:
            "Sesi upload tidak valid atau sudah berakhir. Silakan login ke Portal Santri untuk mengunggah bukti transfer.",
        },
        { status: 401 },
      );
    }

    if (pendaftaran.status !== "MENUNGGU") {
      return NextResponse.json(
        {
          error:
            pendaftaran.status === "DITERIMA"
              ? "Pembayaran pendaftaran ini sudah diverifikasi (lunas)."
              : "Pendaftaran ini tidak dapat menerima bukti transfer.",
        },
        { status: 400 },
      );
    }

    const updated = await prisma.pendaftaran.update({
      where: { id: pendaftaranId },
      data: {
        buktiTransferUrl: buktiTransferUrl.trim(),
      },
      include: {
        program: {
          select: {
            id: true,
            nama: true,
            harga: true,
            isPrivate: true,
            durasiHari: true,
          },
        },
        periode: {
          select: {
            id: true,
            nama: true,
          },
        },
      },
    });

    revalidatePath("/portal");
    revalidatePath("/admin/pendaftar");

    return NextResponse.json({
      success: true,
      data: updated,
      message:
        "Bukti transfer berhasil disimpan. Silakan konfirmasi ke Admin Online untuk verifikasi.",
    });
  } catch (error: unknown) {
    console.error("Error upload bukti transfer pendaftaran:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat menyimpan bukti transfer" },
      { status: 500 },
    );
  }
}
