"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function getPeriodes() {
  try {
    return await prisma.periode.findMany({
      include: {
        _count: {
          select: {
            pendaftarans: true,
            kelasList: true,
            annotations: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });
  } catch (error) {
    console.error(error);
    return [];
  }
}

export async function savePeriode(
  id: string | null,
  data: {
    nama: string;
    tanggalBuka: string;
    tanggalTutup: string;
    periodeAwalIndo?: string;
    periodeAkhirIndo?: string;
    periodeAwalArab?: string;
    periodeAkhirArab?: string;
    tglCetakIndo?: string;
    tglCetakArab?: string;
  },
) {
  try {
    const common = {
      nama: data.nama.trim(),
      tanggalBuka: new Date(data.tanggalBuka),
      tanggalTutup: new Date(data.tanggalTutup),
      periodeAwalIndo: data.periodeAwalIndo?.trim() || null,
      periodeAkhirIndo: data.periodeAkhirIndo?.trim() || null,
      periodeAwalArab: data.periodeAwalArab?.trim() || null,
      periodeAkhirArab: data.periodeAkhirArab?.trim() || null,
      tglCetakIndo: data.tglCetakIndo?.trim() || null,
      tglCetakArab: data.tglCetakArab?.trim() || null,
    };

    if (id) {
      await prisma.periode.update({ where: { id }, data: common });
    } else {
      // Tambah periode baru: SELALU nonaktif secara default agar tidak mengganggu periode berjalan
      await prisma.periode.create({
        data: {
          ...common,
          statusAktif: false,
          statusPendaftaran: false,
          angketAktif: false,
          syahadahAktif: false,
        },
      });
    }

    revalidatePath("/admin/periode");
    revalidatePath("/portal");
    return { success: true };
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Gagal menyimpan periode",
    };
  }
}

export async function getActivateBelajarImpact(id: string) {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const [target, currentActive, santriMasihBerlaku, santriKedaluwarsa, santriTarget] =
    await Promise.all([
      prisma.periode.findUnique({ where: { id }, select: { id: true, nama: true } }),
      prisma.periode.findMany({
        where: { statusAktif: true, id: { not: id } },
        select: { id: true, nama: true },
      }),
      // Santri Private yang tetap aman & aktif saat periode berganti
      prisma.santri.count({
        where: {
          isActive: true,
          pendaftaran: { program: { isPrivate: true }, status: "DITERIMA" },
          OR: [{ masaBerlaku: null }, { masaBerlaku: { gte: startOfToday } }],
        },
      }),
      // Santri reguler dari periode lain yang akan dinonaktifkan mengikuti pergantian periode
      prisma.santri.count({
        where: {
          isActive: true,
          pendaftaran: { program: { isPrivate: false }, periodeId: { not: id } },
        },
      }),
      prisma.pendaftaran.count({
        where: { periodeId: id, status: "DITERIMA", program: { isPrivate: false } },
      }),
    ]);

  return {
    targetNama: target?.nama || "-",
    currentActiveNames: currentActive.map((p) => p.nama),
    santriMasihBerlaku,
    santriKedaluwarsa,
    santriTarget,
  };
}

export async function setPeriodeBelajarAktif(id: string, aktif: boolean) {
  try {
    if (aktif) {
      await prisma.$transaction([
        prisma.periode.updateMany({
          where: { id: { not: id } },
          data: { statusAktif: false },
        }),
        prisma.periode.update({
          where: { id },
          data: { statusAktif: true },
        }),
        // Santri REGULER (non-private) keaktifannya mengikuti periode yang sedang aktif:
        // nonaktifkan semua santri reguler dari periode lain, santri PRIVATE tetap aman & aktif.
        prisma.santri.updateMany({
          where: {
            pendaftaran: { program: { isPrivate: false }, periodeId: { not: id } },
          },
          data: { isActive: false },
        }),
        // Aktifkan semua santri reguler yang sudah DITERIMA di periode ini
        prisma.santri.updateMany({
          where: {
            pendaftaran: { program: { isPrivate: false }, periodeId: id, status: "DITERIMA" },
          },
          data: { isActive: true },
        }),
      ]);
    } else {
      await prisma.$transaction([
        prisma.periode.update({
          where: { id },
          data: { statusAktif: false },
        }),
        prisma.santri.updateMany({
          where: {
            pendaftaran: { program: { isPrivate: false }, periodeId: id },
          },
          data: { isActive: false },
        }),
      ]);
    }

    revalidatePath("/admin/periode");
    revalidatePath("/admin/santri");
    revalidatePath("/portal");
    return { success: true };
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Gagal mengubah periode belajar",
    };
  }
}

export async function setPeriodePendaftaranAktif(id: string, aktif: boolean) {
  try {
    await prisma.periode.update({
      where: { id },
      data: { statusPendaftaran: aktif },
    });
    revalidatePath("/admin/periode");
    revalidatePath("/pendaftaran");
    revalidatePath("/portal");
    return { success: true };
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Gagal mengubah status pendaftaran",
    };
  }
}

export async function togglePeriodeAngket(id: string, angketAktif: boolean) {
  try {
    await prisma.periode.update({
      where: { id },
      data: { angketAktif },
    });
    revalidatePath("/admin/periode");
    revalidatePath("/admin/angket");
    revalidatePath("/portal");
    return { success: true };
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Gagal mengubah status angket",
    };
  }
}

export async function togglePeriodeSyahadah(id: string, syahadahAktif: boolean) {
  try {
    await prisma.periode.update({
      where: { id },
      data: { syahadahAktif },
    });
    revalidatePath("/admin/periode");
    revalidatePath("/admin/syahadah");
    revalidatePath("/portal");
    return { success: true };
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Gagal mengubah status syahadah",
    };
  }
}

export async function getDeletePeriodeImpact(id: string) {
  const row = await prisma.periode.findUnique({
    where: { id },
    include: {
      _count: {
        select: {
          pendaftarans: true,
          kelasList: true,
          annotations: true,
        },
      },
    },
  });
  return row;
}

export async function deletePeriode(id: string) {
  try {
    const row = await prisma.periode.findUnique({
      where: { id },
      include: {
        _count: {
          select: { pendaftarans: true, kelasList: true },
        },
      },
    });
    if (!row) return { success: false, error: "Periode tidak ditemukan" };

    if (row._count.pendaftarans > 0 || row._count.kelasList > 0) {
      return {
        success: false,
        error: `Periode "${row.nama}" tidak dapat dihapus karena masih memiliki ${row._count.pendaftarans} data pendaftar/santri dan ${row._count.kelasList} kelas. Nonaktifkan saja statusnya agar riwayat dan syahadah santri tetap aman.`,
      };
    }

    await prisma.periode.delete({ where: { id } });
    revalidatePath("/admin/periode");
    return { success: true };
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Gagal menghapus periode",
    };
  }
}
