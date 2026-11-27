import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  DEFAULT_SYAHADAH_META,
  mergeOnlineLayout,
  type OnlineElementOffset,
} from "@/lib/syahadah-emarkaz";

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
  const programKey = searchParams.get("programKey") || "GLOBAL";

  const [programs, periodes, tpl, globalTpl] = await Promise.all([
    prisma.program.findMany({
      where: { statusAktif: true },
      select: { id: true, nama: true, namaArab: true },
      orderBy: { nama: "asc" },
    }),
    prisma.periode.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        nama: true,
        statusAktif: true,
        statusPendaftaran: true,
        angketAktif: true,
        syahadahAktif: true,
      },
    }),
    prisma.syahadahTemplate.findUnique({ where: { programKey } }),
    programKey !== "GLOBAL"
      ? prisma.syahadahTemplate.findUnique({ where: { programKey: "GLOBAL" } })
      : Promise.resolve(null),
  ]);

  const src = tpl || globalTpl;
  return NextResponse.json({
    programs,
    periodes,
    template: {
      programKey,
      backgroundUrl:
        tpl?.backgroundUrl ??
        globalTpl?.backgroundUrl ??
        DEFAULT_SYAHADAH_META.backgroundUrl,
      fieldPositions: mergeOnlineLayout(
        (src?.fieldPositions as Partial<Record<string, Partial<OnlineElementOffset>>> | null) ||
          null,
      ),
      tanggalTerbit:
        tpl?.tanggalTerbit ?? globalTpl?.tanggalTerbit ?? "٣٠ ديسمبر ٢٠٢٦",
      terbitAktif: tpl?.terbitAktif ?? globalTpl?.terbitAktif ?? false,
      wajibAngket: tpl?.wajibAngket ?? globalTpl?.wajibAngket ?? true,
      jabatanKiri:
        tpl?.jabatanKiri ??
        globalTpl?.jabatanKiri ??
        DEFAULT_SYAHADAH_META.jabatanKiri,
      namaKiri:
        tpl?.namaKiri ?? globalTpl?.namaKiri ?? DEFAULT_SYAHADAH_META.namaKiri,
      jabatanKanan:
        tpl?.jabatanKanan ??
        globalTpl?.jabatanKanan ??
        DEFAULT_SYAHADAH_META.jabatanKanan,
      namaKanan:
        tpl?.namaKanan ??
        globalTpl?.namaKanan ??
        DEFAULT_SYAHADAH_META.namaKanan,
      jabatanMudirIndo:
        tpl?.jabatanMudirIndo ??
        globalTpl?.jabatanMudirIndo ??
        DEFAULT_SYAHADAH_META.jabatanMudirIndo,
      namaMudirIndo:
        tpl?.namaMudirIndo ??
        globalTpl?.namaMudirIndo ??
        DEFAULT_SYAHADAH_META.namaMudirIndo,
      stempelUrl:
        tpl?.stempelUrl ??
        globalTpl?.stempelUrl ??
        DEFAULT_SYAHADAH_META.stempelUrl,
      ttdKiriUrl:
        tpl?.ttdKiriUrl ??
        globalTpl?.ttdKiriUrl ??
        DEFAULT_SYAHADAH_META.ttdKiriUrl,
      ttdKananUrl:
        tpl?.ttdKananUrl ??
        globalTpl?.ttdKananUrl ??
        DEFAULT_SYAHADAH_META.ttdKananUrl,
    },
  });
}

export async function PUT(req: NextRequest) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();

  // Quick toggle status angketAktif / syahadahAktif per periode
  if (body.togglePeriodeId) {
    const patch: { angketAktif?: boolean; syahadahAktif?: boolean } = {};
    if (body.angketAktif !== undefined) patch.angketAktif = Boolean(body.angketAktif);
    if (body.syahadahAktif !== undefined)
      patch.syahadahAktif = Boolean(body.syahadahAktif);
    const updated = await prisma.periode.update({
      where: { id: String(body.togglePeriodeId) },
      data: patch,
    });
    return NextResponse.json({ success: true, periode: updated });
  }

  const programKey = String(body.programKey || "GLOBAL");
  const rawBg = typeof body.backgroundUrl === "string" ? body.backgroundUrl.trim() : "";
  const normalizedBg =
    !rawBg || rawBg === DEFAULT_SYAHADAH_META.backgroundUrl ? null : rawBg;
  const fields = {
    backgroundUrl: normalizedBg,
    fieldPositions: body.fieldPositions || null,
    tanggalTerbit: body.tanggalTerbit || null,
    terbitAktif: Boolean(body.terbitAktif),
    wajibAngket: body.wajibAngket !== false,
    jabatanKiri: body.jabatanKiri || null,
    namaKiri: body.namaKiri || null,
    jabatanKanan: body.jabatanKanan || null,
    namaKanan: body.namaKanan || null,
    jabatanMudirIndo: body.jabatanMudirIndo || null,
    namaMudirIndo: body.namaMudirIndo || null,
    stempelUrl: body.stempelUrl || null,
    ttdKiriUrl: body.ttdKiriUrl || null,
    ttdKananUrl: body.ttdKananUrl || null,
  };

  const saved = await prisma.syahadahTemplate.upsert({
    where: { programKey },
    update: fields,
    create: { programKey, ...fields },
  });

  return NextResponse.json({ success: true, data: saved });
}
