import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import {
  FaGraduationCap,
  FaCalendarCheck,
  FaBook,
  FaWhatsapp,
  FaUserTimes,
} from "react-icons/fa";
import Link from "next/link";
import { getSantriDurationInfo } from "@/lib/santri-status";
import {
  DEFAULT_SYAHADAH_META,
  convertToArabicNumerals,
  mergeOnlineLayout,
  type AngketTipe,
  type OnlineElementOffset,
} from "@/lib/syahadah-emarkaz";
import PortalActionHub, {
  type PortalPendingDaftarUlang,
  type PortalPertanyaan,
  type PortalRiwayatItem,
  type PortalSyahadahItem,
} from "@/components/PortalActionHub";

export const dynamic = "force-dynamic";

function fallbackArabicDate(date: Date): string {
  const formatted = new Date(date).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  return convertToArabicNumerals(formatted);
}

export default async function PortalDashboard() {
  const session = await getServerSession(authOptions);

  const santriData = await prisma.santri.findUnique({
    where: { userId: session?.user?.id },
    include: {
      pendaftaran: {
        include: {
          program: true,
          periode: true,
          angketRespon: true,
          kelas: {
            include: {
              pengajar: { select: { namaLengkap: true, username: true } },
            },
          },
        },
      },
      absensiSantri: {
        include: { sesi: true },
      },
    },
  });

  if (!santriData) {
    return (
      <div className="card mx-auto max-w-xl p-8 text-center">
        <div className="mx-auto mb-4 w-fit rounded-full bg-primary/10 p-4 text-3xl text-primary">
          <FaUserTimes />
        </div>
        <h1 className="mb-2 text-2xl font-bold text-white">
          Data Santri Belum Tersedia
        </h1>
        <p className="mb-6 leading-relaxed text-gray-400">
          Akun Anda belum terhubung ke data pendaftaran, atau pendaftaran Anda masih diproses
          admin. Jika Anda sudah mendaftar dan membayar, silakan hubungi admin agar akun Anda
          segera diaktifkan.
        </p>
        <a
          href={`https://wa.me/628980837788?text=${encodeURIComponent("Assalamu'alaikum, akun portal santri saya belum menampilkan data pendaftaran. Mohon dibantu.")}`}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-primary inline-flex items-center gap-2"
        >
          <FaWhatsapp /> Hubungi Admin via WhatsApp
        </a>
        <p className="mt-4 text-sm text-gray-500">
          <Link href="/" className="text-primary hover:text-white">
            Kembali ke beranda
          </Link>
        </p>
      </div>
    );
  }

  const [
    totalSesi,
    totalMateri,
    openPendaftaranPeriodes,
    activePrograms,
    allUserPendaftarans,
    pertanyaanRows,
    syahadahTemplates,
  ] = await Promise.all([
    prisma.sesiAbsensi.count({
      where: { programId: santriData.pendaftaran.programId },
    }),
    prisma.materi.count({
      where: { programId: santriData.pendaftaran.programId, isPublished: true },
    }),
    // Hanya ambil periode yang dibuka pendaftarannya (statusPendaftaran: true)
    prisma.periode.findMany({
      where: { statusPendaftaran: true },
      select: { id: true, nama: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.program.findMany({
      where: { statusAktif: true },
      select: {
        id: true,
        nama: true,
        harga: true,
        deskripsi: true,
        durasiBulan: true,
        isPrivate: true,
        durasiHari: true,
        minPertemuan: true,
      },
      orderBy: { nama: "asc" },
    }),
    prisma.pendaftaran.findMany({
      where: {
        OR: [
          ...(session?.user?.id ? [{ userId: session.user.id }] : []),
          { id: santriData.pendaftaranId },
        ],
      },
      include: {
        program: true,
        periode: true,
        angketRespon: true,
        kelas: {
          include: {
            pengajar: { select: { namaLengkap: true, username: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.angketPertanyaan.findMany({
      where: { aktif: true },
      orderBy: [{ urutan: "asc" }, { createdAt: "asc" }],
    }),
    prisma.syahadahTemplate.findMany(),
  ]);

  const totalHadir = santriData.absensiSantri.filter(
    (a) => a.status === "HADIR",
  ).length;

  const durationInfo = getSantriDurationInfo({
    isActive: santriData.isActive,
    masaBerlaku: santriData.masaBerlaku,
    isPrivate: Boolean(santriData.pendaftaran.program.isPrivate),
    tanggalMulai: santriData.pendaftaran.tanggalMulai,
    periodeStatusAktif: santriData.pendaftaran.periode?.statusAktif,
    pendaftaranStatus: santriData.pendaftaran.status,
  });

  // Kecualikan periode yang SUDAH diikuti santri (DITERIMA / MENUNGGU)
  const enrolledPeriodeIds = new Set(
    allUserPendaftarans
      .filter((p) => (p.status === "DITERIMA" || p.status === "MENUNGGU") && p.periodeId)
      .map((p) => p.periodeId as string),
  );
  const availablePeriodes = openPendaftaranPeriodes.filter(
    (p) => !enrolledPeriodeIds.has(p.id),
  );

  // Pengajuan daftar ulang yang masih MENUNGGU verifikasi
  const pendingDuRow = allUserPendaftarans.find(
    (p) => p.isDaftarUlang && p.status === "MENUNGGU",
  );
  const pendingDaftarUlang: PortalPendingDaftarUlang | null = pendingDuRow
    ? {
        id: pendingDuRow.id,
        programNama: pendingDuRow.program.nama,
        periodeNama: pendingDuRow.program.isPrivate
          ? `Program Private (${pendingDuRow.program.durasiHari || 30} hari)`
          : pendingDuRow.periode?.nama || "-",
        buktiTransferUrl: pendingDuRow.buktiTransferUrl,
        totalBiaya: pendingDuRow.totalBiaya,
        kodeUnik: pendingDuRow.kodeUnik,
        createdAt: pendingDuRow.createdAt.toISOString(),
      }
    : null;

  // Susun daftar Syahadah untuk seluruh pendaftaran DITERIMA milik santri
  // Syahadah otomatis terbit (tanpa syarat toggle terbit manual):
  // - Reguler: saat angket periode dibuka & santri selesai isi angket
  // - Private: saat jumlah HADIR >= minPertemuan & santri selesai isi angket
  const tplMap = new Map(syahadahTemplates.map((t) => [t.programKey, t]));
  const globalTpl = tplMap.get("GLOBAL") ?? null;

  const syahadahItems: PortalSyahadahItem[] = allUserPendaftarans
    .filter((p) => p.status === "DITERIMA")
    .map((p) => {
      const progTpl = tplMap.get(p.programId) ?? null;
      const effectiveTpl = progTpl || globalTpl;
      const isPrivate = Boolean(p.program.isPrivate);
      const minPertemuan = p.program.minPertemuan ?? 0;

      const refStart = p.tanggalMulai || p.createdAt;
      const startDay = new Date(
        refStart.getFullYear(),
        refStart.getMonth(),
        refStart.getDate(),
      );
      const jumlahHadir = santriData.absensiSantri.filter(
        (a) =>
          a.status === "HADIR" &&
          a.sesi.programId === p.programId &&
          new Date(a.sesi.tanggal) >= startDay,
      ).length;

      const periodeNama = isPrivate
        ? `Program Private (${p.program.durasiHari || 30} hari)`
        : p.periode?.nama || "-";

      const periodeAwalArab = p.periode
        ? p.periode.periodeAwalArab || fallbackArabicDate(p.periode.tanggalBuka)
        : fallbackArabicDate(p.tanggalMulai || p.createdAt);
      const periodeAkhirArab = p.periode
        ? p.periode.periodeAkhirArab || fallbackArabicDate(p.periode.tanggalTutup)
        : fallbackArabicDate(p.tanggalSelesai || new Date());
      const tglCetakArab = p.periode
        ? p.periode.tglCetakArab ||
          progTpl?.tanggalTerbit ||
          globalTpl?.tanggalTerbit ||
          fallbackArabicDate(p.periode.tanggalTutup)
        : fallbackArabicDate(p.tanggalSelesai || new Date());

      return {
        pendaftaranId: p.id,
        namaLengkap: p.namaLengkap,
        programId: p.programId,
        programNama: p.program.nama,
        periodeNama,
        isPrivate,
        jumlahHadir,
        minPertemuan,
        angketAktif: isPrivate ? jumlahHadir >= minPertemuan : Boolean(p.periode?.angketAktif),
        wajibAngket: progTpl?.wajibAngket ?? globalTpl?.wajibAngket ?? true,
        sudahIsiAngket: Boolean(p.angketRespon),
        docData: {
          pendaftaranId: p.id,
          nama: p.namaLengkap,
          programIndo: p.program.nama,
          programArab: p.program.namaArab || p.program.nama,
          periodeAwalArab,
          periodeAkhirArab,
          tglCetakArab,
          nilai: p.nilaiAkumulatif,
          isMusyarokah: p.isMusyarokah,
        },
        layout: mergeOnlineLayout(
          (effectiveTpl?.fieldPositions as Partial<
            Record<string, Partial<OnlineElementOffset>>
          > | null) || null,
        ),
        meta: {
          backgroundUrl:
            progTpl?.backgroundUrl ??
            globalTpl?.backgroundUrl ??
            DEFAULT_SYAHADAH_META.backgroundUrl,
          jabatanKiri:
            progTpl?.jabatanKiri ??
            globalTpl?.jabatanKiri ??
            DEFAULT_SYAHADAH_META.jabatanKiri,
          namaKiri:
            progTpl?.namaKiri ??
            globalTpl?.namaKiri ??
            DEFAULT_SYAHADAH_META.namaKiri,
          jabatanKanan:
            progTpl?.jabatanKanan ??
            globalTpl?.jabatanKanan ??
            DEFAULT_SYAHADAH_META.jabatanKanan,
          namaKanan:
            progTpl?.namaKanan ??
            globalTpl?.namaKanan ??
            DEFAULT_SYAHADAH_META.namaKanan,
          stempelUrl:
            progTpl?.stempelUrl ??
            globalTpl?.stempelUrl ??
            DEFAULT_SYAHADAH_META.stempelUrl,
          ttdKiriUrl:
            progTpl?.ttdKiriUrl ??
            globalTpl?.ttdKiriUrl ??
            DEFAULT_SYAHADAH_META.ttdKiriUrl,
          ttdKananUrl:
            progTpl?.ttdKananUrl ??
            globalTpl?.ttdKananUrl ??
            DEFAULT_SYAHADAH_META.ttdKananUrl,
        },
      };
    });

  const riwayatItems: PortalRiwayatItem[] = allUserPendaftarans.map((p) => ({
    id: p.id,
    programNama: p.program.nama,
    periodeNama: p.program.isPrivate
      ? `Program Private (${p.program.durasiHari || 30} hari)`
      : p.periode?.nama || "-",
    status: p.status,
    isDaftarUlang: p.isDaftarUlang,
    kelasNama: p.kelas?.nama || null,
    pengajarNama: p.kelas?.pengajar
      ? p.kelas.pengajar.namaLengkap || p.kelas.pengajar.username
      : null,
    jadwalKelas: p.kelas?.jadwal || null,
    zoomUrl: p.kelas?.zoomUrl || p.program.zoomUrl || null,
    nilaiAkumulatif: p.nilaiAkumulatif,
    isMusyarokah: p.isMusyarokah,
    createdAt: p.createdAt.toISOString(),
  }));

  const pertanyaanList: PortalPertanyaan[] = pertanyaanRows.map((q) => ({
    id: q.id,
    judul: q.judul,
    deskripsi: q.deskripsi,
    tipe: q.tipe as AngketTipe,
    opsi: Array.isArray(q.opsi) ? (q.opsi as string[]) : null,
    wajib: q.wajib,
  }));

  return (
    <div>
      <h1 className="no-print text-3xl font-bold mb-2 text-white">
        Dashboard Santri
      </h1>
      <p className="no-print text-gray-400 mb-6">
        Selamat datang kembali, {santriData.pendaftaran.namaLengkap}!
      </p>

      {santriData.pendaftaran.status === "MENUNGGU" && (
        <div className="no-print card border-yellow-500/30 bg-gradient-to-br from-yellow-900/20 to-orange-900/10 p-6 mb-6">
          <h3 className="font-semibold text-lg text-yellow-400 mb-3">
            Menunggu Verifikasi Pembayaran
          </h3>
          <p className="text-gray-300 mb-2">
            Total biaya pendaftaran:{" "}
            <span className="text-2xl font-bold text-white">
              Rp {santriData.pendaftaran.totalBiaya.toLocaleString("id-ID")}
            </span>{" "}
            <span className="text-xs text-gray-400">
              (kode unik Rp {santriData.pendaftaran.kodeUnik})
            </span>
          </p>
          <div className="bg-black/30 rounded-lg p-4 mb-4">
            <p className="text-sm text-gray-400">Transfer ke:</p>
            <p className="font-semibold text-white">
              Bank BRI: 0555-0100-1126-567
            </p>
            <p className="text-sm text-gray-400">a.n. Markaz Arabiyah</p>
            <p className="text-xs text-gray-400 mt-2">
              Setelah transfer, konfirmasi manual ke WhatsApp Admin agar akun segera diaktifkan.
            </p>
          </div>
          <a
            href={`https://wa.me/628980837788?text=${encodeURIComponent(`Assalamu'alaikum, saya ${santriData.pendaftaran.namaLengkap} sudah melakukan pembayaran pendaftaran sebesar Rp ${santriData.pendaftaran.totalBiaya.toLocaleString("id-ID")} untuk program ${santriData.pendaftaran.program.nama}. Mohon konfirmasi.`)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary inline-flex items-center gap-2"
          >
            <FaWhatsapp /> Konfirmasi via WhatsApp
          </a>
        </div>
      )}

      {/* Hub Utama: Status Durasi + Lanjut Periode + Syahadah & Angket + Riwayat */}
      <PortalActionHub
        santriNama={santriData.pendaftaran.namaLengkap}
        durationInfo={durationInfo}
        availablePeriodes={availablePeriodes}
        hasAnyOpenPendaftaran={openPendaftaranPeriodes.length > 0}
        activePrograms={activePrograms}
        pendingDaftarUlang={pendingDaftarUlang}
        syahadahItems={syahadahItems}
        riwayatItems={riwayatItems}
        pertanyaanList={pertanyaanList}
      />

      <div className="no-print grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <div className="card p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-4 text-primary">
              <FaGraduationCap className="text-2xl" />
              <h3 className="font-semibold text-lg">Program Terakhir</h3>
            </div>
            <p className="text-3xl font-bold text-white mb-2">
              {santriData.pendaftaran.program.nama}
            </p>
            <p className="text-gray-400">
              {santriData.pendaftaran.program.isPrivate
                ? `Program Private (${santriData.pendaftaran.program.durasiHari || 30} hari)`
                : santriData.pendaftaran.periode?.nama || "-"}
              {santriData.pendaftaran.kelas
                ? ` · Kelas ${santriData.pendaftaran.kelas.nama}`
                : ""}
            </p>
          </div>
          <div className="mt-6 pt-4 border-t border-border">
            <Link
              href="/portal/materi"
              className="text-sm font-semibold text-primary hover:text-white transition-colors"
            >
              Lihat modul &amp; materi PDF &rarr;
            </Link>
          </div>
        </div>

        <div className="grid grid-rows-2 gap-6">
          <div className="card bg-surface-hover/50 p-5 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-primary/10 text-primary rounded-lg text-xl">
                <FaCalendarCheck />
              </div>
              <div>
                <h4 className="text-gray-400 text-sm font-medium">
                  Kehadiran Anda
                </h4>
                <p className="text-xl font-bold text-white">
                  {totalHadir}{" "}
                  <span className="text-sm text-gray-500 font-normal">
                    dari {totalSesi} sesi
                  </span>
                </p>
                {totalSesi === 0 && (
                  <p className="text-xs text-gray-500 mt-1">
                    Belum ada sesi yang berjalan untuk program ini.
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="card bg-surface-hover/50 p-5 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-primary/10 text-primary rounded-lg text-xl">
                <FaBook />
              </div>
              <div>
                <h4 className="text-gray-400 text-sm font-medium">
                  Materi Tersedia
                </h4>
                <p className="text-xl font-bold text-white">
                  {totalMateri}{" "}
                  <span className="text-sm text-gray-500 font-normal">
                    dokumen PDF
                  </span>
                </p>
                {totalMateri === 0 && (
                  <p className="text-xs text-gray-500 mt-1">
                    Pengajar belum mengunggah materi. Silakan cek lagi nanti.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="no-print card">
        <h3 className="text-lg font-bold mb-4 text-white border-b border-border pb-2">
          Informasi Penting
        </h3>
        <ul className="text-sm text-gray-400 space-y-3 list-disc pl-5">
          <li>
            Setiap sesi pembelajaran dilakukan melalui Zoom. Link Zoom tersedia di menu Zoom / kartu kelas atau grup WhatsApp.
          </li>
          <li>
            Apabila Anda berhalangan hadir, segera informasikan kepada pengajar atau admin.
          </li>
          <li>
            Materi PDF dapat diunggah pengajar sebelum atau sesudah sesi berlangsung.
          </li>
        </ul>
      </div>
    </div>
  );
}
