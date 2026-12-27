"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Toast } from "@/lib/swal";
import {
  FaCheckCircle,
  FaClock,
  FaCopy,
  FaExclamationTriangle,
  FaUpload,
  FaWhatsapp,
} from "react-icons/fa";
import {
  ADMIN_ONLINE_WA_DISPLAY,
  PAYMENT_BANK_ACCOUNT,
  PAYMENT_BANK_HOLDER,
  PAYMENT_BANK_NAME,
  buildAdminKonfirmasiWaUrl,
  splitNominalKodeUnik,
} from "@/lib/admin-wa";

export interface PortalPaymentCardProps {
  pendaftaranId: string;
  namaLengkap: string;
  username?: string | null;
  programNama: string;
  periodeNama: string;
  totalBiaya: number;
  kodeUnik: number;
  buktiTransferUrl: string | null;
  isDaftarUlang?: boolean;
}

export default function PortalPaymentCard({
  pendaftaranId,
  namaLengkap,
  username,
  programNama,
  periodeNama,
  totalBiaya,
  kodeUnik,
  buktiTransferUrl: initialBuktiUrl,
  isDaftarUlang = false,
}: PortalPaymentCardProps) {
  const router = useRouter();
  const [savedBuktiUrl, setSavedBuktiUrl] = useState<string | null>(
    initialBuktiUrl,
  );
  const [pendingBuktiUrl, setPendingBuktiUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const activePreviewUrl = pendingBuktiUrl || savedBuktiUrl;
  const sudahUpload = Boolean(savedBuktiUrl);
  const nominalParts = splitNominalKodeUnik(totalBiaya);

  const waUrl = buildAdminKonfirmasiWaUrl({
    namaLengkap,
    programNama,
    periodeNama,
    totalBiaya,
    kodeUnik,
    username,
    isDaftarUlang,
    sudahUploadBukti: sudahUpload,
  });

  const handleCopy = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      Toast.fire({ icon: "success", title: `${label} berhasil disalin` });
    } catch {
      Alert.fire("Info", `Salin manual: ${value}`, "info");
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setErrorMsg("File harus berupa gambar (JPG/PNG/WebP).");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg("Ukuran gambar maksimal 5 MB.");
      return;
    }

    setErrorMsg("");
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok || !data.url) {
        throw new Error(data.error || "Gagal mengunggah foto bukti transfer");
      }
      setPendingBuktiUrl(data.url);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal mengunggah bukti transfer",
      );
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleSaveBukti = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingBuktiUrl) {
      setErrorMsg("Silakan pilih foto bukti transfer terlebih dahulu.");
      return;
    }

    setErrorMsg("");
    setSaving(true);
    try {
      const res = await fetch("/api/portal/bukti-transfer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pendaftaranId,
          buktiTransferUrl: pendingBuktiUrl,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal menyimpan bukti transfer");
      }

      const finalUrl = json.data?.buktiTransferUrl || pendingBuktiUrl;
      setSavedBuktiUrl(finalUrl);
      setPendingBuktiUrl(null);
      Toast.fire({
        icon: "success",
        title: "Bukti transfer berhasil diunggah! Silakan konfirmasi ke Admin Online.",
      });
      router.refresh();
    } catch (err: unknown) {
      Alert.fire(
        "Gagal",
        err instanceof Error ? err.message : "Terjadi kesalahan saat menyimpan",
        "error",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="no-print card border-yellow-500/40 bg-gradient-to-br from-yellow-900/20 to-orange-900/10 p-6 mb-6 space-y-5">
      {/* Header Status */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-yellow-600/30 pb-3">
        <div>
          <h3 className="font-bold text-lg text-yellow-400">
            {sudahUpload
              ? "Menunggu Verifikasi Pembayaran"
              : "Pembayaran Belum Lunas — Upload Bukti Transfer"}
          </h3>
          <p className="text-xs text-gray-300 mt-0.5">
            Program: <strong className="text-white">{programNama}</strong>
            {periodeNama && periodeNama !== "-" ? ` · ${periodeNama}` : ""}
          </p>
        </div>
        {sudahUpload ? (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 w-fit">
            <FaCheckCircle /> Bukti Sudah Diunggah
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 w-fit">
            <FaExclamationTriangle /> Belum Upload Bukti TF
          </span>
        )}
      </div>

      {/* Nominal dengan Kode Unik 3 Digit + Info Rekening */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-black/35 border border-border rounded-lg p-4 space-y-2">
          <p className="text-xs text-gray-400">
            Total yang Harus Ditransfer (termasuk kode unik 3 digit):
          </p>
          <p className="text-2xl sm:text-3xl font-extrabold text-white tabular-nums">
            Rp {nominalParts.prefix}
            <span className="text-yellow-400 underline decoration-yellow-400/80 decoration-2 underline-offset-4">
              {nominalParts.lastThree}
            </span>
          </p>
          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-xs text-yellow-300 font-semibold">
              Kode unik: {kodeUnik}
            </span>
            <button
              type="button"
              onClick={() => handleCopy(String(totalBiaya), "Nominal transfer")}
              className="btn btn-secondary text-xs py-1.5 px-2.5"
            >
              <FaCopy /> Salin Nominal
            </button>
          </div>
        </div>

        <div className="bg-black/35 border border-border rounded-lg p-4 space-y-2 flex flex-col justify-between">
          <div>
            <p className="text-xs text-gray-400">Transfer ke Rekening:</p>
            <p className="font-bold text-white text-base mt-0.5">
              {PAYMENT_BANK_NAME}: {PAYMENT_BANK_ACCOUNT}
            </p>
            <p className="text-sm text-gray-300">a.n. {PAYMENT_BANK_HOLDER}</p>
          </div>
          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={() =>
                handleCopy(
                  PAYMENT_BANK_ACCOUNT.replace(/[^0-9]/g, ""),
                  "Nomor rekening",
                )
              }
              className="btn btn-secondary text-xs py-1.5 px-2.5"
            >
              <FaCopy /> Salin No. Rek
            </button>
          </div>
        </div>
      </div>

      {/* Form Upload / Ganti Bukti Transfer */}
      <form
        onSubmit={handleSaveBukti}
        className="bg-black/30 border border-border rounded-lg p-4 space-y-3"
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <label className="text-sm font-semibold text-white flex items-center gap-2">
            <FaUpload className="text-primary" />
            {sudahUpload
              ? "Bukti Transfer Anda (bisa diganti sebelum diverifikasi)"
              : "Upload Foto Bukti Transfer"}
          </label>
          <span className="text-[11px] text-gray-400">
            Format JPG/PNG/WebP, maks. 5 MB
          </span>
        </div>

        <input
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          disabled={uploading || saving}
          className="form-control text-sm file:bg-primary file:border-none file:px-4 file:py-1.5 file:rounded file:text-white file:cursor-pointer file:mr-4 file:text-xs"
        />

        {uploading && (
          <p className="text-xs text-blue-400">
            Sedang mengunggah gambar bukti transfer...
          </p>
        )}

        {activePreviewUrl && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-black/35 p-3 rounded-lg border border-emerald-700/40">
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activePreviewUrl}
                alt="Bukti Transfer"
                className="w-16 h-16 object-cover rounded border border-gray-700 shrink-0"
              />
              <div className="text-xs space-y-1">
                <p
                  className={
                    pendingBuktiUrl
                      ? "text-amber-300 font-semibold"
                      : "text-emerald-400 font-semibold"
                  }
                >
                  {pendingBuktiUrl
                    ? "Foto baru siap disimpan — klik Simpan Bukti Transfer"
                    : "✓ Bukti transfer tersimpan & menunggu verifikasi admin"}
                </p>
                <a
                  href={activePreviewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-400 hover:underline inline-block"
                >
                  Lihat ukuran penuh ↗
                </a>
              </div>
            </div>

            {pendingBuktiUrl && (
              <button
                type="submit"
                disabled={saving || uploading}
                className="btn btn-primary text-xs font-bold shrink-0"
              >
                {saving ? "Menyimpan..." : "Simpan Bukti Transfer"}
              </button>
            )}
          </div>
        )}

        {!activePreviewUrl && (
          <p className="text-xs text-amber-300/90 flex items-center gap-1.5">
            <FaClock className="shrink-0" />
            Anda belum mengunggah bukti transfer. Pilih foto bukti transfer di
            atas lalu klik simpan.
          </p>
        )}

        {errorMsg && <p className="text-xs text-red-400">{errorMsg}</p>}
      </form>

      {/* Konfirmasi ke Admin Online (+62 898-0837-788) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
        <p className="text-xs text-gray-300 leading-relaxed">
          Sudah transfer &amp; upload bukti? Konfirmasi ke{" "}
          <strong className="text-white">Admin Online</strong> di{" "}
          <strong className="text-emerald-400">{ADMIN_ONLINE_WA_DISPLAY}</strong>{" "}
          agar akun Anda segera diaktifkan.
        </p>
        <a
          href={waUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="btn bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold inline-flex items-center gap-2 shrink-0"
        >
          <FaWhatsapp className="text-base" /> Konfirmasi Admin Online (
          {ADMIN_ONLINE_WA_DISPLAY})
        </a>
      </div>
    </div>
  );
}
