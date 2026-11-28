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

  const [periodes, programs, pengajars] = await Promise.all([
    prisma.periode.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        nama: true,
        statusAktif: true,
        statusPendaftaran: true,
      },
    }),
    prisma.program.findMany({
      where: { statusAktif: true },
      orderBy: { nama: "asc" },
      select: { id: true, nama: true },
    }),
    prisma.user.findMany({
      where: { role: { name: { not: "Santri" } } },
      orderBy: { namaLengkap: "asc" },
      select: {
        id: true,
        username: true,
        namaLengkap: true,
        role: { select: { name: true } },
      },
    }),
  ]);

  const activePeriode =
    periodes.find((p) => p.statusAktif) || periodes[0] || null;
  const periodeId = requestedPeriodeId || activePeriode?.id || "";
  const isPrivateMode = periodeId === "__PRIVATE__";

  const [kelasList, pendaftarans] = periodeId
    ? await Promise.all([
        prisma.kelas.findMany({
          where: { periodeId: isPrivateMode ? null : periodeId },
          include: {
            program: { select: { id: true, nama: true } },
            periode: { select: { id: true, nama: true } },
            pengajar: {
              select: { id: true, username: true, namaLengkap: true },
            },
            pendaftarans: {
              where: { status: "DITERIMA" },
              select: { id: true, namaLengkap: true, noWa: true },
              orderBy: { namaLengkap: "asc" },
            },
          },
          orderBy: [{ program: { nama: "asc" } }, { nama: "asc" }],
        }),
        prisma.pendaftaran.findMany({
          where: {
            ...(isPrivateMode
              ? { program: { isPrivate: true } }
              : { periodeId }),
            status: "DITERIMA",
          },
          select: {
            id: true,
            namaLengkap: true,
            noWa: true,
            programId: true,
            kelasId: true,
            program: { select: { nama: true } },
            kelas: { select: { id: true, nama: true } },
          },
          orderBy: { namaLengkap: "asc" },
        }),
      ])
    : [[], []];

  return NextResponse.json({
    periodeId,
    periodes,
    programs,
    pengajars,
    kelasList,
    pendaftarans,
  });
}

export async function POST(req: NextRequest) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const { nama, programId, periodeId, pengajarId, jadwal, zoomUrl } = body;

  if (!nama?.trim() || !programId || !periodeId) {
    return NextResponse.json(
      { error: "Nama kelas, program, dan periode wajib diisi" },
      { status: 400 },
    );
  }

  const created = await prisma.kelas.create({
    data: {
      nama: String(nama).trim(),
      programId,
      periodeId: periodeId === "__PRIVATE__" ? null : periodeId,
      pengajarId: pengajarId || null,
      jadwal: jadwal ? String(jadwal).trim() : null,
      zoomUrl: zoomUrl ? String(zoomUrl).trim() : null,
    },
  });

  return NextResponse.json({ success: true, data: created });
}

export async function PUT(req: NextRequest) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();

  // Mode alokasi santri ke kelas
  if (body.action === "assign") {
    const { kelasId, pendaftaranIds } = body as {
      kelasId?: string;
      pendaftaranIds?: string[];
    };
    if (!kelasId || !Array.isArray(pendaftaranIds)) {
      return NextResponse.json({ error: "Data alokasi tidak valid" }, { status: 400 });
    }

    await prisma.$transaction([
      // Lepas santri lama di kelas ini yang tidak dicentang lagi
      prisma.pendaftaran.updateMany({
        where: { kelasId, id: { notIn: pendaftaranIds } },
        data: { kelasId: null },
      }),
      // Masukkan santri yang dicentang ke kelas ini
      ...(pendaftaranIds.length > 0
        ? [
            prisma.pendaftaran.updateMany({
              where: { id: { in: pendaftaranIds } },
              data: { kelasId },
            }),
          ]
        : []),
    ]);

    return NextResponse.json({ success: true });
  }

  const { id, nama, programId, pengajarId, jadwal, zoomUrl } = body;
  if (!id || !nama?.trim()) {
    return NextResponse.json({ error: "ID dan nama kelas wajib diisi" }, { status: 400 });
  }

  const updated = await prisma.kelas.update({
    where: { id },
    data: {
      nama: String(nama).trim(),
      ...(programId ? { programId } : {}),
      pengajarId: pengajarId || null,
      jadwal: jadwal ? String(jadwal).trim() : null,
      zoomUrl: zoomUrl ? String(zoomUrl).trim() : null,
    },
  });

  return NextResponse.json({ success: true, data: updated });
}

export async function DELETE(req: NextRequest) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "ID wajib diisi" }, { status: 400 });
  }

  await prisma.kelas.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
