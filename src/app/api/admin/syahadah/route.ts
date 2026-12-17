import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  mergeOnlineLayout,
  normalizeSyahadahMetaForSave,
  resolveSyahadahMeta,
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
  const resolvedMeta = resolveSyahadahMeta(tpl, globalTpl);
  return NextResponse.json({
    programs,
    periodes,
    template: {
      programKey,
      backgroundUrl: resolvedMeta.backgroundUrl,
      fieldPositions: mergeOnlineLayout(
        (src?.fieldPositions as Partial<Record<string, Partial<OnlineElementOffset>>> | null) ||
          null,
      ),
      tanggalTerbit:
        tpl?.tanggalTerbit ?? globalTpl?.tanggalTerbit ?? "٣٠ ديسمبر ٢٠٢٦",
      terbitAktif: tpl?.terbitAktif ?? globalTpl?.terbitAktif ?? false,
      wajibAngket: tpl?.wajibAngket ?? globalTpl?.wajibAngket ?? true,
      jabatanKiri: resolvedMeta.jabatanKiri,
      namaKiri: resolvedMeta.namaKiri,
      jabatanKanan: resolvedMeta.jabatanKanan,
      namaKanan: resolvedMeta.namaKanan,
      jabatanMudirIndo: resolvedMeta.jabatanMudirIndo,
      namaMudirIndo: resolvedMeta.namaMudirIndo,
      stempelUrl: resolvedMeta.stempelUrl,
      ttdKiriUrl: resolvedMeta.ttdKiriUrl,
      ttdKananUrl: resolvedMeta.ttdKananUrl,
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
  const fields = {
    backgroundUrl: normalizeSyahadahMetaForSave("backgroundUrl", body.backgroundUrl),
    fieldPositions: body.fieldPositions || null,
    tanggalTerbit: body.tanggalTerbit || null,
    terbitAktif: Boolean(body.terbitAktif),
    wajibAngket: body.wajibAngket !== false,
    jabatanKiri: normalizeSyahadahMetaForSave("jabatanKiri", body.jabatanKiri),
    namaKiri: normalizeSyahadahMetaForSave("namaKiri", body.namaKiri),
    jabatanKanan: normalizeSyahadahMetaForSave("jabatanKanan", body.jabatanKanan),
    namaKanan: normalizeSyahadahMetaForSave("namaKanan", body.namaKanan),
    jabatanMudirIndo: normalizeSyahadahMetaForSave(
      "jabatanMudirIndo",
      body.jabatanMudirIndo,
    ),
    namaMudirIndo: normalizeSyahadahMetaForSave("namaMudirIndo", body.namaMudirIndo),
    stempelUrl: normalizeSyahadahMetaForSave("stempelUrl", body.stempelUrl),
    ttdKiriUrl: normalizeSyahadahMetaForSave("ttdKiriUrl", body.ttdKiriUrl),
    ttdKananUrl: normalizeSyahadahMetaForSave("ttdKananUrl", body.ttdKananUrl),
  };

  const saved = await prisma.syahadahTemplate.upsert({
    where: { programKey },
    update: fields,
    create: { programKey, ...fields },
  });

  return NextResponse.json({ success: true, data: saved });
}
