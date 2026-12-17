"use client";

import { useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { Toast } from "@/lib/swal";
import {
  FaCalendarAlt,
  FaFileExcel,
  FaListOl,
  FaSearch,
  FaTable,
  FaUserTie,
} from "react-icons/fa";

export type GlobalAbsensiEntry = {
  id: string;
  dateKey: string; // YYYY-MM-DD (Asia/Jakarta)
  hariTanggal: string; // e.g. "Senin, 16 November 2026"
  programNama: string;
  nomorSesi: number;
  judul: string;
};

export type GlobalPengajarRekap = {
  pengajarId: string;
  nama: string;
  username: string;
  totalSesi: number;
  totalHari: number;
  byProgram: { programNama: string; jumlah: number }[];
  entries: GlobalAbsensiEntry[];
};

export type GlobalPeriodeBucket = {
  id: string; // periodeId atau "__OUTSIDE__"
  nama: string;
  rentangLabel: string;
  statusAktif: boolean;
  totalSesi: number;
  pengajars: GlobalPengajarRekap[];
};

type ViewMode = "ringkasan" | "tabel";

export default function RekapGlobalView({
  buckets,
  defaultPeriodeId,
}: {
  buckets: GlobalPeriodeBucket[];
  defaultPeriodeId: string;
}) {
  const [selectedPeriodeId, setSelectedPeriodeId] = useState<string>(defaultPeriodeId);
  const [viewMode, setViewMode] = useState<ViewMode>("ringkasan");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedPengajarId, setSelectedPengajarId] = useState<string>("ALL");

  const visibleBuckets = useMemo(() => {
    const base =
      selectedPeriodeId === "ALL"
        ? buckets
        : buckets.filter((b) => b.id === selectedPeriodeId);

    const q = searchQuery.trim().toLowerCase();
    return base.map((bucket) => {
      const filteredPengajars = bucket.pengajars.filter((p) => {
        if (selectedPengajarId !== "ALL" && p.pengajarId !== selectedPengajarId) {
          return false;
        }
        if (q) {
          return (
            p.nama.toLowerCase().includes(q) ||
            p.username.toLowerCase().includes(q)
          );
        }
        return true;
      });
      return {
        ...bucket,
        pengajars: filteredPengajars,
        filteredTotalSesi: filteredPengajars.reduce((sum, p) => sum + p.totalSesi, 0),
      };
    });
  }, [buckets, selectedPeriodeId, selectedPengajarId, searchQuery]);

  // Daftar unik pengajar dari bucket yang dipilih (untuk dropdown filter cepat per pengajar)
  const pengajarOptions = useMemo(() => {
    const base =
      selectedPeriodeId === "ALL"
        ? buckets
        : buckets.filter((b) => b.id === selectedPeriodeId);
    const map = new Map<string, { id: string; nama: string; username: string }>();
    base.forEach((b) => {
      b.pengajars.forEach((p) => {
        if (!map.has(p.pengajarId)) {
          map.set(p.pengajarId, {
            id: p.pengajarId,
            nama: p.nama,
            username: p.username,
          });
        }
      });
    });
    return Array.from(map.values()).sort((a, b) => a.nama.localeCompare(b.nama));
  }, [buckets, selectedPeriodeId]);

  const sanitizeFilename = (name: string) =>
    name.replace(/[^a-zA-Z0-9\s-_]/g, "").trim().replace(/\s+/g, "_");

  const handleExportAll = () => {
    if (viewMode === "ringkasan") {
      const rows = visibleBuckets.flatMap((bucket) =>
        bucket.pengajars.map((p, idx) => ({
          Periode: bucket.nama,
          "Rentang Periode": bucket.rentangLabel,
          No: idx + 1,
          "Nama Pengajar": p.nama,
          Username: p.username,
          "Total Hari Masuk": p.totalHari,
          "Total Sesi": p.totalSesi,
          "Rincian Program": p.byProgram
            .map((bp) => `${bp.programNama} (${bp.jumlah})`)
            .join(", "),
        })),
      );
      if (rows.length === 0) {
        Toast.fire({ icon: "warning", title: "Data kosong, tidak ada yang di-export." });
        return;
      }
      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Ringkasan_Global");
      const periodeSuffix =
        selectedPeriodeId === "ALL"
          ? "Semua_Periode"
          : sanitizeFilename(visibleBuckets[0]?.nama || "Periode");
      XLSX.writeFile(wb, `Rekap_Global_Pengajar_Ringkasan_${periodeSuffix}.xlsx`);
    } else {
      const rows = visibleBuckets.flatMap((bucket) =>
        bucket.pengajars.flatMap((p) =>
          p.entries.map((entry, idx) => ({
            Periode: bucket.nama,
            "Nama Pengajar": p.nama,
            Username: p.username,
            No: idx + 1,
            "Hari & Tanggal": entry.hariTanggal,
            Program: entry.programNama,
            Sesi: `Sesi ${entry.nomorSesi}`,
            "Judul Sesi": entry.judul,
          })),
        ),
      );
      if (rows.length === 0) {
        Toast.fire({ icon: "warning", title: "Data kosong, tidak ada yang di-export." });
        return;
      }
      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Detail_Per_Pengajar");
      const periodeSuffix =
        selectedPeriodeId === "ALL"
          ? "Semua_Periode"
          : sanitizeFilename(visibleBuckets[0]?.nama || "Periode");
      XLSX.writeFile(wb, `Rekap_Global_Pengajar_Detail_${periodeSuffix}.xlsx`);
    }
  };

  const handleExportSinglePengajar = (
    bucket: GlobalPeriodeBucket,
    p: GlobalPengajarRekap,
  ) => {
    const rows = p.entries.map((entry, idx) => ({
      No: idx + 1,
      Periode: bucket.nama,
      "Nama Pengajar": p.nama,
      "Hari & Tanggal": entry.hariTanggal,
      Program: entry.programNama,
      Sesi: `Sesi ${entry.nomorSesi}`,
      "Judul Sesi": entry.judul,
    }));
    rows.push({
      No: p.entries.length + 1,
      Periode: bucket.nama,
      "Nama Pengajar": `TOTAL (${p.totalHari} Hari)`,
      "Hari & Tanggal": "",
      Program: p.byProgram.map((bp) => `${bp.programNama}: ${bp.jumlah}`).join(", "),
      Sesi: `${p.totalSesi} Sesi`,
      "Judul Sesi": "",
    });
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Rekap_Pengajar");
    XLSX.writeFile(
      wb,
      `Rekap_${sanitizeFilename(p.nama)}_${sanitizeFilename(bucket.nama)}.xlsx`,
    );
  };

  return (
    <div className="space-y-6">
      {/* Control Bar: Periode + Switcher Model + Filter Pengajar + Export */}
      <div className="card space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 flex-1">
            {/* Filter Periode */}
            <div>
              <label className="form-label text-xs flex items-center gap-1.5">
                <FaCalendarAlt className="text-primary" /> Pilih Periode
              </label>
              <select
                value={selectedPeriodeId}
                onChange={(e) => {
                  setSelectedPeriodeId(e.target.value);
                  setSelectedPengajarId("ALL");
                }}
                className="form-control text-sm"
              >
                <option value="ALL">Semua Periode (Dipisah per Periode)</option>
                {buckets.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.nama}
                    {b.statusAktif ? " [Aktif]" : ""} ({b.rentangLabel}) — {b.totalSesi} sesi
                  </option>
                ))}
              </select>
            </div>

            {/* Filter Pengajar */}
            <div>
              <label className="form-label text-xs flex items-center gap-1.5">
                <FaUserTie className="text-primary" /> Filter Pengajar
              </label>
              <select
                value={selectedPengajarId}
                onChange={(e) => setSelectedPengajarId(e.target.value)}
                className="form-control text-sm"
              >
                <option value="ALL">Semua Pengajar ({pengajarOptions.length})</option>
                {pengajarOptions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nama}
                    {p.nama !== p.username ? ` (@${p.username})` : ""}
                  </option>
                ))}
              </select>
            </div>

            {/* Cari Nama Pengajar */}
            <div>
              <label className="form-label text-xs flex items-center gap-1.5">
                <FaSearch className="text-primary" /> Cari Nama
              </label>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Ketik nama / username..."
                className="form-control text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportAll}
              className="btn bg-green-600 hover:bg-green-700 text-white text-sm"
            >
              <FaFileExcel /> Export Excel
            </button>
          </div>
        </div>

        {/* Switcher Model Tampilan */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-border">
          <div className="inline-flex rounded-lg bg-black/40 p-1 border border-border">
            <button
              type="button"
              onClick={() => setViewMode("ringkasan")}
              className={`px-3.5 py-2 rounded-md text-xs font-bold inline-flex items-center gap-2 transition ${
                viewMode === "ringkasan"
                  ? "bg-primary text-white shadow"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              <FaListOl /> Model Nama &amp; Angka
            </button>
            <button
              type="button"
              onClick={() => setViewMode("tabel")}
              className={`px-3.5 py-2 rounded-md text-xs font-bold inline-flex items-center gap-2 transition ${
                viewMode === "tabel"
                  ? "bg-primary text-white shadow"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              <FaTable /> Model Tabel per Pengajar (Hari &amp; Sesi)
            </button>
          </div>
          <p className="text-xs text-gray-400">
            {viewMode === "ringkasan"
              ? "Menampilkan rekap langsung nama pengajar dan total jumlah sesi per periode."
              : "Menampilkan tabel kehadiran terpisah untuk setiap pengajar lengkap dengan hari, tanggal, program, dan sesi."}
          </p>
        </div>
      </div>

      {/* Konten per Periode */}
      {visibleBuckets.length === 0 ? (
        <div className="card text-center text-gray-500 py-10">
          Belum ada data periode yang tersedia.
        </div>
      ) : (
        visibleBuckets.map((bucket) => (
          <section key={bucket.id} className="space-y-4">
            {/* Header Periode */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 rounded-xl bg-primary/10 border border-primary/30">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-lg font-bold text-white">
                    Periode: {bucket.nama}
                  </h2>
                  {bucket.statusAktif && (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                      Periode Aktif
                    </span>
                  )}
                </div>
                <p className="text-xs text-gray-400 mt-0.5">{bucket.rentangLabel}</p>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <span className="px-3 py-1.5 rounded-lg bg-black/30 border border-border text-gray-300">
                  Pengajar: <strong className="text-white">{bucket.pengajars.length}</strong>
                </span>
                <span className="px-3 py-1.5 rounded-lg bg-primary/20 border border-primary/30 text-blue-200">
                  Total Sesi:{" "}
                  <strong className="text-white">{bucket.filteredTotalSesi}</strong>
                </span>
              </div>
            </div>

            {bucket.pengajars.length === 0 ? (
              <div className="card text-center text-gray-500 py-8 text-sm">
                Tidak ada catatan kehadiran pengajar pada periode ini
                {searchQuery || selectedPengajarId !== "ALL"
                  ? " untuk filter yang dipilih."
                  : "."}
              </div>
            ) : viewMode === "ringkasan" ? (
              /* MODEL 1: NAMA & ANGKA */
              <div className="table-wrapper">
                <table>
                  <thead>
                    <tr>
                      <th className="w-12 text-center">No</th>
                      <th>Nama Pengajar</th>
                      <th>Rincian Program</th>
                      <th className="text-center">Total Hari</th>
                      <th className="text-center">Total Sesi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bucket.pengajars.map((p, idx) => (
                      <tr key={p.pengajarId}>
                        <td className="text-center text-gray-400">{idx + 1}</td>
                        <td>
                          <div className="font-bold text-white">{p.nama}</div>
                          {p.nama !== p.username && (
                            <div className="text-xs text-gray-500">@{p.username}</div>
                          )}
                        </td>
                        <td className="whitespace-normal">
                          <div className="flex flex-wrap gap-1.5">
                            {p.byProgram.map((bp) => (
                              <span
                                key={bp.programNama}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs bg-gray-800/80 border border-gray-700 text-gray-300"
                              >
                                {bp.programNama}
                                <strong className="text-primary">{bp.jumlah}</strong>
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="text-center text-gray-300 font-semibold">
                          {p.totalHari} hari
                        </td>
                        <td className="text-center">
                          <span className="inline-flex items-center justify-center min-w-[3rem] px-3 py-1 rounded-full bg-primary/20 border border-primary/30 text-blue-300 font-black text-base">
                            {p.totalSesi}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-black/30 font-bold text-white border-t border-border">
                      <td colSpan={3} className="px-4 py-3 text-right text-sm">
                        Total Keseluruhan Periode {bucket.nama}
                      </td>
                      <td className="px-4 py-3 text-center text-sm text-gray-300">
                        {bucket.pengajars.length} pengajar
                      </td>
                      <td className="px-4 py-3 text-center text-base text-primary font-black">
                        {bucket.filteredTotalSesi} sesi
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            ) : (
              /* MODEL 2: TABEL PER NAMA PENGAJAR (HARI & SESI) */
              <div className="space-y-5">
                {bucket.pengajars.map((p, pIdx) => (
                  <div
                    key={p.pengajarId}
                    className="card p-0 overflow-hidden border border-border"
                  >
                    <div className="px-5 py-3.5 bg-surface-hover/50 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-gray-400">
                            #{pIdx + 1}
                          </span>
                          <h3 className="text-base font-bold text-white">{p.nama}</h3>
                          {p.nama !== p.username && (
                            <span className="text-xs text-gray-400">@{p.username}</span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                          {p.byProgram.map((bp) => (
                            <span
                              key={bp.programNama}
                              className="text-[11px] px-2 py-0.5 rounded bg-black/30 border border-border text-gray-300"
                            >
                              {bp.programNama}:{" "}
                              <strong className="text-white">{bp.jumlah} sesi</strong>
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                          {p.totalHari} Hari · {p.totalSesi} Sesi
                        </span>
                        <button
                          type="button"
                          onClick={() => handleExportSinglePengajar(bucket, p)}
                          className="px-3 py-1.5 rounded-lg bg-green-600/20 hover:bg-green-600/30 border border-green-600/40 text-green-300 text-xs font-bold inline-flex items-center gap-1.5 transition"
                        >
                          <FaFileExcel /> Excel
                        </button>
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table>
                        <thead>
                          <tr>
                            <th className="w-12 text-center">No</th>
                            <th>Hari &amp; Tanggal</th>
                            <th>Program</th>
                            <th className="text-center">Sesi</th>
                            <th>Keterangan Sesi</th>
                          </tr>
                        </thead>
                        <tbody>
                          {p.entries.map((entry, idx) => (
                            <tr key={entry.id}>
                              <td className="text-center text-gray-400">{idx + 1}</td>
                              <td className="font-medium text-white">
                                {entry.hariTanggal}
                              </td>
                              <td className="text-gray-300">{entry.programNama}</td>
                              <td className="text-center">
                                <span className="inline-flex px-2.5 py-0.5 rounded-md bg-primary/20 border border-primary/30 text-blue-300 text-xs font-bold">
                                  Sesi {entry.nomorSesi}
                                </span>
                              </td>
                              <td className="text-xs text-gray-400 whitespace-normal">
                                {entry.judul}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr className="bg-black/25 border-t border-border text-xs font-bold text-gray-200">
                            <td colSpan={3} className="px-4 py-2.5 text-right">
                              Total Kehadiran {p.nama} ({bucket.nama})
                            </td>
                            <td className="px-4 py-2.5 text-center text-blue-300 font-black">
                              {p.totalSesi} Sesi
                            </td>
                            <td className="px-4 py-2.5 text-gray-400">
                              {p.totalHari} hari masuk
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        ))
      )}
    </div>
  );
}
