import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalizeNoWa, sendWa, formatPesanPendaftaran } from "@/lib/whatsapp";
import { createBuktiUploadToken } from "@/lib/upload-token";
import bcrypt from "bcryptjs";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      namaLengkap,
      jenisKelamin,
      tempatLahir,
      tanggalLahir,
      noWa,
      email,
      provinsiId,
      kotaId,
      kecamatanId,
      detailAlamat,
      periodeId,
      programId,
      username,
      password,
      buktiTransferUrl,
    } = body;

    const cleanUsername = typeof username === "string" ? username.trim() : "";
    const cleanNama = typeof namaLengkap === "string" ? namaLengkap.trim() : "";

    // Validasi basic Tahap 1 (akun + data diri)
    if (!cleanNama || !programId || !cleanUsername || !password) {
      return NextResponse.json(
        { error: "Data wajib belum lengkap (nama, program, username, password)" },
        { status: 400 },
      );
    }

    if (cleanUsername.length < 4) {
      return NextResponse.json({ error: "Username minimal 4 karakter" }, { status: 400 });
    }

    if (typeof password !== "string" || password.length < 6) {
      return NextResponse.json({ error: "Password minimal 6 karakter" }, { status: 400 });
    }

    // Normalisasi nomor WA ke format 628xxx
    const noWaNormalized = normalizeNoWa(noWa || "");

    // Cek username unik (di Pendaftaran dan User)
    const existingPendaftaran = await prisma.pendaftaran.findUnique({
      where: { username: cleanUsername },
    });
    if (existingPendaftaran) {
      return NextResponse.json(
        { error: "Username sudah digunakan, silakan pilih username lain" },
        { status: 400 },
      );
    }
    const existingUser = await prisma.user.findUnique({
      where: { username: cleanUsername },
    });
    if (existingUser) {
      return NextResponse.json(
        { error: "Username sudah digunakan, silakan pilih username lain" },
        { status: 400 },
      );
    }

    // Ambil harga dan nama program + periode (khusus program reguler)
    const program = await prisma.program.findUnique({
      where: { id: programId },
    });
    if (!program || !program.statusAktif) {
      return NextResponse.json({ error: "Program tidak ditemukan atau tidak aktif" }, { status: 404 });
    }

    let finalPeriodeId: string | null = null;
    let periodeNama = program.isPrivate
      ? `Program Private (Durasi ${program.durasiHari || 30} hari)`
      : "-";

    if (!program.isPrivate) {
      if (!periodeId) {
        return NextResponse.json(
          { error: "Periode pendaftaran wajib dipilih untuk program reguler" },
          { status: 400 },
        );
      }
      const periode = await prisma.periode.findUnique({
        where: { id: periodeId },
      });
      if (!periode) {
        return NextResponse.json({ error: "Periode tidak ditemukan" }, { status: 404 });
      }
      finalPeriodeId = periode.id;
      periodeNama = periode.nama;
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 10);

    // Generate random 3-digit kode unik (100 - 999)
    const kodeUnik = Math.floor(100 + Math.random() * 900);
    const totalBiaya = program.harga + kodeUnik;

    const cleanBuktiUrl =
      typeof buktiTransferUrl === "string" && buktiTransferUrl.trim()
        ? buktiTransferUrl.trim()
        : null;

    // Pastikan role Santri ada
    let santriRole = await prisma.role.findUnique({ where: { name: "Santri" } });
    if (!santriRole) {
      santriRole = await prisma.role.create({ data: { name: "Santri" } });
    }

    // Transaksi: buat User + Pendaftaran (status MENUNGGU, buktiTransferUrl opsional untuk Tahap 2) + Santri (nonaktif)
    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          username: cleanUsername,
          namaLengkap: cleanNama,
          password: passwordHash,
          roleId: santriRole!.id,
        },
      });

      const pendaftaran = await tx.pendaftaran.create({
        data: {
          namaLengkap: cleanNama,
          jenisKelamin,
          tempatLahir,
          tanggalLahir: new Date(tanggalLahir),
          noWa: noWaNormalized,
          email,
          provinsiId,
          kotaId,
          kecamatanId,
          detailAlamat,
          periodeId: finalPeriodeId,
          programId,
          status: "MENUNGGU",
          kodeUnik,
          totalBiaya,
          username: cleanUsername,
          passwordHash,
          buktiTransferUrl: cleanBuktiUrl,
          isDaftarUlang: false,
          userId: user.id,
        },
        include: {
          program: {
            select: {
              id: true,
              nama: true,
              harga: true,
              isPrivate: true,
              durasiHari: true,
              durasiBulan: true,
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

      const santri = await tx.santri.create({
        data: {
          userId: user.id,
          pendaftaranId: pendaftaran.id,
          isActive: false, // Nonaktif sampai admin ACC
        },
      });

      return { pendaftaran, user, santri };
    });

    const uploadToken = createBuktiUploadToken(result.pendaftaran.id, result.user.id);

    // Kirim WA otomatis (jangan gagalkan pendaftaran jika WA gagal)
    try {
      const pesan = formatPesanPendaftaran(
        cleanNama,
        program.nama,
        periodeNama,
        totalBiaya,
        kodeUnik,
        cleanUsername,
      );
      await sendWa(noWaNormalized, pesan);
    } catch (waError) {
      console.error("Gagal kirim WA:", waError);
    }

    return NextResponse.json({
      success: true,
      data: result.pendaftaran,
      periodeNama,
      uploadToken,
      message:
        "Akun dan data diri berhasil disimpan. Silakan lanjutkan ke tahap pembayaran dan upload bukti transfer.",
    });
  } catch (error: unknown) {
    console.error("Error pendaftaran: ", error);
    if ((error as { code?: string })?.code === "P2002") {
      return NextResponse.json(
        { error: "Username sudah digunakan, silakan pilih username lain" },
        { status: 400 },
      );
    }
    return NextResponse.json(
      { error: "Terjadi kesalahan sistem saat mendaftar" },
      { status: 500 },
    );
  }
}
