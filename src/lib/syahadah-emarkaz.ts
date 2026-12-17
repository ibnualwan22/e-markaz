// Konfigurasi Syahadah Online E-Markaz (F4 Landscape 330 × 215 mm) + Angket + Format Nilai

export const EMARKAZ_SYAHADAH_W_MM = 330;
export const EMARKAZ_SYAHADAH_H_MM = 215;
// 1mm = 3.7795275591 px (96 DPI)
export const EMARKAZ_SYAHADAH_W_PX = Math.round(EMARKAZ_SYAHADAH_W_MM * 3.7795275591); // 1247
export const EMARKAZ_SYAHADAH_H_PX = Math.round(EMARKAZ_SYAHADAH_H_MM * 3.7795275591); // 813

export const ONLINE_LAYOUT_ELEMENT_KEYS = [
  "paragrafPembuka",
  "namaSantri",
  "pengantarProgram",
  "teksProgram",
  "teksPeriode",
  "rataRata",
  "doaPenutup",
  // Blok TTD Kiri (Mudir)
  "jabatanKiri",
  "stempelKiri",
  "ttdKiri",
  "namaKiri",
  // Blok TTD Kanan (Aminah Manahij)
  "jabatanKanan",
  "ttdKanan",
  "namaKanan",
  // Lainnya
  "tanggalCetak",
  "qrCode",
] as const;

export type OnlineLayoutElementKey = (typeof ONLINE_LAYOUT_ELEMENT_KEYS)[number];

export type OnlineElementOffset = {
  offsetX: number; // mm
  offsetY: number; // mm
  fontSize?: number; // pt (untuk semua elemen teks & label QR)
  qrSize?: number; // px (khusus elemen qrCode, default 100px mengikuti ijazah-sample)
};

export const DEFAULT_ONLINE_QR_SIZE = 100;
export const MIN_ONLINE_QR_SIZE = 48;
export const MAX_ONLINE_QR_SIZE = 220;

export type OnlineLayoutData = Record<OnlineLayoutElementKey, OnlineElementOffset>;

export const ONLINE_TEXT_LAYOUT_ELEMENT_KEYS: readonly OnlineLayoutElementKey[] = [
  "paragrafPembuka",
  "namaSantri",
  "pengantarProgram",
  "teksProgram",
  "teksPeriode",
  "rataRata",
  "doaPenutup",
  "jabatanKiri",
  "namaKiri",
  "jabatanKanan",
  "namaKanan",
  "tanggalCetak",
  "qrCode",
];

// Disamakan dengan Syahadah Reguler F4 Landscape (ijazah-sample/src/lib/syahadah-layout.ts & syahadah-document.tsx)
export const DEFAULT_ONLINE_ELEMENT_FONT_SIZE: Partial<Record<OnlineLayoutElementKey, number>> = {
  paragrafPembuka: 18,
  namaSantri: 32,
  pengantarProgram: 18,
  teksProgram: 18,
  teksPeriode: 18,
  rataRata: 20,
  doaPenutup: 20,
  jabatanKiri: 18,
  namaKiri: 18,
  jabatanKanan: 18,
  namaKanan: 18,
  tanggalCetak: 18,
  qrCode: 14,
};

export const ONLINE_ELEMENT_LABELS: Record<OnlineLayoutElementKey, string> = {
  paragrafPembuka: "Paragraf Pembuka",
  namaSantri: "Nama Peserta",
  pengantarProgram: "Pengantar Program",
  teksProgram: "Nama Program",
  teksPeriode: "Teks Periode",
  rataRata: "Rata-rata Nilai",
  doaPenutup: "Doa Penutup",
  jabatanKiri: "Jabatan Kiri (Mudir)",
  stempelKiri: "Stempel Kiri",
  ttdKiri: "TTD Kiri",
  namaKiri: "Nama Kiri",
  jabatanKanan: "Jabatan Kanan",
  ttdKanan: "TTD Kanan",
  namaKanan: "Nama Kanan",
  tanggalCetak: "Tanggal Cetak",
  qrCode: "QR Code",
};

export const DEFAULT_SYAHADAH_META = {
  backgroundUrl: "/images/syahadah-online.webp",
  jabatanKiri: "الرئيسة العامة المركز العربية عن بعد",
  namaKiri: "رحمواتي، الماجيستير",
  jabatanKanan: "أمينة المناهج للتعليم عن بعد",
  namaKanan: "إسما يونيا ساري",
  jabatanMudirIndo: "Mudir Markaz Arabiyah",
  namaMudirIndo: "Rahmawati, M.Pd",
  stempelUrl: "/images/stamp.png",
  ttdKiriUrl: "/images/ttd-kiri.png",
  ttdKananUrl: "/images/ttd-kanan.png",
};

const LEGACY_SYAHADAH_DEFAULTS: Partial<
  Record<keyof typeof DEFAULT_SYAHADAH_META, readonly string[]>
> = {
  jabatanKiri: ["الرئيس العام لمركز العربية"],
  namaKiri: ["ريكو أندريان البكالوريوس"],
  namaMudirIndo: ["Rico Andrian, S.Pd"],
  ttdKiriUrl: ["/images/signature.png"],
  ttdKananUrl: ["/images/signature.png"],
};

export type SyahadahMetaFields = Partial<
  Record<keyof typeof DEFAULT_SYAHADAH_META, string | null | undefined>
>;

export function pickSyahadahMetaField<K extends keyof typeof DEFAULT_SYAHADAH_META>(
  key: K,
  ...candidates: Array<string | null | undefined>
): string {
  const legacyValues: readonly string[] = LEGACY_SYAHADAH_DEFAULTS[key] ?? [];
  for (const raw of candidates) {
    const val = typeof raw === "string" ? raw.trim() : "";
    if (!val) continue;
    if (legacyValues.includes(val)) continue;
    return val;
  }
  return DEFAULT_SYAHADAH_META[key];
}

export function normalizeSyahadahMetaForSave<K extends keyof typeof DEFAULT_SYAHADAH_META>(
  key: K,
  raw: unknown,
): string | null {
  const val = typeof raw === "string" ? raw.trim() : "";
  if (!val || val === DEFAULT_SYAHADAH_META[key]) return null;
  const legacyValues: readonly string[] = LEGACY_SYAHADAH_DEFAULTS[key] ?? [];
  if (legacyValues.includes(val)) return null;
  return val;
}

export function resolveSyahadahMeta(
  ...sources: Array<SyahadahMetaFields | null | undefined>
): typeof DEFAULT_SYAHADAH_META {
  const pick = <K extends keyof typeof DEFAULT_SYAHADAH_META>(key: K) =>
    pickSyahadahMetaField(key, ...sources.map((s) => s?.[key]));
  return {
    backgroundUrl: pick("backgroundUrl"),
    jabatanKiri: pick("jabatanKiri"),
    namaKiri: pick("namaKiri"),
    jabatanKanan: pick("jabatanKanan"),
    namaKanan: pick("namaKanan"),
    jabatanMudirIndo: pick("jabatanMudirIndo"),
    namaMudirIndo: pick("namaMudirIndo"),
    stempelUrl: pick("stempelUrl"),
    ttdKiriUrl: pick("ttdKiriUrl"),
    ttdKananUrl: pick("ttdKananUrl"),
  };
}

export function getDefaultOnlineLayout(): OnlineLayoutData {
  const layout: Partial<OnlineLayoutData> = {};
  for (const key of ONLINE_LAYOUT_ELEMENT_KEYS) {
    layout[key] = { offsetX: 0, offsetY: 0 };
  }
  layout.namaSantri = { offsetX: 0, offsetY: 0, fontSize: 32 };
  return layout as OnlineLayoutData;
}

export function mergeOnlineLayout(
  saved?: Partial<Record<string, Partial<OnlineElementOffset>>> | null,
): OnlineLayoutData {
  const base = getDefaultOnlineLayout();
  if (!saved || typeof saved !== "object") return base;
  for (const key of ONLINE_LAYOUT_ELEMENT_KEYS) {
    const row = saved[key];
    if (row && typeof row === "object") {
      base[key] = {
        ...base[key],
        offsetX: typeof row.offsetX === "number" ? row.offsetX : base[key].offsetX,
        offsetY: typeof row.offsetY === "number" ? row.offsetY : base[key].offsetY,
        ...(typeof row.fontSize === "number" ? { fontSize: row.fontSize } : {}),
        ...(typeof row.qrSize === "number" ? { qrSize: row.qrSize } : {}),
      };
    }
  }
  return base;
}

const ARABIC_DIGITS = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];
const ARABIC_SCRIPT_REGEX =
  /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

export function hasArabicText(val: string | null | undefined): boolean {
  return Boolean(val && ARABIC_SCRIPT_REGEX.test(val));
}

export function convertToArabicNumerals(val: number | string): string {
  return String(val).replace(/[0-9]/g, (d) => ARABIC_DIGITS[Number(d)] ?? d);
}

/**
 * Format nama program untuk syahadah:
 * - Jika mengandung huruf Arab (mis. "الكلام 1" / "المحادثة ١"), seluruh digit 0–9 dikonversi ke angka Arab-Indic (٠–٩)
 *   dan diberi arah RTL terisolasi agar angka tidak terbalik.
 * - Jika pure Latin (mis. "E-Kalam 1"), angka Latin dipertahankan dengan arah LTR terisolasi.
 */
export function formatSyahadahProgramName(
  programArab?: string | null,
  programIndo?: string | null,
): { text: string; isArabic: boolean } {
  const raw = (programArab || programIndo || "").trim();
  if (!raw) return { text: "", isArabic: false };
  if (hasArabicText(raw)) {
    return { text: convertToArabicNumerals(raw), isArabic: true };
  }
  return { text: raw, isArabic: false };
}

export function getPredikatNilai(nilai: number | null | undefined): {
  indo: string;
  arab: string;
} {
  if (nilai === null || nilai === undefined || Number.isNaN(nilai)) {
    return { indo: "-", arab: "-" };
  }
  const n = Math.round(nilai);
  if (n >= 90) return { indo: "Mumtaz (Sangat Baik)", arab: "ممتاز" };
  if (n >= 80) return { indo: "Jayyid Jiddan (Baik Sekali)", arab: "جيد جداً" };
  if (n >= 70) return { indo: "Jayyid (Baik)", arab: "جيد" };
  if (n >= 60) return { indo: "Maqbul (Cukup)", arab: "مقبول" };
  return { indo: "Musyarokah (Keikutsertaan)", arab: "مشاركة" };
}

export type AngketTipe =
  | "SHORT_TEXT"
  | "LONG_TEXT"
  | "RADIO"
  | "CHECKBOX"
  | "DROPDOWN"
  | "RATING"
  | "IMAGE";

export const ANGKET_TIPE_OPTIONS: { value: AngketTipe; label: string }[] = [
  { value: "SHORT_TEXT", label: "Jawaban Singkat (Teks)" },
  { value: "LONG_TEXT", label: "Paragraf (Teks Panjang)" },
  { value: "RADIO", label: "Pilihan Ganda (Pilih 1)" },
  { value: "CHECKBOX", label: "Kotak Centang (Pilih Banyak)" },
  { value: "DROPDOWN", label: "Dropdown" },
  { value: "RATING", label: "Rating Bintang (1–5)" },
  { value: "IMAGE", label: "Upload Gambar / Foto" },
];
