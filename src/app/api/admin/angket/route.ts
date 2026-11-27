import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { Prisma } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

async function requireAdmin() {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role === "Santri") return null;
  return session;
}

export async function GET() {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [pertanyaanList, responList, periodes] = await Promise.all([
    prisma.angketPertanyaan.findMany({
      orderBy: [{ urutan: "asc" }, { createdAt: "asc" }],
    }),
    prisma.angketRespon.findMany({
      include: {
        pendaftaran: {
          include: {
            program: { select: { nama: true } },
            periode: { select: { nama: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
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
  ]);

  return NextResponse.json({ pertanyaanList, responList, periodes });
}

export async function POST(req: NextRequest) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const { judul, deskripsi, tipe, opsi, wajib, aktif } = body;

  if (!judul || !String(judul).trim()) {
    return NextResponse.json(
      { error: "Judul pertanyaan wajib diisi" },
      { status: 400 },
    );
  }

  const last = await prisma.angketPertanyaan.findFirst({
    orderBy: { urutan: "desc" },
    select: { urutan: true },
  });

  const created = await prisma.angketPertanyaan.create({
    data: {
      judul: String(judul).trim(),
      deskripsi: deskripsi ? String(deskripsi).trim() : null,
      tipe: String(tipe || "SHORT_TEXT"),
      opsi: Array.isArray(opsi)
        ? opsi.map((x) => String(x).trim()).filter(Boolean)
        : Prisma.DbNull,
      wajib: wajib !== false,
      aktif: aktif !== false,
      urutan: (last?.urutan ?? 0) + 1,
    },
  });

  return NextResponse.json({ success: true, data: created });
}

export async function PUT(req: NextRequest) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();

  // Mode toggle angketAktif per periode langsung dari halaman Admin Angket
  if (body.togglePeriodeId) {
    const updatedPeriode = await prisma.periode.update({
      where: { id: String(body.togglePeriodeId) },
      data: { angketAktif: Boolean(body.angketAktif) },
    });
    return NextResponse.json({ success: true, periode: updatedPeriode });
  }

  // Mode reorder batch: { reorder: [{ id, urutan }] }
  if (Array.isArray(body.reorder)) {
    await prisma.$transaction(
      body.reorder.map((item: { id: string; urutan: number }) =>
        prisma.angketPertanyaan.update({
          where: { id: item.id },
          data: { urutan: Number(item.urutan) || 0 },
        }),
      ),
    );
    return NextResponse.json({ success: true });
  }

  const { id, judul, deskripsi, tipe, opsi, wajib, aktif, urutan } = body;
  if (!id) {
    return NextResponse.json({ error: "ID wajib diisi" }, { status: 400 });
  }

  const updated = await prisma.angketPertanyaan.update({
    where: { id },
    data: {
      ...(judul !== undefined ? { judul: String(judul).trim() } : {}),
      ...(deskripsi !== undefined
        ? { deskripsi: deskripsi ? String(deskripsi).trim() : null }
        : {}),
      ...(tipe !== undefined ? { tipe: String(tipe) } : {}),
      ...(opsi !== undefined
        ? {
            opsi: Array.isArray(opsi)
              ? opsi.map((x) => String(x).trim()).filter(Boolean)
              : Prisma.DbNull,
          }
        : {}),
      ...(wajib !== undefined ? { wajib: Boolean(wajib) } : {}),
      ...(aktif !== undefined ? { aktif: Boolean(aktif) } : {}),
      ...(urutan !== undefined ? { urutan: Number(urutan) || 0 } : {}),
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

  await prisma.angketPertanyaan.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
