import type { CSSProperties } from "react";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import {
  DEFAULT_SYAHADAH_META,
  getPredikatNilai,
} from "@/lib/syahadah-emarkaz";
import VerifikasiPrintButton from "./VerifikasiPrintButton";

export const dynamic = "force-dynamic";

export default async function VerifikasiSyahadahPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const pendaftaran = await prisma.pendaftaran.findUnique({
    where: { id },
    include: {
      program: true,
      periode: true,
      kelas: {
        include: {
          pengajar: { select: { namaLengkap: true, username: true } },
        },
      },
    },
  });

  if (!pendaftaran || pendaftaran.status !== "DITERIMA") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <div className="card max-w-md w-full text-center space-y-4 p-8">
          <div className="w-16 h-16 mx-auto rounded-full bg-red-500/20 text-red-400 flex items-center justify-center text-2xl font-bold">
            ✕
          </div>
          <h1 className="text-xl font-bold text-white">
            Syahadah Tidak Ditemukan
          </h1>
          <p className="text-sm text-gray-400">
            Kode verifikasi syahadah tidak valid atau peserta belum terverifikasi di sistem E-Markaz Markaz Arabiyah.
          </p>
          <Link href="/" className="btn btn-primary inline-block text-sm">
            Kembali ke Beranda
          </Link>
        </div>
      </div>
    );
  }

  const [progTpl, globalTpl] = await Promise.all([
    prisma.syahadahTemplate.findUnique({
      where: { programKey: pendaftaran.programId },
    }),
    prisma.syahadahTemplate.findUnique({
      where: { programKey: "GLOBAL" },
    }),
  ]);

  const startFallback = pendaftaran.tanggalMulai || pendaftaran.createdAt;
  const endFallback = pendaftaran.tanggalSelesai || new Date();

  const periodeAwalIndo =
    pendaftaran.periode?.periodeAwalIndo ||
    new Date(pendaftaran.periode?.tanggalBuka || startFallback).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  const periodeAkhirIndo =
    pendaftaran.periode?.periodeAkhirIndo ||
    new Date(pendaftaran.periode?.tanggalTutup || endFallback).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  const tglCetakIndo =
    pendaftaran.periode?.tglCetakIndo ||
    new Date(pendaftaran.periode?.tanggalTutup || endFallback).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  const periodeLabelIndo = pendaftaran.program.isPrivate
    ? `Program Private (${periodeAwalIndo} – ${periodeAkhirIndo})`
    : `${pendaftaran.periode?.nama || "-"} (${periodeAwalIndo} – ${periodeAkhirIndo})`;

  const jabatanMudirIndo =
    progTpl?.jabatanMudirIndo ||
    globalTpl?.jabatanMudirIndo ||
    DEFAULT_SYAHADAH_META.jabatanMudirIndo;
  const namaMudirIndo =
    progTpl?.namaMudirIndo ||
    globalTpl?.namaMudirIndo ||
    DEFAULT_SYAHADAH_META.namaMudirIndo;
  const stempelUrl =
    progTpl?.stempelUrl ||
    globalTpl?.stempelUrl ||
    DEFAULT_SYAHADAH_META.stempelUrl;
  const ttdKiriUrl =
    progTpl?.ttdKiriUrl ||
    globalTpl?.ttdKiriUrl ||
    DEFAULT_SYAHADAH_META.ttdKiriUrl;

  const isMusyarokah =
    pendaftaran.isMusyarokah || pendaftaran.nilaiAkumulatif === null;
  const predikat = getPredikatNilai(pendaftaran.nilaiAkumulatif).indo;

  const tdLabel: CSSProperties = {
    width: "46mm",
    padding: "1.5mm 2mm",
    verticalAlign: "top",
    fontSize: "12pt",
    color: "#111",
    fontWeight: 600,
  };
  const tdColon: CSSProperties = {
    width: "5mm",
    padding: "1.5mm 0",
    verticalAlign: "top",
    fontSize: "12pt",
    color: "#111",
  };
  const tdValue: CSSProperties = {
    padding: "1.5mm 2mm",
    verticalAlign: "top",
    fontSize: "12pt",
    color: "#111",
  };

  return (
    <div className="min-h-screen bg-slate-900 py-6 px-3 overflow-x-auto print:bg-white print:p-0">
      <style>{`
        @media print {
          body { background: white !important; margin: 0 !important; padding: 0 !important; }
          .no-print { display: none !important; }
          @page { size: A4; margin: 0; }
        }
      `}</style>

      <VerifikasiPrintButton />

      {/* Badge Verifikasi Digital */}
      <div className="no-print max-w-[794px] mx-auto mb-4 rounded-xl border border-emerald-500/40 bg-emerald-950/60 px-4 py-3 flex items-center gap-3 text-emerald-200 text-sm">
        <span className="w-8 h-8 rounded-full bg-emerald-500 text-white font-black flex items-center justify-center shrink-0">
          ✓
        </span>
        <div>
          <p className="font-bold text-white">
            Syahadah Terverifikasi Resmi — E-Markaz Markaz Arabiyah
          </p>
          <p className="text-xs text-emerald-300">
            Data di bawah ini tercatat sah di basis data pembelajaran online E-Markaz (ID: {pendaftaran.id}).
          </p>
        </div>
      </div>

      {/* Dokumen A4 Surat Keterangan Verifikasi */}
      <div
        className="mx-auto"
        style={{
          width: 794,
          minHeight: 1123,
          position: "relative",
          background: "#ffffff",
          fontFamily: "'Times New Roman', Times, serif",
          boxShadow: "0 24px 80px rgba(0,0,0,0.6)",
        }}
      >
        {/* Background Border */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/bg-border.png"
          alt=""
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "fill",
            zIndex: 0,
            pointerEvents: "none",
          }}
        />
        {/* Watermark */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/watermark.png"
          alt=""
          style={{
            position: "absolute",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            width: "120mm",
            height: "120mm",
            objectFit: "contain",
            opacity: 0.06,
            zIndex: 1,
            pointerEvents: "none",
          }}
        />

        <div
          className="relative flex flex-col"
          style={{ padding: "14mm 20mm 14mm 20mm", zIndex: 2, minHeight: 1123 }}
        >
          <div
            className="flex flex-col items-center text-center"
            style={{ marginBottom: "4mm" }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/logo.png"
              alt="Logo Markaz Arabiyah"
              style={{
                width: "25mm",
                height: "25mm",
                objectFit: "contain",
                marginBottom: "2mm",
              }}
            />
            <p
              style={{
                fontSize: "19pt",
                fontWeight: "bold",
                letterSpacing: "0.04em",
                textTransform: "uppercase",
                color: "#111",
                marginBottom: "0.5mm",
              }}
            >
              VERIFIKASI PESERTA PROGRAM ONLINE (E-MARKAZ)
            </p>
            <p
              style={{
                fontSize: "19pt",
                fontWeight: "900",
                color: "#222",
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                marginBottom: "0.5mm",
              }}
            >
              &ldquo;MARKAZ ARABIYAH&rdquo;
            </p>
            <p
              style={{
                fontSize: "14pt",
                fontStyle: "italic",
                color: "#333",
                marginBottom: "1mm",
              }}
            >
              (Berbasis Multiple Intelligences)
            </p>
            <p
              style={{
                fontSize: "16pt",
                textDecoration: "underline",
                fontWeight: "bold",
                color: "#111",
                marginBottom: "1mm",
              }}
            >
              SK. Diknas No: 421.9/4357/418.20/2022
            </p>
            <p
              style={{
                fontSize: "10pt",
                color: "#222",
                lineHeight: 1.5,
                textAlign: "center",
              }}
            >
              <strong>Kantor Pusat:</strong> Jl. Cempaka, No. 32, Tegalsari, Tulungrejo, Kec. Pare, Kab. Kediri, Jawa Timur 64212.
            </p>
            <div
              style={{
                width: "100%",
                borderBottom: "2px solid #C9A84C",
                marginTop: "3mm",
                marginBottom: "3mm",
              }}
            />
          </div>

          <p
            style={{
              fontSize: "12pt",
              textAlign: "justify",
              lineHeight: 1.7,
              color: "#111",
              marginBottom: "4mm",
            }}
          >
            Menyatakan bahwa nama di bawah ini benar-benar telah mengikuti dan menyelesaikan proses pembelajaran bahasa Arab program online di <strong>E-Markaz Markaz Arabiyah</strong> sebagaimana rincian berikut:
          </p>

          <table style={{ width: "100%", borderCollapse: "collapse", border: "none" }}>
            <tbody>
              <tr>
                <td style={tdLabel}>Nama Lengkap</td>
                <td style={tdColon}>:</td>
                <td style={{ ...tdValue, fontWeight: "bold" }}>
                  {pendaftaran.namaLengkap}
                </td>
              </tr>
              <tr>
                <td style={tdLabel}>Program Peminatan</td>
                <td style={tdColon}>:</td>
                <td style={tdValue}>{pendaftaran.program.nama}</td>
              </tr>
              {pendaftaran.kelas && (
                <tr>
                  <td style={tdLabel}>Kelas / Pengajar</td>
                  <td style={tdColon}>:</td>
                  <td style={tdValue}>
                    {pendaftaran.kelas.nama}
                    {pendaftaran.kelas.pengajar
                      ? ` (${pendaftaran.kelas.pengajar.namaLengkap || pendaftaran.kelas.pengajar.username})`
                      : ""}
                  </td>
                </tr>
              )}
              <tr>
                <td style={tdLabel}>Periode</td>
                <td style={tdColon}>:</td>
                <td style={tdValue}>{periodeLabelIndo}</td>
              </tr>
              <tr>
                <td style={tdLabel}>Status Kepesertaan</td>
                <td style={tdColon}>:</td>
                <td style={{ ...tdValue, color: "#15803d", fontWeight: "bold" }}>
                  Terverifikasi — Telah Menyelesaikan Program
                </td>
              </tr>
            </tbody>
          </table>

          {!isMusyarokah && pendaftaran.nilaiAkumulatif !== null && (
            <div style={{ marginTop: "5mm" }}>
              <p
                style={{
                  fontWeight: "bold",
                  fontSize: "12pt",
                  color: "#111",
                  marginBottom: "1.5mm",
                }}
              >
                Dengan hasil evaluasi sebagai berikut:
              </p>
              <table
                style={{ width: "100%", borderCollapse: "collapse", border: "none" }}
              >
                <tbody>
                  <tr>
                    <td style={tdLabel}>Nilai Akumulatif</td>
                    <td style={tdColon}>:</td>
                    <td style={{ ...tdValue, fontWeight: "bold" }}>
                      {Math.round(pendaftaran.nilaiAkumulatif)}
                    </td>
                  </tr>
                  <tr>
                    <td style={tdLabel}>Predikat</td>
                    <td style={tdColon}>:</td>
                    <td style={tdValue}>{predikat}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          <p
            style={{
              fontSize: "12pt",
              textAlign: "justify",
              lineHeight: 1.7,
              color: "#111",
              marginTop: "5mm",
            }}
          >
            Demikian surat keterangan verifikasi ini diterbitkan secara resmi melalui sistem E-Markaz Markaz Arabiyah agar dapat dipergunakan sebagaimana mestinya.
          </p>

          <div
            style={{
              marginTop: "auto",
              paddingTop: "6mm",
              display: "flex",
              justifyContent: "flex-end",
              alignItems: "flex-end",
            }}
          >
            <div
              style={{
                textAlign: "center",
                minWidth: "90mm",
                position: "relative",
              }}
            >
              <p style={{ fontSize: "11pt", color: "#111", marginBottom: "1mm" }}>
                Pare, {tglCetakIndo}
              </p>
              <p style={{ fontSize: "11pt", color: "#111", marginBottom: "2mm" }}>
                {jabatanMudirIndo}
              </p>
              <div
                style={{
                  position: "relative",
                  height: "35mm",
                  marginBottom: "2mm",
                  display: "flex",
                  justifyContent: "center",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={stempelUrl}
                  alt="Stempel"
                  style={{
                    position: "absolute",
                    left: "50%",
                    transform: "translateX(-75%)",
                    bottom: "-2mm",
                    height: "36mm",
                    objectFit: "contain",
                    opacity: 0.88,
                    zIndex: 0,
                  }}
                />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={ttdKiriUrl}
                  alt="Tanda Tangan"
                  style={{
                    position: "absolute",
                    left: "50%",
                    transform: "translateX(-20%)",
                    bottom: "-2mm",
                    height: "28mm",
                    objectFit: "contain",
                    zIndex: 1,
                  }}
                />
              </div>
              <p
                style={{
                  fontSize: "10.5pt",
                  fontWeight: "bold",
                  color: "#111",
                }}
              >
                {namaMudirIndo}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
