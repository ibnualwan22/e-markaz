"use server";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";

export async function getPendaftaran(periodeId?: string) {
  try {
    let filterPeriodeId = periodeId;
    if (periodeId === undefined) {
      const active = await prisma.periode.findFirst({
        where: { statusAktif: true },
        orderBy: { createdAt: "desc" },
      });
      if (active) filterPeriodeId = active.id;
    }

    return await prisma.pendaftaran.findMany({
      where: filterPeriodeId ? { periodeId: filterPeriodeId } : undefined,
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
        santri: { include: { user: true } },
        user: { include: { santri: true } },
      },
    });
    if (!pendaftar || pendaftar.status !== "MENUNGGU") {
      throw new Error("Data tidak valid atau sudah diproses");
    }

    const durasiBulan = Math.max(1, pendaftar.program?.durasiBulan || 1);
    let username = "";
    let plainPassword: string | null = null;
    let isDaftarUlangFlow = false;

    await prisma.$transaction(async (tx) => {
      await tx.pendaftaran.update({
        where: { id },
        data: { status: "DITERIMA" },
      });

      // Kasus 1: Daftar Ulang / Lanjut Periode (akun User + Santri sudah ada!)
      if (pendaftar.isDaftarUlang && pendaftar.user?.santri) {
        isDaftarUlangFlow = true;
        username = pendaftar.user.username;
        const existingSantri = pendaftar.user.santri;
        const now = new Date();
        const baseDate =
          existingSantri.masaBerlaku && new Date(existingSantri.masaBerlaku) > now
            ? new Date(existingSantri.masaBerlaku)
            : now;
        const masaBerlaku = new Date(baseDate);
        masaBerlaku.setMonth(masaBerlaku.getMonth() + durasiBulan);

        await tx.santri.update({
          where: { id: existingSantri.id },
          data: {
            pendaftaranId: pendaftar.id,
            isActive: true,
            masaBerlaku,
          },
        });
        return;
      }

      // Kasus 2: Pendaftaran Santri Baru (User & Santri sudah dibuat nonaktif saat mendaftar)
      if (pendaftar.santri && pendaftar.santri.user) {
        username = pendaftar.santri.user.username;
        const masaBerlaku = new Date();
        masaBerlaku.setMonth(masaBerlaku.getMonth() + durasiBulan);
        await tx.santri.update({
          where: { id: pendaftar.santri.id },
          data: { isActive: true, masaBerlaku },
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

      const masaBerlaku = new Date();
      masaBerlaku.setMonth(masaBerlaku.getMonth() + durasiBulan);

      const existingSantri = await tx.santri.findUnique({
        where: { userId: user.id },
      });

      if (existingSantri) {
        await tx.santri.update({
          where: { id: existingSantri.id },
          data: { pendaftaranId: id, isActive: true, masaBerlaku },
        });
      } else {
        await tx.santri.create({
          data: {
            userId: user.id,
            pendaftaranId: id,
            isActive: true,
            masaBerlaku,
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

    if (isDaftarUlangFlow) {
      return {
        success: true,
        isDaftarUlang: true,
        credentials: { username, password: "(akun santri aktif — masa berlaku diperpanjang)" },
      };
    }
    if (plainPassword) {
      return { success: true, credentials: { username, password: plainPassword } };
    }
    return {
      success: true,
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
