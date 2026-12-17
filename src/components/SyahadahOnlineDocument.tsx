"use client";

import React from "react";
import { QRCodeCanvas } from "qrcode.react";
import {
  DEFAULT_ONLINE_ELEMENT_FONT_SIZE,
  DEFAULT_ONLINE_QR_SIZE,
  DEFAULT_SYAHADAH_META,
  EMARKAZ_SYAHADAH_H_MM,
  EMARKAZ_SYAHADAH_W_MM,
  MAX_ONLINE_QR_SIZE,
  MIN_ONLINE_QR_SIZE,
  convertToArabicNumerals,
  formatSyahadahProgramName,
  getDefaultOnlineLayout,
  hasArabicText,
  pickSyahadahMetaField,
  type OnlineLayoutData,
  type OnlineLayoutElementKey,
} from "@/lib/syahadah-emarkaz";

export type SyahadahOnlineDocData = {
  pendaftaranId: string;
  nama: string;
  programIndo: string;
  programArab: string;
  periodeAwalArab: string;
  periodeAkhirArab: string;
  tglCetakArab: string;
  nilai: number | null;
  isMusyarokah: boolean;
};

export type SyahadahMetaConfig = {
  backgroundUrl?: string | null;
  jabatanKiri?: string | null;
  namaKiri?: string | null;
  jabatanKanan?: string | null;
  namaKanan?: string | null;
  stempelUrl?: string | null;
  ttdKiriUrl?: string | null;
  ttdKananUrl?: string | null;
};

type Props = {
  data: SyahadahOnlineDocData;
  qrUrl: string;
  layout?: OnlineLayoutData;
  meta?: SyahadahMetaConfig;
  editorMode?: boolean;
  selectedElement?: OnlineLayoutElementKey | null;
  onSelectElement?: (key: OnlineLayoutElementKey | null) => void;
};

export const EMARKAZ_SYAHADAH_PRINT_CSS = `
@page {
  size: ${EMARKAZ_SYAHADAH_W_MM}mm ${EMARKAZ_SYAHADAH_H_MM}mm;
  margin: 0;
}
@media print {
  html, body {
    margin: 0 !important;
    padding: 0 !important;
    background: #ffffff !important;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }
  .no-print {
    display: none !important;
  }
  .emarkaz-print-stage-wrap {
    transform: none !important;
    width: ${EMARKAZ_SYAHADAH_W_MM}mm !important;
    height: ${EMARKAZ_SYAHADAH_H_MM}mm !important;
    margin: 0 !important;
    padding: 0 !important;
    box-shadow: none !important;
  }
}
`;

function computeAutofitFontPt(nama: string, basePt: number): number {
  const len = (nama || "").trim().length;
  if (len <= 22) return basePt;
  if (len <= 28) return Math.max(20, Math.round(basePt * 0.88));
  if (len <= 35) return Math.max(18, Math.round(basePt * 0.76));
  return Math.max(15, Math.round(basePt * 0.65));
}

export default function SyahadahOnlineDocument({
  data,
  qrUrl,
  layout,
  meta,
  editorMode,
  selectedElement,
  onSelectElement,
}: Props) {
  const lo = layout || getDefaultOnlineLayout();
  const bgSrc = pickSyahadahMetaField("backgroundUrl", meta?.backgroundUrl);
  const isTurats = data.programIndo.toLowerCase().includes("turats");

  const resolvedJabatanKiri = pickSyahadahMetaField("jabatanKiri", meta?.jabatanKiri);
  const jabatanKiri =
    isTurats && resolvedJabatanKiri === DEFAULT_SYAHADAH_META.jabatanKiri
      ? "الرئيس العام لمركز التراث"
      : resolvedJabatanKiri;
  const namaKiri = pickSyahadahMetaField("namaKiri", meta?.namaKiri);
  const jabatanKanan = pickSyahadahMetaField("jabatanKanan", meta?.jabatanKanan);
  const namaKanan = pickSyahadahMetaField("namaKanan", meta?.namaKanan);
  const stempelUrl = pickSyahadahMetaField("stempelUrl", meta?.stempelUrl);
  const ttdKiriUrl = pickSyahadahMetaField("ttdKiriUrl", meta?.ttdKiriUrl);
  const ttdKananUrl = pickSyahadahMetaField("ttdKananUrl", meta?.ttdKananUrl);

  const isMusyarokah = data.isMusyarokah || data.nilai === null;
  const nilaiArab =
    !isMusyarokah && data.nilai !== null
      ? convertToArabicNumerals(Math.round(data.nilai))
      : "";
  const fontPt = (key: OnlineLayoutElementKey, fallback: number) =>
    lo[key]?.fontSize ?? DEFAULT_ONLINE_ELEMENT_FONT_SIZE[key] ?? fallback;

  const namaFontPt = computeAutofitFontPt(
    data.nama,
    fontPt("namaSantri", 32),
  );
  const qrPx = Math.max(
    MIN_ONLINE_QR_SIZE,
    Math.min(MAX_ONLINE_QR_SIZE, Math.round(lo.qrCode.qrSize ?? DEFAULT_ONLINE_QR_SIZE)),
  );
  const qrLogoPx = Math.max(16, Math.round(qrPx * 0.32));
  const qrBoxPx = isTurats ? Math.round(qrPx * 1.38) : qrPx;
  const qrFrameInsetPx = Math.round(qrPx * 0.16);
  const programDisplay = formatSyahadahProgramName(data.programArab, data.programIndo);
  const periodeAwalDisplay = hasArabicText(data.periodeAwalArab)
    ? convertToArabicNumerals(data.periodeAwalArab)
    : data.periodeAwalArab;
  const periodeAkhirDisplay = hasArabicText(data.periodeAkhirArab)
    ? convertToArabicNumerals(data.periodeAkhirArab)
    : data.periodeAkhirArab;
  const tglCetakDisplay = hasArabicText(data.tglCetakArab)
    ? convertToArabicNumerals(data.tglCetakArab)
    : data.tglCetakArab;

  const ep = (
    key: OnlineLayoutElementKey,
    baseStyle: React.CSSProperties,
  ): {
    style: React.CSSProperties;
    onClick?: (e: React.MouseEvent) => void;
    title?: string;
  } => {
    if (!editorMode) return { style: baseStyle };
    const isSel = selectedElement === key;
    return {
      title: key,
      onClick: (e: React.MouseEvent) => {
        e.stopPropagation();
        onSelectElement?.(key);
      },
      style: {
        ...baseStyle,
        cursor: "pointer",
        outline: isSel
          ? "2px solid #2563eb"
          : "1px dashed rgba(37, 99, 235, 0.35)",
        outlineOffset: "2px",
        backgroundColor: isSel ? "rgba(37, 99, 235, 0.08)" : undefined,
      },
    };
  };

  return (
    <div
      id="syahadah-online-doc"
      style={{
        width: `${EMARKAZ_SYAHADAH_W_MM}mm`,
        height: `${EMARKAZ_SYAHADAH_H_MM}mm`,
        position: "relative",
        overflow: "hidden",
        fontFamily: "var(--font-amiri), 'Amiri', 'Traditional Arabic', Georgia, serif",
        background: "#ffffff",
        backgroundColor: "#ffffff",
        color: "#1a0e00",
        colorScheme: "light",
        forcedColorAdjust: "none",
        WebkitTextSizeAdjust: "none",
        textSizeAdjust: "none",
        WebkitPrintColorAdjust: "exact",
        printColorAdjust: "exact",
        flexShrink: 0,
      }}
      onClick={() => editorMode && onSelectElement?.(null)}
    >
      {/* Background F4 Landscape */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={bgSrc}
        alt="Background Syahadah"
        crossOrigin="anonymous"
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          objectFit: "fill",
          zIndex: 0,
          pointerEvents: "none",
          display: "block",
        }}
      />

      {/* Crosshair Editor */}
      {editorMode && (
        <>
          <div
            data-editor-only="true"
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: "50%",
              width: "1px",
              borderLeft: "1px dashed rgba(59,130,246,0.5)",
              zIndex: 1,
              pointerEvents: "none",
            }}
          />
          <div
            data-editor-only="true"
            style={{
              position: "absolute",
              top: "50%",
              left: 0,
              right: 0,
              height: "1px",
              borderTop: "1px dashed rgba(59,130,246,0.5)",
              zIndex: 1,
              pointerEvents: "none",
            }}
          />
        </>
      )}

      {/* QR Code Verifikasi */}
      <div
        {...ep("qrCode", {
          position: "absolute",
          bottom: `calc(18mm + ${-lo.qrCode.offsetY}mm)`,
          left: `calc(10mm + ${lo.qrCode.offsetX}mm)`,
          zIndex: 3,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
        })}
      >
        <p
          style={{
            fontSize: `${fontPt("qrCode", 14)}pt`,
            color: "#000000",
            textAlign: "center",
            marginBottom: "3mm",
            marginTop: 0,
            direction: "rtl",
          }}
        >
          امسح الكود للتحقق من الأصالة
        </p>
        <div
          style={{
            position: "relative",
            width: `${qrBoxPx}px`,
            height: `${qrBoxPx}px`,
          }}
        >
          {isTurats && (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src="/images/bingkai-turats.png"
              alt=""
              style={{
                position: "absolute",
                inset: `-${qrFrameInsetPx}px`,
                width: `${qrBoxPx + qrFrameInsetPx * 2}px`,
                height: `${qrBoxPx + qrFrameInsetPx * 2}px`,
                objectFit: "contain",
                zIndex: 0,
                pointerEvents: "none",
              }}
            />
          )}
          <div
            style={{
              position: "relative",
              zIndex: 1,
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              width: "100%",
              height: "100%",
            }}
          >
            <QRCodeCanvas
              value={qrUrl}
              size={qrPx}
              level="H"
              imageSettings={{
                src: isTurats ? "/images/logo-turats.png" : "/images/logo.png",
                height: qrLogoPx,
                width: qrLogoPx,
                excavate: true,
              }}
            />
          </div>
        </div>
      </div>

      {/* Konten Utama (RTL) */}
      <div
        dir="rtl"
        style={{
          position: "absolute",
          top: "62mm",
          left: "50%",
          transform: "translateX(-50%)",
          width: "200mm",
          bottom: "10mm",
          zIndex: 3,
          display: "flex",
          flexDirection: "column",
          overflow: "visible",
        }}
      >
        {/* Paragraf Pembuka */}
        <div
          {...ep("paragrafPembuka", {
            fontSize: `${fontPt("paragrafPembuka", 18)}pt`,
            lineHeight: 1.65,
            color: "#1a0e00",
            textAlign: "center",
            marginBottom: "2mm",
            marginTop: 0,
            transform: `translate(${lo.paragrafPembuka.offsetX}mm, ${lo.paragrafPembuka.offsetY}mm)`,
            position: "relative",
          })}
        >
          <p dir="rtl" style={{ textAlign: "center", margin: 0 }}>
            بعد الوصية بتقوى الله واتباع سنة رسول الله، قرر{" "}
            {isTurats ? "مركز التراث" : "مركز العربية"} بباري كديري إندونيسيا،
            <br />
            منح شهادة الاستكمال للطالب/الطالبة :
          </p>
        </div>

        {/* Nama Peserta */}
        <div
          dir="ltr"
          {...ep("namaSantri", {
            textAlign: "center",
            marginBottom: "1mm",
            transform: `translate(${lo.namaSantri.offsetX}mm, ${lo.namaSantri.offsetY}mm)`,
            position: "relative",
          })}
        >
          <div
            style={{
              fontSize: `${namaFontPt}pt`,
              fontWeight: 900,
              color: "#1a6b1a",
              fontFamily: "Georgia, 'Times New Roman', serif",
              letterSpacing: "0.01em",
              lineHeight: 1.15,
              whiteSpace: "nowrap",
            }}
          >
            {data.nama}
          </div>
        </div>

        {/* Pengantar Program */}
        <p
          {...ep("pengantarProgram", {
            fontSize: `${fontPt("pengantarProgram", 18)}pt`,
            lineHeight: 1.65,
            color: "#1a0e00",
            textAlign: "center",
            margin: 0,
            transform: `translate(${lo.pengantarProgram.offsetX}mm, ${lo.pengantarProgram.offsetY}mm)`,
            position: "relative",
          })}
        >
          وذلك لإكماله/لإكمالها الدراسات والامتحانات التي أقيمت في
        </p>

        {/* Nama Program */}
        <p
          {...ep("teksProgram", {
            fontSize: `${fontPt("teksProgram", 18)}pt`,
            lineHeight: 1.65,
            color: "#1a0e00",
            textAlign: "center",
            margin: 0,
            transform: `translate(${lo.teksProgram.offsetX}mm, ${lo.teksProgram.offsetY}mm)`,
            position: "relative",
          })}
        >
          برنامج{" "}
          <strong
            dir={programDisplay.isArabic ? "rtl" : "ltr"}
            style={{ color: "#8B1A1A", unicodeBidi: "isolate" }}
          >
            {programDisplay.text}
          </strong>
        </p>

        {/* Teks Periode */}
        <p
          {...ep("teksPeriode", {
            fontSize: `${fontPt("teksPeriode", 18)}pt`,
            lineHeight: 1.65,
            fontWeight: 700,
            textAlign: "center",
            margin: 0,
            transform: `translate(${lo.teksPeriode.offsetX}mm, ${lo.teksPeriode.offsetY}mm)`,
            position: "relative",
          })}
        >
          <span style={{ color: "#1a0e00" }}>التي تقام خلال فترات </span>
          <strong style={{ color: "#8B1A1A" }}>{periodeAwalDisplay}</strong>
          <span style={{ color: "#8B1A1A" }}> – </span>
          <strong style={{ color: "#8B1A1A" }}>{periodeAkhirDisplay}</strong>
        </p>

        {/* Rata-rata Nilai */}
        {!isMusyarokah && nilaiArab && (
          <p
            {...ep("rataRata", {
              fontSize: `${fontPt("rataRata", 20)}pt`,
              lineHeight: 1.65,
              color: "#1a0e00",
              textAlign: "center",
              margin: 0,
              transform: `translate(${lo.rataRata.offsetX}mm, ${lo.rataRata.offsetY}mm)`,
              position: "relative",
            })}
          >
            بمعدل تراكمي عام (<strong>{nilaiArab}</strong>)
          </p>
        )}

        {/* Doa Penutup */}
        <p
          {...ep("doaPenutup", {
            fontSize: `${fontPt("doaPenutup", 20)}pt`,
            lineHeight: 1.65,
            color: "#1a0e00",
            textAlign: "center",
            margin: 0,
            transform: `translate(${lo.doaPenutup.offsetX}mm, ${lo.doaPenutup.offsetY}mm)`,
            position: "relative",
          })}
        >
          نسأل الله أن يوفقه/يوفقها لخدمة الإسلام والعلم
        </p>

        {/* Area Tanda Tangan */}
        <div
          style={{
            marginTop: "auto",
            position: "relative",
            height: "42mm",
            flexShrink: 0,
          }}
        >
          {/* KIRI: Jabatan */}
          <p
            {...ep("jabatanKiri", {
              position: "absolute",
              left: `calc(2mm + ${lo.jabatanKiri.offsetX}mm)`,
              top: `calc(0mm + ${lo.jabatanKiri.offsetY}mm)`,
              fontSize: `${fontPt("jabatanKiri", 18)}pt`,
              color: "#1a0e00",
              fontWeight: 500,
              margin: 0,
              whiteSpace: "nowrap",
              direction: "rtl",
              zIndex: 4,
            })}
          >
            {jabatanKiri}
          </p>

          {/* KIRI: Stempel */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={stempelUrl}
            alt="Stempel"
            crossOrigin="anonymous"
            {...ep("stempelKiri", {
              position: "absolute",
              left: `calc(10mm + ${lo.stempelKiri.offsetX}mm)`,
              top: `calc(6mm + ${lo.stempelKiri.offsetY}mm)`,
              height: "36mm",
              objectFit: "contain",
              opacity: 0.88,
              zIndex: 3,
            })}
          />

          {/* KIRI: TTD */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={ttdKiriUrl}
            alt="TTD Kiri"
            crossOrigin="anonymous"
            {...ep("ttdKiri", {
              position: "absolute",
              left: `calc(10mm + ${lo.ttdKiri.offsetX}mm)`,
              top: `calc(6mm + ${lo.ttdKiri.offsetY}mm)`,
              height: "36mm",
              objectFit: "contain",
              zIndex: 2,
            })}
          />

          {/* KIRI: Nama */}
          <p
            {...ep("namaKiri", {
              position: "absolute",
              left: `calc(2mm + ${lo.namaKiri.offsetX}mm)`,
              bottom: `calc(0mm + ${-lo.namaKiri.offsetY}mm)`,
              fontSize: `${fontPt("namaKiri", 18)}pt`,
              fontWeight: 400,
              color: "#1a0e00",
              margin: 0,
              whiteSpace: "nowrap",
              direction: "rtl",
              zIndex: 4,
            })}
          >
            {namaKiri}
          </p>

          {/* KANAN: Jabatan */}
          <p
            {...ep("jabatanKanan", {
              position: "absolute",
              right: `calc(2mm + ${-lo.jabatanKanan.offsetX}mm)`,
              top: `calc(0mm + ${lo.jabatanKanan.offsetY}mm)`,
              fontSize: `${fontPt("jabatanKanan", 18)}pt`,
              color: "#1a0e00",
              fontWeight: 500,
              margin: 0,
              whiteSpace: "nowrap",
              direction: "rtl",
              zIndex: 4,
            })}
          >
            {jabatanKanan}
          </p>

          {/* KANAN: TTD */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={ttdKananUrl}
            alt="TTD Kanan"
            crossOrigin="anonymous"
            {...ep("ttdKanan", {
              position: "absolute",
              right: `calc(10mm + ${-lo.ttdKanan.offsetX}mm)`,
              top: `calc(6mm + ${lo.ttdKanan.offsetY}mm)`,
              height: "36mm",
              objectFit: "contain",
              zIndex: 2,
            })}
          />

          {/* KANAN: Nama */}
          <p
            {...ep("namaKanan", {
              position: "absolute",
              right: `calc(2mm + ${-lo.namaKanan.offsetX}mm)`,
              bottom: `calc(0mm + ${-lo.namaKanan.offsetY}mm)`,
              fontSize: `${fontPt("namaKanan", 18)}pt`,
              fontWeight: 400,
              color: "#1a0e00",
              margin: 0,
              whiteSpace: "nowrap",
              direction: "rtl",
              zIndex: 4,
            })}
          >
            {namaKanan}
          </p>
        </div>
      </div>

      {/* Tanggal Cetak */}
      <div
        {...ep("tanggalCetak", {
          position: "absolute",
          bottom: `calc(8mm + ${-lo.tanggalCetak.offsetY}mm)`,
          left: `calc(45% + ${lo.tanggalCetak.offsetX}mm)`,
          transform: "translateX(-50%)",
          zIndex: 4,
          direction: "rtl",
        })}
      >
        <p
          style={{
            fontSize: `${fontPt("tanggalCetak", 18)}pt`,
            color: "#1a0e00",
            margin: 0,
            whiteSpace: "nowrap",
          }}
        >
          {tglCetakDisplay} م
        </p>
      </div>
    </div>
  );
}
