import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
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

  const [programs, periodes, tpl, globalTpl, allTemplates] = await Promise.all([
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
    prisma.syahadahTemplate.findMany({
      where: { programKey: { not: "GLOBAL" } },
      select: { programKey: true, fieldPositions: true },
    }),
  ]);

  const effectiveFieldPositions =
    (tpl?.fieldPositions as Partial<Record<string, Partial<OnlineElementOffset>>> | null) ??
    (globalTpl?.fieldPositions as Partial<Record<string, Partial<OnlineElementOffset>>> | null) ??
    null;
  const resolvedMeta = resolveSyahadahMeta(tpl, globalTpl);
  const customProgramKeys = allTemplates.map((t) => t.programKey);
  return NextResponse.json({
    programs,
    periodes,
    customProgramKeys,
    template: {
      programKey,
      backgroundUrl: resolvedMeta.backgroundUrl,
      fieldPositions: mergeOnlineLayout(effectiveFieldPositions),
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

  // Hapus override khusus program agar kembali mengikuti template GLOBAL
  if (body.resetProgramOverride && typeof body.programKey === "string" && body.programKey !== "GLOBAL") {
    await prisma.syahadahTemplate.deleteMany({
      where: { programKey: body.programKey },
    });
    revalidatePath("/portal");
    revalidatePath("/admin/syahadah");
    revalidatePath("/verifikasi", "layout");
    return NextResponse.json({ success: true, reset: true });
  }

  // Samakan semua program agar mengikuti layout GLOBAL (hapus override program lama)
  if (body.applyGlobalToAllPrograms) {
    await prisma.syahadahTemplate.deleteMany({
      where: { programKey: { not: "GLOBAL" } },
    });
    revalidatePath("/portal");
    revalidatePath("/admin/syahadah");
    revalidatePath("/verifikasi", "layout");
    return NextResponse.json({ success: true, appliedAll: true });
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

  // Jika admin menyimpan GLOBAL dengan opsi syncAll, hapus override lama agar semua program ikut layout baru
  if (programKey === "GLOBAL" && body.syncAllPrograms) {
    await prisma.syahadahTemplate.deleteMany({
      where: { programKey: { not: "GLOBAL" } },
    });
  }

  revalidatePath("/portal");
  revalidatePath("/admin/syahadah");
  revalidatePath("/verifikasi", "layout");

  return NextResponse.json({ success: true, data: saved });
}
