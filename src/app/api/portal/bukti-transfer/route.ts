import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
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
    const { pendaftaranId, buktiTransferUrl } = body;

    if (!pendaftaranId || typeof pendaftaranId !== "string") {
      return NextResponse.json(
        { error: "ID pendaftaran wajib disertakan" },
        { status: 400 },
      );
    }

    if (
      !buktiTransferUrl ||
      typeof buktiTransferUrl !== "string" ||
      !buktiTransferUrl.trim()
    ) {
      return NextResponse.json(
        { error: "Foto bukti transfer wajib diunggah" },
        { status: 400 },
      );
    }

    const [santri, pendaftaran] = await Promise.all([
      prisma.santri.findUnique({
        where: { userId: session.user.id },
        select: { id: true, pendaftaranId: true },
      }),
      prisma.pendaftaran.findUnique({
        where: { id: pendaftaranId },
        include: {
          program: { select: { id: true, nama: true, isPrivate: true, durasiHari: true } },
          periode: { select: { id: true, nama: true } },
        },
      }),
    ]);

    if (!pendaftaran) {
      return NextResponse.json(
        { error: "Data pendaftaran tidak ditemukan" },
        { status: 404 },
      );
    }

    const isOwner =
      pendaftaran.userId === session.user.id ||
      santri?.pendaftaranId === pendaftaran.id;

    if (!isOwner) {
      return NextResponse.json(
        { error: "Anda tidak memiliki akses ke pendaftaran ini" },
        { status: 403 },
      );
    }

    if (pendaftaran.status !== "MENUNGGU") {
      return NextResponse.json(
        {
          error:
            pendaftaran.status === "DITERIMA"
              ? "Pembayaran ini sudah diverifikasi (lunas)."
              : "Status pendaftaran ini tidak memungkinkan upload bukti transfer.",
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
        program: { select: { id: true, nama: true, isPrivate: true, durasiHari: true } },
        periode: { select: { id: true, nama: true } },
      },
    });

    revalidatePath("/portal");
    revalidatePath("/admin/pendaftar");

    return NextResponse.json({
      success: true,
      data: updated,
      message: "Bukti transfer berhasil diunggah dan menunggu verifikasi admin.",
    });
  } catch (error: unknown) {
    console.error("Error portal upload bukti transfer:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat menyimpan bukti transfer" },
      { status: 500 },
    );
  }
}
