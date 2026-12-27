// Helper terpusat untuk nomor & format pesan konfirmasi ke Admin Online E-Markaz (client-safe)

export const ADMIN_ONLINE_WA_NUMBER = "628980837788";
export const ADMIN_ONLINE_WA_DISPLAY = "+62 898-0837-788";

export const PAYMENT_BANK_NAME = "Bank BRI";
export const PAYMENT_BANK_ACCOUNT = "0555-0100-1126-567";
export const PAYMENT_BANK_HOLDER = "Markaz Arabiyah";

export interface AdminKonfirmasiParams {
  namaLengkap: string;
  programNama: string;
  periodeNama?: string | null;
  totalBiaya: number;
  kodeUnik: number;
  isDaftarUlang?: boolean;
  sudahUploadBukti?: boolean;
  username?: string | null;
}

/**
 * Format pesan konfirmasi pembayaran dari santri/pendaftar ke Admin Online.
 * Selalu menyertakan nama program secara konsisten.
 */
export function buildAdminKonfirmasiWaMessage(params: AdminKonfirmasiParams): string {
  const nama = params.namaLengkap?.trim() || "-";
  const program = params.programNama?.trim() || "-";
  const periode = params.periodeNama?.trim();
  const username = params.username?.trim();
  const totalFormatted = Number(params.totalBiaya || 0).toLocaleString("id-ID");
  const jenis = params.isDaftarUlang ? "daftar ulang" : "pendaftaran baru";
  const statusBukti = params.sudahUploadBukti
    ? "Sudah diunggah di website"
    : "Belum diunggah di website";

  const lines = [
    "Assalamu'alaikum Admin Online E-Markaz,",
    `Saya ingin konfirmasi pembayaran ${jenis}:`,
    "",
    `Nama: ${nama}`,
    `Program: ${program}`,
  ];

  if (periode && periode !== "-") {
    lines.push(`Periode: ${periode}`);
  }
  if (username) {
    lines.push(`Username: ${username}`);
  }

  lines.push(
    `Total Transfer: Rp ${totalFormatted} (kode unik ${params.kodeUnik})`,
    `Bukti Transfer: ${statusBukti}`,
    "",
    "Mohon dibantu verifikasinya. Terima kasih.",
  );

  return lines.join("\n");
}

/**
 * URL WhatsApp siap klik ke Admin Online (+62 898-0837-788) dengan pesan konfirmasi terstandar.
 */
export function buildAdminKonfirmasiWaUrl(params: AdminKonfirmasiParams): string {
  const text = buildAdminKonfirmasiWaMessage(params);
  return `https://wa.me/${ADMIN_ONLINE_WA_NUMBER}?text=${encodeURIComponent(text)}`;
}

/**
 * URL WhatsApp umum untuk menghubungi Admin Online (+62 898-0837-788).
 */
export function buildAdminTanyaWaUrl(pesan?: string): string {
  const text =
    pesan?.trim() ||
    "Assalamu'alaikum Admin Online E-Markaz, saya ingin bertanya tentang pendaftaran program E-Markaz.";
  return `https://wa.me/${ADMIN_ONLINE_WA_NUMBER}?text=${encodeURIComponent(text)}`;
}

/**
 * Memisahkan nominal rupiah menjadi bagian depan dan 3 digit kode unik di belakang
 * agar mudah disorot pada tampilan pembayaran.
 */
export function splitNominalKodeUnik(totalBiaya: number): {
  prefix: string;
  lastThree: string;
} {
  const formatted = Math.max(0, Math.round(totalBiaya)).toLocaleString("id-ID");
  if (formatted.length <= 3) {
    return { prefix: "", lastThree: formatted };
  }
  return {
    prefix: formatted.slice(0, -3),
    lastThree: formatted.slice(-3),
  };
}
