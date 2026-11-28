"use server";
import { prisma } from "@/lib/prisma";

import { revalidatePath } from "next/cache";


export async function getSesiByProgram(programId: string) {
  try {
    const todayStr = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD
    const startOfDay = new Date(`${todayStr}T00:00:00.000Z`);
    const endOfDay = new Date(`${todayStr}T23:59:59.999Z`);

    const sessions = await prisma.sesiAbsensi.findMany({
      where: { 
        programId,
        tanggal: {
          gte: startOfDay,
          lte: endOfDay
        }
      },
      include: {
        absensiSantris: true,
        absensiPengajars: {
          include: { pengajar: true }
        }
      },
      orderBy: { tanggal: "asc" }
    });

    if (sessions.length === 0) {
      const today = new Date();
      const dateReadable = today.toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
      
      await prisma.sesiAbsensi.createMany({
        data: [
          {
            judul: `Absen ${dateReadable} — Sesi 1`,
            tanggal: today,
            programId: programId,
            nomorSesi: 1
          },
          {
            judul: `Absen ${dateReadable} — Sesi 2`,
            tanggal: today,
            programId: programId,
            nomorSesi: 2
          }
        ]
      });

      return await prisma.sesiAbsensi.findMany({
        where: { 
          programId,
          tanggal: {
            gte: startOfDay,
            lte: endOfDay
          }
        },
        include: {
          absensiSantris: true,
          absensiPengajars: {
            include: { pengajar: true }
          }
        },
        orderBy: { tanggal: "asc" }
      });
    }

    return sessions;
  } catch (error) {
    return [];
  }
}

export async function getSantriByProgram(programId: string) {
  const program = await prisma.program.findUnique({
    where: { id: programId },
    select: { id: true, isPrivate: true, durasiHari: true, minPertemuan: true },
  });

  if (program?.isPrivate) {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const list = await prisma.santri.findMany({
      where: {
        isActive: true,
        pendaftaran: { programId, status: "DITERIMA" },
        OR: [{ masaBerlaku: null }, { masaBerlaku: { gte: startOfToday } }],
      },
      include: {
        pendaftaran: {
          include: { program: true },
        },
        absensiSantri: {
          where: {
            status: "HADIR",
            sesi: { programId },
          },
          include: {
            sesi: { select: { tanggal: true } },
          },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    return list.map((s) => {
      const refStart = s.pendaftaran.tanggalMulai || s.pendaftaran.createdAt;
      const startDay = new Date(
        refStart.getFullYear(),
        refStart.getMonth(),
        refStart.getDate(),
      );
      const hadirCount = s.absensiSantri.filter(
        (a) => new Date(a.sesi.tanggal) >= startDay,
      ).length;
      return {
        ...s,
        hadirCount,
      };
    });
  }

  // Reguler: santri DITERIMA dari periode belajar yang sedang aktif
  const list = await prisma.santri.findMany({
    where: {
      pendaftaran: { programId, status: "DITERIMA", periode: { statusAktif: true } },
    },
    include: {
      pendaftaran: {
        include: { program: true },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  return list.map((s) => ({ ...s, hadirCount: 0 }));
}

export async function createSesi(data: { programId: string }) {
  try {
    const todayStr = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD local timezone
    const startOfDay = new Date(`${todayStr}T00:00:00.000Z`);
    const endOfDay = new Date(`${todayStr}T23:59:59.999Z`);

    const sesiCount = await prisma.sesiAbsensi.count({
      where: {
        programId: data.programId,
        tanggal: {
          gte: startOfDay,
          lte: endOfDay
        }
      }
    });

    const nomorSesi = sesiCount + 1;
    const today = new Date();
    const dateReadable = today.toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    const judul = `Absen ${dateReadable} — Sesi ${nomorSesi}`;

    await prisma.sesiAbsensi.create({
      data: {
        judul: judul,
        tanggal: today,
        programId: data.programId,
        nomorSesi: nomorSesi
      }
    });
    revalidatePath("/admin/absensi");
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// Simpan absen santri; pengajar yang menyimpan otomatis tercatat hadir
// di sesi itu (tanpa upload bukti) — satu transaksi, gagal semua bila gagal.
// Khusus Program Private: saat santri pertama kali diabsen HADIR, durasi hari otomatis mulai berjalan.
export async function saveAbsenSantri(sesiId: string, absens: { santriId: string, status: string }[], pengajarId?: string) {
  try {
    const sesi = await prisma.sesiAbsensi.findUnique({
      where: { id: sesiId },
      include: { program: true },
    });
    if (!sesi) {
      return { success: false, error: "Sesi absensi tidak ditemukan" };
    }

    const startedNames: string[] = [];
    const durasiHari = Math.max(1, sesi.program.durasiHari || 30);

    await prisma.$transaction(async (tx) => {
      for (const a of absens) {
        await tx.absensiSantri.upsert({
          where: { sesiId_santriId: { sesiId, santriId: a.santriId } },
          update: { status: a.status },
          create: { sesiId, santriId: a.santriId, status: a.status },
        });
      }

      if (pengajarId) {
        await tx.absensiPengajar.upsert({
          where: { sesiId_pengajarId: { sesiId, pengajarId } },
          update: {},
          create: { sesiId, pengajarId },
        });
      }

      // Auto-start durasi berjalan untuk santri Program Private saat pertama kali diabsen HADIR
      if (sesi.program.isPrivate) {
        const hadirSantriIds = absens
          .filter((a) => a.status === "HADIR")
          .map((a) => a.santriId);

        if (hadirSantriIds.length > 0) {
          const candidates = await tx.santri.findMany({
            where: {
              id: { in: hadirSantriIds },
              pendaftaran: {
                programId: sesi.programId,
                tanggalMulai: null,
              },
            },
            include: { pendaftaran: true },
          });

          for (const s of candidates) {
            const tanggalMulai = new Date(sesi.tanggal);
            const tanggalSelesai = new Date(tanggalMulai);
            tanggalSelesai.setDate(tanggalSelesai.getDate() + durasiHari);

            await tx.pendaftaran.update({
              where: { id: s.pendaftaranId },
              data: {
                tanggalMulai,
                tanggalSelesai,
              },
            });

            await tx.santri.update({
              where: { id: s.id },
              data: {
                isActive: true,
                masaBerlaku: tanggalSelesai,
              },
            });

            startedNames.push(s.pendaftaran.namaLengkap);
          }
        }
      }
    });

    if (startedNames.length > 0) {
      revalidatePath("/admin/santri");
      revalidatePath("/portal");
    }

    return { success: true, startedNames, durasiHari };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// Catat pengajar hadir di sebuah sesi (dipakai rekap admin untuk koreksi).
export async function saveAbsenPengajar(sesiId: string, pengajarId: string) {
  try {
    await prisma.absensiPengajar.upsert({
      where: { sesiId_pengajarId: { sesiId, pengajarId } },
      update: {},
      create: { sesiId, pengajarId }
    });
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
