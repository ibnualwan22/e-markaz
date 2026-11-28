"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function getPrograms() {
  try {
    return await prisma.program.findMany({
      orderBy: { createdAt: "desc" },
    });
  } catch (error) {
    console.error(error);
    return [];
  }
}

export async function saveProgram(
  id: string | null,
  data: {
    nama: string;
    namaArab?: string;
    harga: number;
    deskripsi: string;
    durasiBulan: number;
    isPrivate?: boolean;
    durasiHari?: number | null;
    minPertemuan?: number | null;
    statusAktif: boolean;
  },
) {
  try {
    const isPrivate = Boolean(data.isPrivate);
    const payload = {
      nama: data.nama.trim(),
      namaArab: data.namaArab?.trim() || null,
      harga: data.harga,
      deskripsi: data.deskripsi,
      durasiBulan: isPrivate ? 1 : Math.max(1, Number(data.durasiBulan) || 1),
      isPrivate,
      durasiHari: isPrivate ? Math.max(1, Number(data.durasiHari) || 30) : null,
      minPertemuan: isPrivate ? Math.max(0, Number(data.minPertemuan) || 0) : null,
      statusAktif: data.statusAktif,
    };
    if (id) {
      await prisma.program.update({ where: { id }, data: payload });
    } else {
      await prisma.program.create({ data: payload });
    }
    revalidatePath("/admin/program");
    revalidatePath("/pendaftaran");
    revalidatePath("/");
    return { success: true };
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Gagal menyimpan program",
    };
  }
}

export async function deleteProgram(id: string) {
  try {
    await prisma.program.delete({ where: { id } });
    revalidatePath("/admin/program");
    return { success: true };
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Gagal menghapus program",
    };
  }
}

export async function toggleProgramStatus(id: string, statusAktif: boolean) {
  try {
    await prisma.program.update({ where: { id }, data: { statusAktif } });
    revalidatePath("/admin/program");
    return { success: true };
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Gagal update status",
    };
  }
}
