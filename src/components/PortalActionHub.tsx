"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Toast } from "@/lib/swal";
import {
  EMARKAZ_SYAHADAH_H_MM,
  EMARKAZ_SYAHADAH_H_PX,
  EMARKAZ_SYAHADAH_W_MM,
  EMARKAZ_SYAHADAH_W_PX,
  getPredikatNilai,
  type AngketTipe,
  type OnlineLayoutData,
} from "@/lib/syahadah-emarkaz";
import type { SantriDurationInfo } from "@/lib/santri-status";
import SyahadahOnlineDocument, {
  EMARKAZ_SYAHADAH_PRINT_CSS,
  type SyahadahMetaConfig,
  type SyahadahOnlineDocData,
} from "@/components/SyahadahOnlineDocument";
import {
  downloadSyahadahAsPdf,
  downloadSyahadahAsPng,
} from "@/lib/syahadah-download";
import {
  FaRedo,
  FaCertificate,
  FaLock,
  FaDownload,
  FaFilePdf,
  FaFileImage,
  FaTimes,
  FaStar,
  FaCheckCircle,
  FaClock,
  FaClipboardCheck,
  FaUpload,
  FaExternalLinkAlt,
  FaHistory,
  FaChalkboardTeacher,
  FaVideo,
  FaWhatsapp,
} from "react-icons/fa";

export type PortalSyahadahItem = {
  pendaftaranId: string;
  namaLengkap: string;
  programId: string;
  programNama: string;
  periodeNama: string;
  isPrivate: boolean;
  jumlahHadir: number;
  minPertemuan: number;
  angketAktif: boolean;
  wajibAngket: boolean;
  sudahIsiAngket: boolean;
  docData: SyahadahOnlineDocData;
  layout: OnlineLayoutData;
  meta: SyahadahMetaConfig;
};

export type PortalRiwayatItem = {
  id: string;
  programNama: string;
  periodeNama: string;
  isPrivate: boolean;
  periodeAktif: boolean;
  isCurrent: boolean;
  status: string;
  isDaftarUlang: boolean;
  kelasNama: string | null;
  pengajarNama: string | null;
  jadwalKelas: string | null;
  zoomUrl: string | null;
  nilaiAkumulatif: number | null;
  isMusyarokah: boolean;
  createdAt: string;
};

export type PortalPertanyaan = {
  id: string;
  judul: string;
  deskripsi: string | null;
  tipe: AngketTipe;
  opsi: string[] | null;
  wajib: boolean;
};

export type PortalPendingDaftarUlang = {
  id: string;
  buktiTransferUrl: string | null;
  programNama: string;
  periodeNama: string;
  totalBiaya: number;
  kodeUnik: number;
  createdAt: string;
};

export default function PortalActionHub({
  santriNama,
  durationInfo,
  availablePeriodes,
  hasAnyOpenPendaftaran,
  activePrograms,
  pendingDaftarUlang,
  syahadahItems: initialSyahadahItems,
  riwayatItems,
  pertanyaanList,
}: {
  santriNama: string;
  durationInfo: SantriDurationInfo;
  availablePeriodes: { id: string; nama: string }[];
  hasAnyOpenPendaftaran: boolean;
  activePrograms: {
    id: string;
    nama: string;
    harga: number;
    deskripsi: string | null;
    durasiBulan: number;
    isPrivate: boolean;
    durasiHari: number | null;
    minPertemuan: number | null;
  }[];
  pendingDaftarUlang: PortalPendingDaftarUlang | null;
  syahadahItems: PortalSyahadahItem[];
  riwayatItems: PortalRiwayatItem[];
  pertanyaanList: PortalPertanyaan[];
}) {
  const router = useRouter();
  const [filledAngketIds, setFilledAngketIds] = useState<string[]>([]);
  const syahadahItems = initialSyahadahItems.map((it) =>
    filledAngketIds.includes(it.pendaftaranId)
      ? { ...it, sudahIsiAngket: true }
      : it,
  );
  const syahadahById = new Map(
    syahadahItems.map((item) => [item.pendaftaranId, item]),
  );

  const getSyahadahAccess = (item: PortalSyahadahItem) => {
    const memenuhiPertemuan =
      !item.isPrivate || item.jumlahHadir >= item.minPertemuan;
    const syaratAngketTerpenuhi =
      !item.wajibAngket || item.sudahIsiAngket || pertanyaanList.length === 0;
    const bisaIsiAngket =
      memenuhiPertemuan &&
      item.angketAktif &&
      !item.sudahIsiAngket &&
      pertanyaanList.length > 0;
    const bisaBukaSyahadah =
      memenuhiPertemuan &&
      (item.sudahIsiAngket || (item.angketAktif && syaratAngketTerpenuhi));
    return { memenuhiPertemuan, bisaIsiAngket, bisaBukaSyahadah };
  };

  const readySyahadahCount = syahadahItems.filter(
    (item) => getSyahadahAccess(item).bisaBukaSyahadah,
  ).length;

  // --- State Modal Daftar Ulang ---
  const [showDaftarUlang, setShowDaftarUlang] = useState(false);
  const [duPeriodeId, setDuPeriodeId] = useState(
    availablePeriodes.length === 1 ? availablePeriodes[0].id : "",
  );
  const [duProgramId, setDuProgramId] = useState("");
  const [duSubmitting, setDuSubmitting] = useState(false);
  const [duBuktiUrl, setDuBuktiUrl] = useState("");
  const [duUploading, setDuUploading] = useState(false);

  // --- State Modal Angket ---
  const [angketTarget, setAngketTarget] = useState<PortalSyahadahItem | null>(
    null,
  );
  const [jawaban, setJawaban] = useState<
    Record<string, string | number | string[]>
  >({});
  const [uploadingFieldId, setUploadingFieldId] = useState<string | null>(null);
  const [submittingAngket, setSubmittingAngket] = useState(false);

  // --- State Modal Preview / Download Syahadah ---
  const [previewSyahadah, setPreviewSyahadah] =
    useState<PortalSyahadahItem | null>(null);
  const [downloadingType, setDownloadingType] = useState<"png" | "pdf" | null>(
    null,
  );
  const [previewScale, setPreviewScale] = useState(0.5);
  const previewWrapRef = useRef<HTMLDivElement>(null);
  const syahadahDocRef = useRef<HTMLDivElement>(null);

  const handleDownloadSyahadah = async (format: "png" | "pdf") => {
    if (!previewSyahadah || !syahadahDocRef.current) return;
    const targetNode =
      (syahadahDocRef.current.querySelector(
        "#syahadah-online-doc",
      ) as HTMLElement | null) || syahadahDocRef.current;
    const fileBase = `Syahadah-${previewSyahadah.namaLengkap}-${previewSyahadah.programNama}-${previewSyahadah.periodeNama}`;
    setDownloadingType(format);
    try {
      if (format === "png") {
        await downloadSyahadahAsPng(targetNode, fileBase);
      } else {
        await downloadSyahadahAsPdf(targetNode, fileBase);
      }
      Toast.fire({
        icon: "success",
        title: `Syahadah ${format.toUpperCase()} berhasil diunduh`,
      });
    } catch (err: unknown) {
      Alert.fire(
        "Gagal Download",
        err instanceof Error ? err.message : "Gagal mengekspor syahadah",
        "error",
      );
    } finally {
      setDownloadingType(null);
    }
  };

  useEffect(() => {
    if (!previewSyahadah) return;
    const el = previewWrapRef.current;
    if (!el) return;
    const update = () => {
      const availW = Math.max(160, el.clientWidth);
      const isMobile = window.innerWidth < 640;
      const availH = Math.max(
        180,
        window.innerHeight - (isMobile ? 210 : 185),
      );
      const scaleW = availW / EMARKAZ_SYAHADAH_W_PX;
      const scaleH = availH / EMARKAZ_SYAHADAH_H_PX;
      setPreviewScale(Math.min(0.85, scaleW, scaleH));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    window.addEventListener("resize", update);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [previewSyahadah]);

  const selectedDuProgram = activePrograms.find((p) => p.id === duProgramId);
  const isDuPrivate = Boolean(selectedDuProgram?.isPrivate);
  const hasActivePrivatePrograms = activePrograms.some((p) => p.isPrivate);
  const canOpenDaftarUlang = availablePeriodes.length > 0 || hasActivePrivatePrograms;

  const handleUploadDuBukti = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      Alert.fire(
        "Format Salah",
        "File harus berupa gambar (JPG/PNG/WebP).",
        "warning",
      );
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      Alert.fire("File Terlalu Besar", "Ukuran gambar maksimal 5 MB.", "warning");
      return;
    }
    setDuUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok || !data.url)
        throw new Error(data.error || "Gagal upload bukti");
      setDuBuktiUrl(data.url);
    } catch (err: unknown) {
      Alert.fire(
        "Gagal Upload",
        err instanceof Error ? err.message : "Gagal upload",
        "error",
      );
    } finally {
      setDuUploading(false);
      e.target.value = "";
    }
  };

  const handleSubmitDaftarUlang = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!duProgramId) {
      Alert.fire("Belum Lengkap", "Pilih program terlebih dahulu.", "warning");
      return;
    }
    if (!isDuPrivate && !duPeriodeId) {
      Alert.fire(
        "Belum Lengkap",
        "Pilih periode terlebih dahulu untuk program reguler.",
        "warning",
      );
      return;
    }
    if (!duBuktiUrl) {
      Alert.fire(
        "Bukti Transfer Wajib",
        "Mohon unggah foto bukti transfer terlebih dahulu.",
        "warning",
      );
      return;
    }
    setDuSubmitting(true);
    try {
      const res = await fetch("/api/portal/daftar-ulang", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          periodeId: isDuPrivate ? null : duPeriodeId,
          programId: duProgramId,
          buktiTransferUrl: duBuktiUrl,
        }),
      });
      const json = await res.json();
      if (!res.ok)
        throw new Error(json.error || "Gagal mengirim pendaftaran ulang");
      setShowDaftarUlang(false);
      setDuProgramId("");
      setDuBuktiUrl("");
      const totalBiaya = json.data?.totalBiaya ?? selectedDuProgram?.harga ?? 0;
      const kodeUnik = json.data?.kodeUnik ?? 0;
      const waText = encodeURIComponent(
        `Assalamu'alaikum Admin E-Markaz, saya ${santriNama} telah mengajukan daftar ulang program ${selectedDuProgram?.nama || ""} sebesar Rp ${Number(totalBiaya).toLocaleString("id-ID")} (kode unik ${kodeUnik}). Mohon verifikasinya.`,
      );
      await Alert.fire({
        icon: "success",
        title: "Daftar Ulang Terkirim!",
        html: `
          <div class="text-left text-sm space-y-3 mt-3">
            <p>Bukti transfer Anda telah diterima dan sedang menunggu verifikasi admin.</p>
            <div class="bg-black/40 rounded-lg p-3 space-y-1">
              <p>Bank BRI: <b class="text-white">0555-0100-1126-567</b> (a.n. Markaz Arabiyah)</p>
              <p>Total Transfer: <b class="text-blue-400 text-base">Rp ${Number(totalBiaya).toLocaleString("id-ID")}</b> <span class="text-xs text-gray-400">(kode unik ${kodeUnik})</span></p>
            </div>
            <a href="https://wa.me/628980837788?text=${waText}" target="_blank" rel="noopener noreferrer" class="block w-full text-center py-2 px-4 rounded-lg bg-green-600 hover:bg-green-700 text-white font-bold">
              Konfirmasi via WhatsApp Admin
            </a>
          </div>
        `,
        confirmButtonText: "Tutup",
      });
      router.refresh();
    } catch (err: unknown) {
      Alert.fire(
        "Gagal",
        err instanceof Error ? err.message : "Terjadi kesalahan",
        "error",
      );
    } finally {
      setDuSubmitting(false);
    }
  };

  const handleUploadAngketImage = async (
    qId: string,
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      Alert.fire("Format Salah", "File harus berupa gambar.", "warning");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      Alert.fire("Terlalu Besar", "Ukuran gambar maksimal 5 MB.", "warning");
      return;
    }
    setUploadingFieldId(qId);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok || !data.url)
        throw new Error(data.error || "Gagal upload gambar");
      setJawaban((prev) => ({ ...prev, [qId]: data.url }));
    } catch (err: unknown) {
      Alert.fire(
        "Gagal Upload",
        err instanceof Error ? err.message : "Gagal upload",
        "error",
      );
    } finally {
      setUploadingFieldId(null);
      e.target.value = "";
    }
  };

  const handleSubmitAngket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!angketTarget) return;

    for (const q of pertanyaanList) {
      if (!q.wajib) continue;
      const val = jawaban[q.id];
      if (q.tipe === "CHECKBOX" && (!Array.isArray(val) || val.length === 0)) {
        Alert.fire(
          "Wajib Diisi",
          `Mohon pilih minimal 1 opsi untuk: "${q.judul}"`,
          "warning",
        );
        return;
      }
      if (q.tipe === "RATING" && (!val || Number(val) < 1)) {
        Alert.fire(
          "Wajib Diisi",
          `Mohon berikan rating untuk: "${q.judul}"`,
          "warning",
        );
        return;
      }
      if (
        q.tipe !== "CHECKBOX" &&
        q.tipe !== "RATING" &&
        (!val || String(val).trim() === "")
      ) {
        Alert.fire("Wajib Diisi", `Mohon lengkapi: "${q.judul}"`, "warning");
        return;
      }
    }

    setSubmittingAngket(true);
    try {
      const res = await fetch("/api/portal/angket", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pendaftaranId: angketTarget.pendaftaranId,
          jawaban,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal mengirim angket");

      const updatedItem: PortalSyahadahItem = {
        ...angketTarget,
        sudahIsiAngket: true,
      };
      setFilledAngketIds((prev) =>
        prev.includes(angketTarget.pendaftaranId)
          ? prev
          : [...prev, angketTarget.pendaftaranId],
      );
      setAngketTarget(null);
      setJawaban({});
      Toast.fire({
        icon: "success",
        title: "Terima kasih! Syahadah Anda kini otomatis terbuka.",
      });
      setPreviewSyahadah(updatedItem);
      router.refresh();
    } catch (err: unknown) {
      Alert.fire(
        "Gagal",
        err instanceof Error ? err.message : "Gagal mengirim angket",
        "error",
      );
    } finally {
      setSubmittingAngket(false);
    }
  };

  const getQrUrl = (pendaftaranId: string) => {
    if (typeof window !== "undefined") {
      return `${window.location.origin}/verifikasi/${pendaftaranId}`;
    }
    return `/verifikasi/${pendaftaranId}`;
  };

  return (
    <div className="space-y-6 mb-8">
      <style>{EMARKAZ_SYAHADAH_PRINT_CSS}</style>

      {/* 1. KARTU STATUS DURASI & LANJUT PERIODE / DAFTAR ULANG */}
      <div
        id="daftar-ulang"
        className={`no-print card p-6 border ${durationInfo.isEffectivelyActive
          ? "border-emerald-500/30 bg-gradient-to-br from-emerald-950/30 to-surface"
          : "border-red-500/40 bg-gradient-to-br from-red-950/30 to-surface"
          }`}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${durationInfo.isEffectivelyActive
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                  : "bg-red-500/20 text-red-300 border border-red-500/30"
                  }`}
              >
                {durationInfo.isEffectivelyActive ? (
                  durationInfo.isWaitingStart ? (
                    <>
                      <FaCheckCircle /> Status: Santri Private Aktif (Menunggu Pertemuan ke-1)
                    </>
                  ) : (
                    <>
                      <FaCheckCircle /> Status: Santri Aktif
                    </>
                  )
                ) : (
                  <>
                    <FaClock /> Status:{" "}
                    {durationInfo.isPrivate
                      ? "Masa Aktif Berakhir / Nonaktif"
                      : "Nonaktif (Periode Tidak Aktif)"}
                  </>
                )}
              </span>
              {durationInfo.isWaitingStart ? (
                <span className="text-xs text-amber-300">
                  Durasi belajar otomatis mulai dihitung saat pertemuan pertama Anda diabsen HADIR.
                </span>
              ) : durationInfo.masaBerlakuFormatted !== "-" ? (
                <span className="text-xs text-gray-300">
                  Berlaku s.d.{" "}
                  <strong className="text-white">
                    {durationInfo.masaBerlakuFormatted}
                  </strong>
                  {durationInfo.sisaHari !== null && durationInfo.sisaHari >= 0
                    ? ` (sisa ${durationInfo.sisaHari} hari)`
                    : ""}
                </span>
              ) : null}
            </div>
            <h3 className="text-lg font-bold text-white">
              Lanjut Program / Daftar Ulang
            </h3>
            <p className="text-sm text-gray-400">
              {availablePeriodes.length > 0
                ? `Periode pendaftaran baru dibuka: ${availablePeriodes.map((p) => p.nama).join(", ")}${hasActivePrivatePrograms ? " (+ Program Private fleksibel)" : ""}. Anda dapat melanjutkan program langsung tanpa membuat akun baru.`
                : hasActivePrivatePrograms
                  ? "Anda dapat mendaftar Program Private kapan saja tanpa menunggu periode reguler."
                  : hasAnyOpenPendaftaran
                    ? "Anda sudah terdaftar di seluruh periode pendaftaran yang sedang dibuka saat ini."
                    : "Saat ini belum ada periode pendaftaran baru yang dibuka oleh admin."}
            </p>
          </div>

          <div className="shrink-0">
            {pendingDaftarUlang ? (
              <span className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-yellow-500/20 border border-yellow-500/30 text-yellow-300 text-xs font-bold">
                <FaClock /> Daftar Ulang Menunggu Verifikasi
              </span>
            ) : canOpenDaftarUlang ? (
              <button
                type="button"
                onClick={() => {
                  setDuPeriodeId(
                    availablePeriodes.length === 1
                      ? availablePeriodes[0].id
                      : "",
                  );
                  setShowDaftarUlang(true);
                }}
                className="btn btn-primary inline-flex items-center gap-2 text-sm font-bold"
              >
                <FaRedo />{" "}
                {availablePeriodes.length === 1
                  ? `Lanjut ke ${availablePeriodes[0].nama}`
                  : availablePeriodes.length > 1
                    ? "Lanjut Program / Periode Baru"
                    : "Daftar Program Private"}
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-gray-800/80 text-gray-400 text-xs font-semibold">
                {hasAnyOpenPendaftaran
                  ? "Sudah Terdaftar di Periode Aktif"
                  : "Pendaftaran Belum Dibuka"}
              </span>
            )}
          </div>
        </div>

        {pendingDaftarUlang && (
          <div className="mt-4 pt-4 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm bg-black/25 rounded-lg p-4">
            <div className="space-y-1">
              <p className="text-yellow-400 font-semibold">
                Pengajuan Daftar Ulang Sedang Menunggu Verifikasi Admin
              </p>
              <p className="text-gray-300">
                Program:{" "}
                <strong className="text-white">
                  {pendingDaftarUlang.programNama}
                </strong>{" "}
                · {pendingDaftarUlang.periodeNama}
              </p>
              <p className="text-xs text-gray-400">
                Transfer ke BRI 0555-0100-1126-567 a.n. Markaz Arabiyah sebesar{" "}
                <strong className="text-white">
                  Rp {pendingDaftarUlang.totalBiaya.toLocaleString("id-ID")}
                </strong>{" "}
                (kode unik {pendingDaftarUlang.kodeUnik})
              </p>
              {pendingDaftarUlang.buktiTransferUrl && (
                <a
                  href={pendingDaftarUlang.buktiTransferUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-blue-400 hover:underline inline-block"
                >
                  Lihat Bukti Transfer Anda ↗
                </a>
              )}
            </div>
            <a
              href={`https://wa.me/628980837788?text=${encodeURIComponent(`Assalamu'alaikum Admin E-Markaz, saya ${santriNama} sudah transfer daftar ulang program ${pendingDaftarUlang.programNama} sebesar Rp ${pendingDaftarUlang.totalBiaya.toLocaleString("id-ID")} (kode unik ${pendingDaftarUlang.kodeUnik}). Mohon verifikasinya.`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
            >
              <FaWhatsapp /> Konfirmasi via WA
            </a>
          </div>
        )}
      </div>

      {/* 2. KARTU SYAHADAH & ANGKET (MUNCUL LANGSUNG DI HALAMAN UTAMA PORTAL) */}
      <div
        id="syahadah-santri"
        className="no-print card p-6 border border-blue-500/30 bg-gradient-to-br from-blue-950/20 to-surface space-y-4"
      >
        <div className="flex items-center gap-3 border-b border-border pb-3">
          <div className="p-2.5 rounded-lg bg-blue-500/20 text-blue-400 text-xl">
            <FaCertificate />
          </div>
          <div>
            <h3 className="text-lg font-bold text-white">
              Angket Evaluasi &amp; Syahadah Santri
            </h3>
            <p className="text-xs text-gray-400">
              Syahadah otomatis diterbitkan setelah Anda mengisi angket evaluasi (untuk program private setelah memenuhi batas minimal pertemuan).
            </p>
          </div>
        </div>

        {syahadahItems.length === 0 ? (
          <p className="text-sm text-gray-400">
            Angket &amp; Syahadah akan muncul di sini setelah pendaftaran Anda diverifikasi oleh admin.
          </p>
        ) : (
          <div className="space-y-3">
            {syahadahItems.map((item) => {
              const { memenuhiPertemuan, bisaIsiAngket, bisaBukaSyahadah } =
                getSyahadahAccess(item);

              return (
                <div
                  key={item.pendaftaranId}
                  className="rounded-xl border border-border bg-black/25 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-white">
                        {item.programNama}
                      </span>
                      <span
                        className={`text-xs px-2.5 py-0.5 rounded-full ${item.isPrivate
                          ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                          : "bg-gray-800 text-gray-300"
                          }`}
                      >
                        {item.periodeNama}
                      </span>
                      {item.isPrivate && item.minPertemuan > 0 && (
                        <span
                          className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${memenuhiPertemuan
                            ? "bg-emerald-500/15 text-emerald-300"
                            : "bg-sky-500/15 text-sky-300"
                            }`}
                        >
                          Pertemuan: {item.jumlahHadir} / {item.minPertemuan}
                        </span>
                      )}
                      {item.sudahIsiAngket && (
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 font-semibold">
                          ✓ Angket Terisi
                        </span>
                      )}
                    </div>

                    {!memenuhiPertemuan ? (
                      <p className="text-xs text-sky-300 flex items-center gap-1.5">
                        <FaLock /> Kehadiran Anda {item.jumlahHadir} dari minimal {item.minPertemuan} pertemuan untuk membuka angket &amp; syahadah.
                      </p>
                    ) : bisaBukaSyahadah ? (
                      <p className="text-xs text-emerald-400 flex items-center gap-1.5">
                        <FaCheckCircle /> Syahadah sudah terbuka otomatis &amp; siap diunduh (PDF / PNG)!
                      </p>
                    ) : bisaIsiAngket ? (
                      <p className="text-xs text-amber-400 flex items-center gap-1.5">
                        <FaLock /> Isi angket evaluasi sekarang untuk langsung membuka &amp; mengunduh syahadah Anda.
                      </p>
                    ) : (
                      <p className="text-xs text-gray-400">
                        Angket evaluasi akan dibuka oleh admin pada akhir periode. Setelah mengisi angket, syahadah otomatis terbuka.
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {!memenuhiPertemuan ? (
                      <span className="px-3 py-1.5 rounded-lg bg-sky-950/60 border border-sky-700/40 text-sky-300 text-xs font-semibold">
                        Kurang {item.minPertemuan - item.jumlahHadir} pertemuan lagi
                      </span>
                    ) : bisaIsiAngket ? (
                      <button
                        type="button"
                        onClick={() => {
                          setJawaban({});
                          setAngketTarget(item);
                        }}
                        className="btn bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-2"
                      >
                        <FaClipboardCheck />{" "}
                        {syahadahItems.length > 1
                          ? `Isi Angket (${item.programNama})`
                          : "Isi Angket & Buka Syahadah"}
                      </button>
                    ) : bisaBukaSyahadah ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setPreviewSyahadah(item)}
                          className="btn btn-primary text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <FaDownload />{" "}
                          {syahadahItems.length > 1
                            ? `Download Syahadah (${item.programNama})`
                            : "Lihat & Download Syahadah"}
                        </button>
                        <a
                          href={`/verifikasi/${item.pendaftaranId}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-secondary text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <FaExternalLinkAlt size={11} /> Verifikasi QR
                        </a>
                      </>
                    ) : (
                      <span className="px-3 py-1.5 rounded-lg bg-gray-800 text-gray-400 text-xs font-semibold">
                        Menunggu Angket Dibuka
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 3. RIWAYAT PROGRAM, PERIODE & ARSIP SYAHADAH (MULTI-PERIODE) */}
      {riwayatItems.length > 0 && (
        <div className="no-print card p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border pb-3">
            <div className="flex items-center gap-2.5">
              <FaHistory className="text-primary text-lg shrink-0" />
              <div>
                <h3 className="text-base font-bold text-white">
                  Riwayat Program, Kelas &amp; Arsip Syahadah
                </h3>
                <p className="text-xs text-gray-400">
                  Rekam jejak seluruh periode beserta syahadah dari periode sebelumnya yang tetap siap diunduh kapan saja.
                </p>
              </div>
            </div>
            {readySyahadahCount > 0 && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                <FaCertificate /> {readySyahadahCount} Syahadah Siap Diunduh
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {riwayatItems.map((r) => {
              const predikat = r.isMusyarokah
                ? "Musyarokah"
                : r.nilaiAkumulatif !== null
                  ? `${Math.round(r.nilaiAkumulatif)} (${getPredikatNilai(r.nilaiAkumulatif).indo})`
                  : null;
              const syahadahItem = syahadahById.get(r.id) ?? null;
              const syahadahAccess = syahadahItem
                ? getSyahadahAccess(syahadahItem)
                : null;

              return (
                <div
                  key={r.id}
                  className="rounded-xl border border-border bg-black/20 p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-bold text-white text-sm">
                          {r.programNama}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                          <p className="text-xs text-blue-400">{r.periodeNama}</p>
                          {!r.isPrivate && (
                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                                r.periodeAktif
                                  ? "bg-blue-500/15 text-blue-300 border border-blue-500/30"
                                  : "bg-gray-800 text-gray-400"
                              }`}
                            >
                              {r.periodeAktif ? "Periode Aktif" : "Periode Sebelumnya"}
                            </span>
                          )}
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${r.status === "DITERIMA"
                          ? "bg-emerald-500/20 text-emerald-300"
                          : r.status === "MENUNGGU"
                            ? "bg-amber-500/20 text-amber-300"
                            : "bg-red-500/20 text-red-300"
                          }`}
                      >
                        {r.status}
                      </span>
                    </div>

                    {r.kelasNama && (
                      <div className="text-xs text-gray-300 space-y-1 pt-1.5 border-t border-border/60">
                        <p className="flex items-center gap-1.5">
                          <FaChalkboardTeacher className="text-primary shrink-0" />
                          <span>
                            Kelas: <strong className="text-white">{r.kelasNama}</strong>
                            {r.pengajarNama ? ` · ${r.pengajarNama}` : ""}
                          </span>
                        </p>
                        {r.jadwalKelas && (
                          <p className="text-gray-400">Jadwal: {r.jadwalKelas}</p>
                        )}
                        {r.zoomUrl && (r.periodeAktif || r.isCurrent) && (
                          <a
                            href={r.zoomUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-sky-400 hover:underline font-semibold"
                          >
                            <FaVideo /> Masuk Zoom Kelas ↗
                          </a>
                        )}
                      </div>
                    )}

                    {predikat && (
                      <div className="text-xs pt-1.5 border-t border-border/60 text-emerald-300">
                        Hasil Evaluasi: <strong>{predikat}</strong>
                      </div>
                    )}
                  </div>

                  {/* Akses Syahadah per Periode di Riwayat */}
                  {syahadahItem && syahadahAccess && (
                    <div className="pt-2.5 border-t border-border/70 space-y-2">
                      {syahadahAccess.bisaBukaSyahadah ? (
                        <>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold text-emerald-400 inline-flex items-center gap-1">
                              <FaCertificate /> Syahadah Siap Diunduh
                            </span>
                            {syahadahItem.sudahIsiAngket && (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 font-semibold">
                                ✓ Angket Terisi
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setPreviewSyahadah(syahadahItem)}
                              className="btn btn-primary text-xs font-bold py-1.5 px-3 flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5"
                            >
                              <FaDownload /> Download Syahadah
                            </button>
                            <a
                              href={`/verifikasi/${syahadahItem.pendaftaranId}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn btn-secondary text-xs font-bold py-1.5 px-3 inline-flex items-center justify-center gap-1.5"
                            >
                              <FaExternalLinkAlt size={10} /> Verifikasi QR
                            </a>
                          </div>
                        </>
                      ) : syahadahAccess.bisaIsiAngket ? (
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] text-amber-300 inline-flex items-center gap-1">
                            <FaLock /> Isi angket untuk membuka syahadah
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setJawaban({});
                              setAngketTarget(syahadahItem);
                            }}
                            className="btn bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold py-1.5 px-3 inline-flex items-center gap-1.5"
                          >
                            <FaClipboardCheck /> Isi Angket
                          </button>
                        </div>
                      ) : !syahadahAccess.memenuhiPertemuan ? (
                        <p className="text-[11px] text-sky-300 inline-flex items-center gap-1.5">
                          <FaLock /> Pertemuan {syahadahItem.jumlahHadir}/{syahadahItem.minPertemuan} untuk membuka syahadah
                        </p>
                      ) : (
                        <p className="text-[11px] text-gray-400 inline-flex items-center gap-1.5">
                          <FaClock /> Syahadah menunggu angket periode dibuka
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* MODAL FORM DAFTAR ULANG */}
      {showDaftarUlang && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          onClick={() => setShowDaftarUlang(false)}
        >
          <div
            className="bg-surface border border-border rounded-xl max-w-lg w-full p-6 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border pb-3 mb-4">
              <h2 className="text-lg font-bold text-white">
                Formulir Lanjut Program / Daftar Ulang
              </h2>
              <button
                type="button"
                onClick={() => setShowDaftarUlang(false)}
                className="text-gray-400 hover:text-white"
              >
                <FaTimes />
              </button>
            </div>

            <form onSubmit={handleSubmitDaftarUlang} className="space-y-4">
              <p className="text-xs text-gray-400">
                Data diri Anda otomatis diambil dari akun santri. Pilih program yang ingin diikuti, transfer biayanya, lalu unggah foto bukti transfer.
              </p>

              <div className="form-group mb-0">
                <label className="form-label">
                  Pilih Program <span className="text-red-500">*</span>
                </label>
                <select
                  value={duProgramId}
                  onChange={(e) => setDuProgramId(e.target.value)}
                  required
                  className="form-control"
                >
                  <option value="">-- Pilih Program --</option>
                  {activePrograms
                    .filter((p) => p.isPrivate || availablePeriodes.length > 0)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nama}{" "}
                        {p.isPrivate
                          ? `[Private · ${p.durasiHari || 30} hari]`
                          : `(${p.durasiBulan} bln)`}{" "}
                        — Rp {p.harga.toLocaleString("id-ID")}
                      </option>
                    ))}
                </select>
              </div>

              {isDuPrivate ? (
                <div className="bg-amber-950/30 border border-amber-600/40 rounded-lg p-3 text-xs text-amber-200">
                  <strong>Program Private (Non-Periode):</strong> Masa aktif{" "}
                  <strong>{selectedDuProgram?.durasiHari || 30} hari</strong> akan otomatis mulai berjalan saat pertemuan pertama Anda diabsen HADIR.
                  {selectedDuProgram?.minPertemuan
                    ? ` Syarat syahadah: minimal ${selectedDuProgram.minPertemuan} pertemuan.`
                    : ""}
                </div>
              ) : (
                <div className="form-group mb-0">
                  <label className="form-label">
                    Periode Pendaftaran Aktif{" "}
                    <span className="text-red-500">*</span>
                  </label>
                  {availablePeriodes.length === 1 ? (
                    <div className="form-control bg-gray-800/60 text-green-400 font-semibold">
                      {availablePeriodes[0].nama}
                    </div>
                  ) : availablePeriodes.length > 1 ? (
                    <select
                      value={duPeriodeId}
                      onChange={(e) => setDuPeriodeId(e.target.value)}
                      required
                      className="form-control"
                    >
                      <option value="">-- Pilih Periode Baru --</option>
                      {availablePeriodes.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nama}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <p className="text-xs text-gray-400">
                      Tidak ada periode reguler yang tersedia — silakan pilih Program Private.
                    </p>
                  )}
                </div>
              )}

              {selectedDuProgram && (
                <div className="bg-blue-900/20 border border-blue-800 rounded-lg p-3 text-xs text-blue-200 space-y-1">
                  {selectedDuProgram.deskripsi && (
                    <p>{selectedDuProgram.deskripsi}</p>
                  )}
                  <p className="font-bold text-white">
                    Biaya: Rp {selectedDuProgram.harga.toLocaleString("id-ID")}{" "}
                    ·{" "}
                    {selectedDuProgram.isPrivate
                      ? `Durasi: ${selectedDuProgram.durasiHari || 30} hari`
                      : `Durasi: ${selectedDuProgram.durasiBulan} bulan`}
                  </p>
                </div>
              )}

              <div className="bg-yellow-900/20 border border-yellow-700/50 rounded-lg p-4 space-y-3 text-xs">
                <p className="text-gray-300">
                  Transfer biaya (+ kode unik 3 digit) ke{" "}
                  <strong>Bank BRI 0555-0100-1126-567</strong> a.n.{" "}
                  <strong>Markaz Arabiyah</strong>, lalu unggah bukti transfer di
                  bawah ini:
                </p>
                <div>
                  <label className="form-label text-xs">
                    Foto Bukti Transfer <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleUploadDuBukti}
                    disabled={duUploading}
                    className="form-control text-xs file:bg-primary file:border-none file:px-3 file:py-1 file:rounded file:text-white file:mr-3"
                  />
                  {duUploading && (
                    <p className="text-blue-400 mt-1">
                      Mengunggah bukti transfer...
                    </p>
                  )}
                  {duBuktiUrl && (
                    <div className="mt-2 flex items-center gap-3 bg-black/30 p-2 rounded border border-green-700/50">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={duBuktiUrl}
                        alt="Bukti Transfer"
                        className="w-16 h-16 object-cover rounded"
                      />
                      <span className="text-green-400 font-semibold">
                        ✓ Bukti transfer siap dikirim
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-border">
                <button
                  type="button"
                  onClick={() => setShowDaftarUlang(false)}
                  className="btn btn-secondary text-sm"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={duSubmitting || duUploading}
                  className="btn btn-primary text-sm font-bold"
                >
                  {duSubmitting ? "Mengirim..." : "Kirim Daftar Ulang"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL FORM ANGKET ALA GOOGLE FORM */}
      {angketTarget && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          onClick={() => setAngketTarget(null)}
        >
          <div
            className="bg-surface border border-border rounded-xl max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border pb-3 mb-4">
              <div>
                <h2 className="text-lg font-bold text-white">
                  Angket Evaluasi Santri
                </h2>
                <p className="text-xs text-gray-400">
                  {angketTarget.programNama} · {angketTarget.periodeNama} —
                  Selesaikan angket untuk membuka Syahadah Anda.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAngketTarget(null)}
                className="text-gray-400 hover:text-white"
              >
                <FaTimes />
              </button>
            </div>

            <form onSubmit={handleSubmitAngket} className="space-y-5">
              {pertanyaanList.map((q, idx) => (
                <div
                  key={q.id}
                  className="rounded-xl border border-border bg-black/25 p-4 space-y-2.5"
                >
                  <label className="block text-sm font-bold text-white">
                    {idx + 1}. {q.judul}{" "}
                    {q.wajib && <span className="text-red-500">*</span>}
                  </label>
                  {q.deskripsi && (
                    <p className="text-xs text-gray-400">{q.deskripsi}</p>
                  )}

                  {q.tipe === "SHORT_TEXT" && (
                    <input
                      type="text"
                      value={
                        typeof jawaban[q.id] === "string"
                          ? (jawaban[q.id] as string)
                          : ""
                      }
                      onChange={(e) =>
                        setJawaban((prev) => ({
                          ...prev,
                          [q.id]: e.target.value,
                        }))
                      }
                      className="form-control text-sm"
                      placeholder="Jawaban singkat Anda..."
                    />
                  )}

                  {q.tipe === "LONG_TEXT" && (
                    <textarea
                      rows={3}
                      value={
                        typeof jawaban[q.id] === "string"
                          ? (jawaban[q.id] as string)
                          : ""
                      }
                      onChange={(e) =>
                        setJawaban((prev) => ({
                          ...prev,
                          [q.id]: e.target.value,
                        }))
                      }
                      className="form-control text-sm"
                      placeholder="Tuliskan jawaban lengkap Anda..."
                    />
                  )}

                  {q.tipe === "RADIO" && Array.isArray(q.opsi) && (
                    <div className="space-y-2 pt-1">
                      {q.opsi.map((opt, oi) => (
                        <label
                          key={oi}
                          className="flex items-center gap-2.5 text-sm text-gray-200 cursor-pointer"
                        >
                          <input
                            type="radio"
                            name={`radio-${q.id}`}
                            checked={jawaban[q.id] === opt}
                            onChange={() =>
                              setJawaban((prev) => ({ ...prev, [q.id]: opt }))
                            }
                            className="w-4 h-4"
                          />
                          <span>{opt}</span>
                        </label>
                      ))}
                    </div>
                  )}

                  {q.tipe === "CHECKBOX" && Array.isArray(q.opsi) && (
                    <div className="space-y-2 pt-1">
                      {q.opsi.map((opt, oi) => {
                        const rawVal = jawaban[q.id];
                        const selected: string[] = Array.isArray(rawVal)
                          ? rawVal
                          : [];
                        const isChecked = selected.includes(opt);
                        return (
                          <label
                            key={oi}
                            className="flex items-center gap-2.5 text-sm text-gray-200 cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={(e) => {
                                const next = e.target.checked
                                  ? [...selected, opt]
                                  : selected.filter((x) => x !== opt);
                                setJawaban((prev) => ({
                                  ...prev,
                                  [q.id]: next,
                                }));
                              }}
                              className="w-4 h-4"
                            />
                            <span>{opt}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}

                  {q.tipe === "DROPDOWN" && Array.isArray(q.opsi) && (
                    <select
                      value={
                        typeof jawaban[q.id] === "string"
                          ? (jawaban[q.id] as string)
                          : ""
                      }
                      onChange={(e) =>
                        setJawaban((prev) => ({
                          ...prev,
                          [q.id]: e.target.value,
                        }))
                      }
                      className="form-control text-sm"
                    >
                      <option value="">-- Pilih Jawaban --</option>
                      {q.opsi.map((opt, oi) => (
                        <option key={oi} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  )}

                  {q.tipe === "RATING" && (
                    <div className="flex items-center gap-2 pt-1">
                      {[1, 2, 3, 4, 5].map((star) => {
                        const active = Number(jawaban[q.id] || 0) >= star;
                        return (
                          <button
                            key={star}
                            type="button"
                            onClick={() =>
                              setJawaban((prev) => ({ ...prev, [q.id]: star }))
                            }
                            className={`text-2xl transition ${active
                              ? "text-yellow-400 scale-110"
                              : "text-gray-600 hover:text-yellow-300"
                              }`}
                          >
                            <FaStar />
                          </button>
                        );
                      })}
                      {jawaban[q.id] ? (
                        <span className="text-xs text-yellow-400 font-bold ml-2">
                          {jawaban[q.id]} / 5
                        </span>
                      ) : null}
                    </div>
                  )}

                  {q.tipe === "IMAGE" && (
                    <div className="space-y-2">
                      <label className="btn btn-secondary inline-flex items-center gap-2 text-xs cursor-pointer">
                        <FaUpload />{" "}
                        {uploadingFieldId === q.id
                          ? "Mengunggah..."
                          : jawaban[q.id]
                            ? "Ganti Foto"
                            : "Upload Foto / Gambar"}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          disabled={uploadingFieldId === q.id}
                          onChange={(e) => handleUploadAngketImage(q.id, e)}
                        />
                      </label>
                      {typeof jawaban[q.id] === "string" && jawaban[q.id] && (
                        <div className="flex items-center gap-3 pt-1">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={jawaban[q.id] as string}
                            alt="Upload Angket"
                            className="w-20 h-20 object-cover rounded border border-gray-700"
                          />
                          <span className="text-xs text-emerald-400 font-semibold">
                            ✓ Gambar berhasil diunggah
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}

              <div className="flex justify-end gap-2 pt-4 border-t border-border">
                <button
                  type="button"
                  onClick={() => setAngketTarget(null)}
                  className="btn btn-secondary text-sm"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submittingAngket || Boolean(uploadingFieldId)}
                  className="btn btn-primary text-sm font-bold"
                >
                  {submittingAngket ? "Mengirim..." : "Kirim Angket"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL PREVIEW & DOWNLOAD SYAHADAH F4 LANDSCAPE */}
      {previewSyahadah && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-2 sm:p-4 print:p-0 print:bg-white print:static print:block"
          onClick={() => setPreviewSyahadah(null)}
        >
          <div
            className="bg-surface border border-border rounded-xl max-w-5xl w-full p-3 sm:p-5 space-y-3 sm:space-y-4 max-h-[96vh] overflow-y-auto print:border-0 print:p-0 print:max-w-none print:max-h-none print:bg-white print:overflow-visible"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header Modal */}
            <div className="no-print flex items-start sm:items-center justify-between gap-2 border-b border-border pb-2.5 sm:pb-3">
              <div className="min-w-0">
                <h2 className="text-sm sm:text-lg font-bold text-white truncate">
                  Preview Syahadah — {previewSyahadah.programNama}
                </h2>
                <p className="text-[11px] sm:text-xs text-gray-400 truncate">
                  {previewSyahadah.namaLengkap} · {previewSyahadah.periodeNama}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {/* Tombol aksi lengkap di Desktop */}
                <a
                  href={`/verifikasi/${previewSyahadah.pendaftaranId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hidden sm:inline-flex btn btn-secondary text-xs font-bold items-center gap-1.5"
                >
                  <FaExternalLinkAlt size={11} /> Verifikasi QR
                </a>
                <button
                  type="button"
                  disabled={Boolean(downloadingType)}
                  onClick={() => handleDownloadSyahadah("png")}
                  className="hidden sm:inline-flex btn bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold items-center gap-1.5 disabled:opacity-50"
                >
                  <FaFileImage />{" "}
                  {downloadingType === "png" ? "Menyiapkan PNG..." : "Download PNG"}
                </button>
                <button
                  type="button"
                  disabled={Boolean(downloadingType)}
                  onClick={() => handleDownloadSyahadah("pdf")}
                  className="hidden sm:inline-flex btn btn-primary text-xs font-bold items-center gap-1.5 disabled:opacity-50"
                >
                  <FaFilePdf />{" "}
                  {downloadingType === "pdf" ? "Menyiapkan PDF..." : "Download PDF"}
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewSyahadah(null)}
                  aria-label="Tutup preview"
                  className="p-2 rounded-lg bg-gray-800/80 sm:bg-transparent text-gray-300 hover:text-white"
                >
                  <FaTimes />
                </button>
              </div>
            </div>

            {/* Area Preview Responsif (otomatis menyesuaikan layar HP maupun Desktop) */}
            <div
              ref={previewWrapRef}
              className="w-full overflow-hidden flex justify-center items-center py-1 print:overflow-visible print:block print:py-0"
            >
              <div
                style={{
                  width: `${Math.round(EMARKAZ_SYAHADAH_W_PX * previewScale)}px`,
                  height: `${Math.round(EMARKAZ_SYAHADAH_H_PX * previewScale)}px`,
                }}
                className="relative overflow-hidden rounded-md shadow-2xl ring-1 ring-white/10 print:!w-auto print:!h-auto print:rounded-none print:shadow-none print:ring-0"
              >
                <div
                  ref={syahadahDocRef}
                  className="emarkaz-print-stage-wrap relative overflow-hidden bg-white"
                  style={{
                    width: `${EMARKAZ_SYAHADAH_W_MM}mm`,
                    height: `${EMARKAZ_SYAHADAH_H_MM}mm`,
                    transform: `scale(${previewScale})`,
                    transformOrigin: "top left",
                  }}
                >
                  <SyahadahOnlineDocument
                    data={previewSyahadah.docData}
                    qrUrl={getQrUrl(previewSyahadah.pendaftaranId)}
                    layout={previewSyahadah.layout}
                    meta={previewSyahadah.meta}
                  />
                </div>
              </div>
            </div>

            {/* Tombol Download Khusus HP (Preview + Download PDF / PNG) */}
            <div className="no-print sm:hidden space-y-2 pt-2 border-t border-border">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={Boolean(downloadingType)}
                  onClick={() => handleDownloadSyahadah("pdf")}
                  className="btn btn-primary w-full text-xs font-bold py-2.5 px-3 disabled:opacity-50"
                >
                  <FaFilePdf />{" "}
                  {downloadingType === "pdf" ? "Menyiapkan..." : "Download PDF"}
                </button>
                <button
                  type="button"
                  disabled={Boolean(downloadingType)}
                  onClick={() => handleDownloadSyahadah("png")}
                  className="btn bg-emerald-600 hover:bg-emerald-700 text-white w-full text-xs font-bold py-2.5 px-3 disabled:opacity-50"
                >
                  <FaFileImage />{" "}
                  {downloadingType === "png" ? "Menyiapkan..." : "Download PNG"}
                </button>
              </div>
              <p className="text-[11px] text-center text-gray-400">
                File PDF/PNG yang diunduh tetap beresolusi penuh (F4 Landscape).
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
