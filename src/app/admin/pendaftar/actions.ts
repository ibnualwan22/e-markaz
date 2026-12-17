"use server";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";

export async function getPendaftaran(periodeId?: string) {
  try {
    let whereClause: Record<string, unknown> | undefined = undefined;

    if (periodeId === "__PRIVATE__") {
      whereClause = { program: { isPrivate: true } };
    } else if (periodeId === "__ACTIVE_PLUS_PRIVATE__" || periodeId === undefined) {
      const active = await prisma.periode.findFirst({
        where: { statusAktif: true },
        orderBy: { createdAt: "desc" },
      });
      if (active) {
        whereClause = {
          OR: [{ periodeId: active.id }, { program: { isPrivate: true } }],
        };
      }
    } else if (periodeId) {
      whereClause = { periodeId };
    }

    return await prisma.pendaftaran.findMany({
      where: whereClause,
      include: {
        periode: true,
        program: true,
        user: { select: { id: true, username: true } },
      },
      orderBy: { createdAt: "desc" },
    });
  } catch (error) {
    console.error(error);
    return [];
  }
}

export async function getAllPeriode() {
  try {
    return await prisma.periode.findMany({
      orderBy: { createdAt: "desc" },
    });
  } catch {
    return [];
  }
}

function generateUsername(nama: string, id: string) {
  const clean = nama.toLowerCase().replace(/[^a-z0-9]/g, "");
  return `${clean.substring(0, 6)}_${id.substring(id.length - 4)}`;
}

function generatePassword() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

export async function accPendaftaran(id: string) {
  try {
    const pendaftar = await prisma.pendaftaran.findUnique({
      where: { id },
      include: {
        program: true,
        periode: true,
        santri: { include: { user: true } },
        user: { include: { santri: true } },
      },
    });
    if (!pendaftar || pendaftar.status !== "MENUNGGU") {
      throw new Error("Data tidak valid atau sudah diproses");
    }

    const isPrivate = Boolean(pendaftar.program?.isPrivate);
    const durasiHari = Math.max(1, pendaftar.program?.durasiHari || 30);
    // Santri non-private mengikuti statusAktif periodenya; santri private langsung aktif menunggu absen ke-1
    const targetIsActive = isPrivate ? true : Boolean(pendaftar.periode?.statusAktif);
    let username = "";
    let plainPassword: string | null = null;
    let isDaftarUlangFlow = false;

    await prisma.$transaction(async (tx) => {
      await tx.pendaftaran.update({
        where: { id },
        data: {
          status: "DITERIMA",
          // Untuk program private, tanggalMulai & tanggalSelesai dimulai otomatis saat pertama kali diabsen HADIR
          ...(isPrivate ? { tanggalMulai: null, tanggalSelesai: null } : {}),
        },
      });

      // Kasus 1: Daftar Ulang / Lanjut Periode (akun User + Santri sudah ada!)
      if (pendaftar.isDaftarUlang && pendaftar.user?.santri) {
        isDaftarUlangFlow = true;
        username = pendaftar.user.username;
        const existingSantri = pendaftar.user.santri;

        // Pastikan pendaftaran lama tetap terikat ke userId agar riwayat, angket & syahadah lama tidak hilang
        if (existingSantri.pendaftaranId && existingSantri.pendaftaranId !== pendaftar.id) {
          await tx.pendaftaran.updateMany({
            where: { id: existingSantri.pendaftaranId, userId: null },
            data: { userId: pendaftar.user.id },
          });
        }

        await tx.santri.update({
          where: { id: existingSantri.id },
          data: {
            pendaftaranId: pendaftar.id,
            isActive: targetIsActive,
            masaBerlaku: null,
          },
        });
        return;
      }

      // Kasus 2: Pendaftaran Santri Baru (User & Santri sudah dibuat nonaktif saat mendaftar)
      if (pendaftar.santri && pendaftar.santri.user) {
        username = pendaftar.santri.user.username;
        await tx.santri.update({
          where: { id: pendaftar.santri.id },
          data: { isActive: targetIsActive, masaBerlaku: null },
        });
        if (!pendaftar.userId) {
          await tx.pendaftaran.update({
            where: { id },
            data: { userId: pendaftar.santri.user.id },
          });
        }
        return;
      }

      // Kasus 3: Fallback data lama sebelum auto-create user
      if (pendaftar.username && pendaftar.passwordHash) {
        username = pendaftar.username;
      } else {
        username = generateUsername(pendaftar.namaLengkap, id);
        plainPassword = generatePassword();
      }
      const hashedPassword =
        pendaftar.passwordHash || (await bcrypt.hash(plainPassword!, 10));

      let santriRole = await tx.role.findUnique({ where: { name: "Santri" } });
      if (!santriRole) {
        santriRole = await tx.role.create({ data: { name: "Santri" } });
      }

      let user = await tx.user.findUnique({ where: { username } });
      if (!user) {
        user = await tx.user.create({
          data: {
            username,
            namaLengkap: pendaftar.namaLengkap,
            password: hashedPassword,
            roleId: santriRole.id,
          },
        });
      }

      const existingSantri = await tx.santri.findUnique({
        where: { userId: user.id },
      });

      if (existingSantri) {
        if (existingSantri.pendaftaranId && existingSantri.pendaftaranId !== id) {
          await tx.pendaftaran.updateMany({
            where: { id: existingSantri.pendaftaranId, userId: null },
            data: { userId: user.id },
          });
        }
        await tx.santri.update({
          where: { id: existingSantri.id },
          data: { pendaftaranId: id, isActive: targetIsActive, masaBerlaku: null },
        });
      } else {
        await tx.santri.create({
          data: {
            userId: user.id,
            pendaftaranId: id,
            isActive: targetIsActive,
            masaBerlaku: null,
          },
        });
      }

      await tx.pendaftaran.update({
        where: { id },
        data: { userId: user.id },
      });
    });

    revalidatePath("/admin/pendaftar");
    revalidatePath("/admin/santri");
    revalidatePath("/portal");

    const privateNote = isPrivate
      ? `Durasi ${durasiHari} hari akan mulai berjalan otomatis saat pertama kali diabsen HADIR.`
      : undefined;

    if (isDaftarUlangFlow) {
      return {
        success: true,
        isDaftarUlang: true,
        isPrivate,
        privateNote,
        credentials: {
          username,
          password: isPrivate
            ? "(akun santri aktif — durasi mulai saat absen pertama)"
            : "(akun santri aktif — masa berlaku diperpanjang)",
        },
      };
    }
    if (plainPassword) {
      return {
        success: true,
        isPrivate,
        privateNote,
        credentials: { username, password: plainPassword },
      };
    }
    return {
      success: true,
      isPrivate,
      privateNote,
      credentials: { username, password: "(sesuai yang didaftarkan)" },
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Gagal memverifikasi",
    };
  }
}

export async function rejectPendaftaran(id: string) {
  try {
    await prisma.pendaftaran.update({
      where: { id },
      data: { status: "DITOLAK" },
    });
    revalidatePath("/admin/pendaftar");
    revalidatePath("/portal");
    return { success: true };
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Gagal menolak",
    };
  }
}
