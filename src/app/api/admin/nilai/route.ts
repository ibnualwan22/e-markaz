import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

async function requireAdmin() {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role === "Santri") return null;
  return session;
}

export async function GET(req: NextRequest) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const requestedPeriodeId = searchParams.get("periodeId");
  const programId = searchParams.get("programId") || "";
  const kelasId = searchParams.get("kelasId") || "";

  const [periodes, programs] = await Promise.all([
    prisma.periode.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        nama: true,
        statusAktif: true,
        angketAktif: true,
        syahadahAktif: true,
      },
    }),
    prisma.program.findMany({
      where: { statusAktif: true },
      orderBy: { nama: "asc" },
      select: { id: true, nama: true },
    }),
  ]);

  const activePeriode = periodes.find((p) => p.statusAktif) || periodes[0] || null;
  const periodeId = requestedPeriodeId || activePeriode?.id || "";
  const isPrivateMode = periodeId === "__PRIVATE__";

  const [kelasList, rows] = periodeId
    ? await Promise.all([
        prisma.kelas.findMany({
          where: {
            periodeId: isPrivateMode ? null : periodeId,
            ...(programId ? { programId } : {}),
          },
          select: { id: true, nama: true, programId: true },
          orderBy: { nama: "asc" },
        }),
        prisma.pendaftaran.findMany({
          where: {
            ...(isPrivateMode
              ? { program: { isPrivate: true } }
              : { periodeId }),
            status: "DITERIMA",
            ...(programId ? { programId } : {}),
            ...(kelasId ? { kelasId } : {}),
          },
          select: {
            id: true,
            namaLengkap: true,
            nilaiAkumulatif: true,
            isMusyarokah: true,
            program: { select: { id: true, nama: true } },
            kelas: { select: { id: true, nama: true } },
            angketRespon: { select: { id: true } },
          },
          orderBy: [{ program: { nama: "asc" } }, { namaLengkap: "asc" }],
        }),
      ])
    : [[], []];

  return NextResponse.json({
    periodeId,
    periodes,
    programs,
    kelasList,
    rows,
  });
}

export async function PUT(req: NextRequest) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const updates = body.updates as Array<{
    id: string;
    nilaiAkumulatif: number | null;
    isMusyarokah: boolean;
  }>;

  if (!Array.isArray(updates) || updates.length === 0) {
    return NextResponse.json({ error: "Tidak ada data untuk disimpan" }, { status: 400 });
  }

  await prisma.$transaction(
    updates.map((u) => {
      const cleanVal =
        u.nilaiAkumulatif === null ||
        u.nilaiAkumulatif === undefined ||
        Number.isNaN(Number(u.nilaiAkumulatif))
          ? null
          : Math.max(0, Math.min(100, Number(u.nilaiAkumulatif)));
      return prisma.pendaftaran.update({
        where: { id: u.id },
        data: {
          nilaiAkumulatif: cleanVal,
          isMusyarokah: Boolean(u.isMusyarokah),
        },
      });
    }),
  );

  return NextResponse.json({ success: true, count: updates.length });
}
