import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalizeNoWa, sendWa, formatPesanPendaftaran } from "@/lib/whatsapp";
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

    // Validasi basic
    if (!namaLengkap || !programId || !username || !password) {
      return NextResponse.json({ error: "Data wajib belum lengkap (nama, program, username, password)" }, { status: 400 });
    }

    if (!buktiTransferUrl || typeof buktiTransferUrl !== "string" || !buktiTransferUrl.trim()) {
      return NextResponse.json({ error: "Bukti transfer wajib diunggah sebelum mengirim pendaftaran" }, { status: 400 });
    }

    if (password.length < 6) {
      return NextResponse.json({ error: "Password minimal 6 karakter" }, { status: 400 });
    }

    // Normalisasi nomor WA ke format 628xxx
    const noWaNormalized = normalizeNoWa(noWa || "");

    // Cek username unik (di Pendaftaran dan User)
    const existingPendaftaran = await prisma.pendaftaran.findUnique({
      where: { username }
    });
    if (existingPendaftaran) {
      return NextResponse.json({ error: "Username sudah digunakan, silakan pilih username lain" }, { status: 400 });
    }
    const existingUser = await prisma.user.findUnique({
      where: { username }
    });
    if (existingUser) {
      return NextResponse.json({ error: "Username sudah digunakan, silakan pilih username lain" }, { status: 400 });
    }

    // Ambil harga dan nama program + periode (khusus program reguler)
    const program = await prisma.program.findUnique({
      where: { id: programId }
    });
    if (!program) {
      return NextResponse.json({ error: "Program tidak ditemukan" }, { status: 404 });
    }

    let finalPeriodeId: string | null = null;
    let periodeNama = program.isPrivate
      ? `Program Private (Durasi ${program.durasiHari || 30} hari)`
      : "-";

    if (!program.isPrivate) {
      if (!periodeId) {
        return NextResponse.json({ error: "Periode pendaftaran wajib dipilih untuk program reguler" }, { status: 400 });
      }
      const periode = await prisma.periode.findUnique({
        where: { id: periodeId }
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

    // Pastikan role Santri ada
    let santriRole = await prisma.role.findUnique({ where: { name: 'Santri' } });
    if (!santriRole) {
      santriRole = await prisma.role.create({ data: { name: 'Santri' } });
    }

    // Transaksi: buat User + Pendaftaran (terhubung ke userId) + Santri (nonaktif, menunggu ACC)
    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          username,
          namaLengkap,
          password: passwordHash,
          roleId: santriRole!.id
        }
      });

      const pendaftaran = await tx.pendaftaran.create({
        data: {
          namaLengkap,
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
          username,
          passwordHash,
          buktiTransferUrl: buktiTransferUrl.trim(),
          isDaftarUlang: false,
          userId: user.id,
        }
      });

      const santri = await tx.santri.create({
        data: {
          userId: user.id,
          pendaftaranId: pendaftaran.id,
          isActive: false, // Nonaktif sampai admin ACC
        }
      });

      return { pendaftaran, user, santri };
    });

    // Kirim WA otomatis (jangan gagalkan pendaftaran jika WA gagal)
    try {
      const pesan = formatPesanPendaftaran(
        namaLengkap,
        program.nama,
        periodeNama,
        totalBiaya,
        kodeUnik,
        username
      );
      await sendWa(noWaNormalized, pesan);
    } catch (waError) {
      console.error("Gagal kirim WA:", waError);
    }

    return NextResponse.json({
      success: true,
      data: result.pendaftaran,
      message: "Pendaftaran berhasil. Silakan login untuk melihat info pembayaran."
    });

  } catch (error: unknown) {
    console.error("Error pendaftaran: ", error);
    if ((error as { code?: string })?.code === "P2002") {
      return NextResponse.json({ error: "Username sudah digunakan, silakan pilih username lain" }, { status: 400 });
    }
    return NextResponse.json({ error: "Terjadi kesalahan sistem saat mendaftar" }, { status: 500 });
  }
}
