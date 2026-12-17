import Link from "next/link";
import { prisma } from "@/lib/prisma";
import ExportExcelButton from "@/components/ExportExcelButton";
import EditKehadiran from "./EditKehadiran";
import RekapGlobalView, {
  type GlobalAbsensiEntry,
  type GlobalPengajarRekap,
  type GlobalPeriodeBucket,
} from "./RekapGlobalView";

export const dynamic = "force-dynamic";

function toWibDateKey(date: Date): string {
  return new Date(date).toLocaleDateString("en-CA", {
    timeZone: "Asia/Jakarta",
  });
}

function toUtcDateKey(date: Date): string {
  return new Date(date).toISOString().slice(0, 10);
}

function formatHariTanggalWib(date: Date): string {
  return new Date(date).toLocaleDateString("id-ID", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "Asia/Jakarta",
  });
}

function formatRentangPeriode(buka: Date, tutup: Date): string {
  const fmt = (d: Date) =>
    new Date(d).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
  return `${fmt(buka)} – ${fmt(tutup)}`;
}

type RawGlobalAbsen = {
  id: string;
  pengajarId: string;
  pengajar: {
    id: string;
    username: string;
    namaLengkap: string | null;
  };
  sesi: {
    id: string;
    judul: string;
    tanggal: Date;
    nomorSesi: number;
    program: {
      id: string;
      nama: string;
    };
  };
};

function buildPengajarRekaps(records: RawGlobalAbsen[]): GlobalPengajarRekap[] {
  const map = new Map<
    string,
    {
      pengajarId: string;
      nama: string;
      username: string;
      days: Set<string>;
      programCounts: Map<string, number>;
      entries: GlobalAbsensiEntry[];
    }
  >();

  for (const r of records) {
    const existing = map.get(r.pengajarId) ?? {
      pengajarId: r.pengajarId,
      nama: r.pengajar.namaLengkap?.trim() || r.pengajar.username,
      username: r.pengajar.username,
      days: new Set<string>(),
      programCounts: new Map<string, number>(),
      entries: [],
    };
    const dateKey = toWibDateKey(r.sesi.tanggal);
    existing.days.add(dateKey);
    const progNama = r.sesi.program.nama;
    existing.programCounts.set(progNama, (existing.programCounts.get(progNama) ?? 0) + 1);
    existing.entries.push({
      id: r.id,
      dateKey,
      hariTanggal: formatHariTanggalWib(r.sesi.tanggal),
      programNama: progNama,
      nomorSesi: r.sesi.nomorSesi,
      judul: r.sesi.judul,
    });
    map.set(r.pengajarId, existing);
  }

  return Array.from(map.values())
    .map((p) => {
      p.entries.sort((a, b) => {
        if (a.dateKey !== b.dateKey) return a.dateKey.localeCompare(b.dateKey);
        if (a.nomorSesi !== b.nomorSesi) return a.nomorSesi - b.nomorSesi;
        return a.programNama.localeCompare(b.programNama);
      });
      return {
        pengajarId: p.pengajarId,
        nama: p.nama,
        username: p.username,
        totalSesi: p.entries.length,
        totalHari: p.days.size,
        byProgram: Array.from(p.programCounts.entries())
          .map(([programNama, jumlah]) => ({ programNama, jumlah }))
          .sort((a, b) => b.jumlah - a.jumlah),
        entries: p.entries,
      };
    })
    .sort((a, b) => b.totalSesi - a.totalSesi || a.nama.localeCompare(b.nama));
}

export default async function RekapAbsensiPengajar({
  searchParams,
}: {
  searchParams: Promise<{ programId?: string; view?: string; periodeId?: string }>;
}) {
  const resolvedParams = await searchParams;
  const activeView = resolvedParams.view === "global" ? "global" : "program";

  if (activeView === "global") {
    const [periodes, allAbsensi] = await Promise.all([
      prisma.periode.findMany({
        orderBy: [{ tanggalBuka: "desc" }, { createdAt: "desc" }],
      }),
      prisma.absensiPengajar.findMany({
        include: {
          pengajar: { select: { id: true, username: true, namaLengkap: true } },
          sesi: {
            include: {
              program: { select: { id: true, nama: true } },
            },
          },
        },
        orderBy: [
          { sesi: { tanggal: "asc" } },
          { sesi: { nomorSesi: "asc" } },
        ],
      }),
    ]);

    const matchedIds = new Set<string>();
    const buckets: GlobalPeriodeBucket[] = periodes.map((periode) => {
      const startKey = toUtcDateKey(periode.tanggalBuka);
      const endKey = toUtcDateKey(periode.tanggalTutup);
      const inPeriode = allAbsensi.filter((a) => {
        const key = toWibDateKey(a.sesi.tanggal);
        const ok = key >= startKey && key <= endKey;
        if (ok) matchedIds.add(a.id);
        return ok;
      });
      const pengajars = buildPengajarRekaps(inPeriode);
      return {
        id: periode.id,
        nama: periode.nama,
        rentangLabel: formatRentangPeriode(periode.tanggalBuka, periode.tanggalTutup),
        statusAktif: periode.statusAktif,
        totalSesi: inPeriode.length,
        pengajars,
      };
    });

    const outsideRecords = allAbsensi.filter((a) => !matchedIds.has(a.id));
    if (outsideRecords.length > 0) {
      buckets.push({
        id: "__OUTSIDE__",
        nama: "Di Luar Rentang Periode",
        rentangLabel: "Sesi di luar tanggal buka–tutup periode terdaftar",
        statusAktif: false,
        totalSesi: outsideRecords.length,
        pengajars: buildPengajarRekaps(outsideRecords),
      });
    }

    const activePeriode = periodes.find((p) => p.statusAktif);
    const defaultPeriodeId =
      resolvedParams.periodeId &&
      (resolvedParams.periodeId === "ALL" ||
        buckets.some((b) => b.id === resolvedParams.periodeId))
        ? resolvedParams.periodeId
        : activePeriode?.id || buckets[0]?.id || "ALL";

    return (
      <div>
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6 border-b border-border pb-4">
          <div>
            <h1 className="text-2xl font-bold text-white mb-2">
              Rekap Absensi Pengajar
            </h1>
            <p className="text-gray-400">
              Rekap global kehadiran pengajar lintas semua program, dipisahkan berdasarkan masing-masing periode.
            </p>
          </div>

          <div className="inline-flex rounded-lg bg-black/40 p-1 border border-border shrink-0">
            <Link
              href="/admin/rekap-absensi-pengajar"
              className="px-4 py-2 rounded-md text-xs font-bold text-gray-400 hover:text-white transition"
            >
              Rekap Per Program
            </Link>
            <Link
              href="/admin/rekap-absensi-pengajar?view=global"
              className="px-4 py-2 rounded-md text-xs font-bold bg-primary text-white shadow transition"
            >
              Rekap Global
            </Link>
          </div>
        </div>

        <RekapGlobalView buckets={buckets} defaultPeriodeId={defaultPeriodeId} />
      </div>
    );
  }

  // --- VIEW DEFAULT: REKAP PER PROGRAM ---
  const programs = await prisma.program.findMany({
    where: { statusAktif: true },
    orderBy: { nama: "asc" },
  });

  const selectedProgramId =
    resolvedParams.programId || (programs.length > 0 ? programs[0].id : null);

  let sesiList: Array<{
    id: string;
    judul: string;
    tanggal: Date;
    nomorSesi: number;
    absensiPengajars: Array<{
      id: string;
      pengajarId: string;
      pengajar: { id: string; username: string };
    }>;
  }> = [];
  let pengajarList: { id: string; username: string }[] = [];
  let ringkasan: { username: string; jumlah: number }[] = [];

  if (selectedProgramId) {
    sesiList = await prisma.sesiAbsensi.findMany({
      where: { programId: selectedProgramId },
      include: {
        absensiPengajars: { include: { pengajar: true } },
      },
      orderBy: { tanggal: "desc" },
    });

    pengajarList = await prisma.user.findMany({
      where: { role: { name: "Pengajar" } },
      select: { id: true, username: true },
      orderBy: { username: "asc" },
    });

    const grouped = await prisma.absensiPengajar.groupBy({
      by: ["pengajarId"],
      where: { sesi: { programId: selectedProgramId } },
      _count: { _all: true },
    });
    const namaById = new Map(pengajarList.map((p) => [p.id, p.username]));
    ringkasan = grouped
      .map((g) => ({
        username: namaById.get(g.pengajarId) ?? g.pengajarId,
        jumlah: g._count._all,
      }))
      .sort((a, b) => b.jumlah - a.jumlah);
  }

  const exportData = sesiList.flatMap((sesi) =>
    sesi.absensiPengajars.map((item) => ({
      "Nama Pengajar": item.pengajar.username,
      "Nomor Sesi": sesi.nomorSesi,
      "Judul Sesi": sesi.judul,
      Tanggal: formatHariTanggalWib(sesi.tanggal),
    })),
  );

  return (
    <div>
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6 border-b border-border pb-4">
        <div>
          <h1 className="text-2xl font-bold text-white mb-2">
            Rekap Absensi Pengajar
          </h1>
          <p className="text-gray-400">
            Kehadiran pengajar tercatat otomatis saat menyimpan absensi santri. Admin dapat menandai hadir / menghapus di sini.
          </p>
        </div>

        <div className="inline-flex rounded-lg bg-black/40 p-1 border border-border shrink-0">
          <Link
            href="/admin/rekap-absensi-pengajar"
            className="px-4 py-2 rounded-md text-xs font-bold bg-primary text-white shadow transition"
          >
            Rekap Per Program
          </Link>
          <Link
            href="/admin/rekap-absensi-pengajar?view=global"
            className="px-4 py-2 rounded-md text-xs font-bold text-gray-400 hover:text-white transition"
          >
            Rekap Global
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 items-center justify-end mb-6">
        <form className="flex gap-2">
          <select
            name="programId"
            defaultValue={selectedProgramId || ""}
            className="form-control max-w-sm w-full"
          >
            {programs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nama}
              </option>
            ))}
          </select>
          <button type="submit" className="btn btn-primary">
            Filter
          </button>
        </form>
        <ExportExcelButton
          data={exportData}
          filename="Rekap_Absensi_Pengajar"
          sheetName="Pengajar_Absensi"
        />
      </div>

      {selectedProgramId && ringkasan.length > 0 && (
        <div className="card mb-6">
          <h2 className="font-bold text-white mb-3">
            Jumlah Kehadiran per Pengajar (program ini)
          </h2>
          <div className="flex flex-wrap gap-2">
            {ringkasan.map((r) => (
              <span
                key={r.username}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold bg-primary/20 text-primary border border-primary/20"
              >
                {r.username} <span className="font-black">{r.jumlah} sesi</span>
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-6">
        {sesiList.length === 0 ? (
          <div className="card text-center text-gray-500">
            Belum ada sesi di program ini.
          </div>
        ) : (
          sesiList.map((sesi) => (
            <div key={sesi.id} className="card bg-surface/50">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-4 pb-3 border-b border-border">
                <div>
                  <h2 className="text-lg font-bold text-white flex items-center gap-2">
                    <span className="bg-primary/20 text-primary px-2 py-1 rounded text-sm">
                      Sesi {sesi.nomorSesi}
                    </span>
                    {sesi.judul}
                  </h2>
                  <p className="text-gray-400 mt-1 text-sm">
                    {formatHariTanggalWib(sesi.tanggal)}
                  </p>
                </div>
              </div>
              <EditKehadiran
                sesiId={sesi.id}
                pengajars={pengajarList}
                hadir={sesi.absensiPengajars.map((a) => ({
                  id: a.id,
                  pengajarId: a.pengajarId,
                  username: a.pengajar.username,
                }))}
              />
            </div>
          ))
        )}
      </div>
    </div>
  );
}
