import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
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
    const { periodeId, programId, buktiTransferUrl } = body;

    if (!programId) {
      return NextResponse.json(
        { error: "Program wajib dipilih" },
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

    const santri = await prisma.santri.findUnique({
      where: { userId: session.user.id },
      include: { pendaftaran: true },
    });

    if (!santri || !santri.pendaftaran) {
      return NextResponse.json(
        { error: "Data santri tidak ditemukan" },
        { status: 404 },
      );
    }

    const program = await prisma.program.findUnique({ where: { id: programId } });
    if (!program || !program.statusAktif) {
      return NextResponse.json(
        { error: "Program yang dipilih tidak aktif" },
        { status: 400 },
      );
    }

    let finalPeriodeId: string | null = null;
    if (!program.isPrivate) {
      if (!periodeId) {
        return NextResponse.json(
          { error: "Periode wajib dipilih untuk program reguler" },
          { status: 400 },
        );
      }
      const periode = await prisma.periode.findUnique({ where: { id: periodeId } });
      if (!periode || !periode.statusPendaftaran) {
        return NextResponse.json(
          { error: "Periode yang dipilih sedang tidak membuka pendaftaran" },
          { status: 400 },
        );
      }

      // Cegah santri daftar ulang ke periode reguler yang sudah diikuti (DITERIMA atau MENUNGGU)
      const alreadyInPeriode = await prisma.pendaftaran.findFirst({
        where: {
          OR: [
            { userId: session.user.id },
            { id: santri.pendaftaranId },
          ],
          periodeId,
          status: { in: ["DITERIMA", "MENUNGGU"] },
        },
      });
      if (alreadyInPeriode) {
        return NextResponse.json(
          {
            error: `Anda sudah terdaftar pada periode ${periode.nama}. Silakan pilih periode berikutnya.`,
          },
          { status: 400 },
        );
      }
      finalPeriodeId = periode.id;
    }

    // Cegah pengajuan daftar ulang ganda yang masih MENUNGGU
    const pendingExisting = await prisma.pendaftaran.findFirst({
      where: {
        userId: session.user.id,
        isDaftarUlang: true,
        status: "MENUNGGU",
      },
    });
    if (pendingExisting) {
      return NextResponse.json(
        {
          error:
            "Anda masih memiliki pengajuan daftar ulang yang sedang menunggu verifikasi admin.",
        },
        { status: 400 },
      );
    }

    const kodeUnik = Math.floor(100 + Math.random() * 900);
    const totalBiaya = program.harga + kodeUnik;
    const prev = santri.pendaftaran;

    const created = await prisma.pendaftaran.create({
      data: {
        namaLengkap: prev.namaLengkap,
        jenisKelamin: prev.jenisKelamin,
        tempatLahir: prev.tempatLahir,
        tanggalLahir: prev.tanggalLahir,
        noWa: prev.noWa,
        email: prev.email,
        provinsiId: prev.provinsiId,
        kotaId: prev.kotaId,
        kecamatanId: prev.kecamatanId,
        detailAlamat: prev.detailAlamat,
        periodeId: finalPeriodeId,
        programId,
        status: "MENUNGGU",
        kodeUnik,
        totalBiaya,
        username: null,
        passwordHash: null,
        buktiTransferUrl: buktiTransferUrl.trim(),
        isDaftarUlang: true,
        userId: session.user.id,
      },
      include: { program: true, periode: true },
    });

    return NextResponse.json({
      success: true,
      data: created,
      message:
        "Pengajuan daftar ulang berhasil dikirim. Silakan transfer dan konfirmasi ke WhatsApp admin.",
    });
  } catch (error: unknown) {
    console.error("Error daftar ulang:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat mengirim daftar ulang" },
      { status: 500 },
    );
  }
}
