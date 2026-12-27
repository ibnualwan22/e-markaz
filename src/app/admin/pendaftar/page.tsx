"use client";

import { useState, useEffect } from "react";
import { Alert, Toast } from "@/lib/swal";
import { getPendaftaran, accPendaftaran, rejectPendaftaran, getAllPeriode } from "./actions";
import { FaCheck, FaTimes, FaEye, FaWhatsapp, FaReceipt } from "react-icons/fa";
import Swal from "sweetalert2";

type PeriodeItem = {
  id: string;
  nama: string;
  statusAktif: boolean;
};

type PendaftarItem = {
  id: string;
  namaLengkap: string;
  jenisKelamin: string;
  tempatLahir: string;
  tanggalLahir: string | Date;
  noWa: string;
  email: string | null;
  detailAlamat: string;
  status: string;
  kodeUnik: number;
  totalBiaya: number;
  isDaftarUlang: boolean;
  buktiTransferUrl: string | null;
  program: {
    nama: string;
    durasiBulan?: number;
    isPrivate?: boolean;
    durasiHari?: number | null;
    minPertemuan?: number | null;
  } | null;
  periode: { nama: string } | null;
};

export default function DataPendaftar() {
  const [data, setData] = useState<PendaftarItem[]>([]);
  const [filterStatus, setFilterStatus] = useState("SEMUA");
  const [filterTipe, setFilterTipe] = useState("SEMUA");
  const [periodes, setPeriodes] = useState<PeriodeItem[]>([]);
  const [filterPeriode, setFilterPeriode] = useState<string>("__ACTIVE_PLUS_PRIVATE__");
  const [previewBukti, setPreviewBukti] = useState<{ url: string; nama: string; total: number } | null>(null);

  const loadData = async (periodeId?: string) => {
    const res = await getPendaftaran(periodeId);
    setData(res as PendaftarItem[]);
  };

  useEffect(() => {
    getAllPeriode().then((p) => {
      const list = p as PeriodeItem[];
      setPeriodes(list);
      const aktif = list.find((x) => x.statusAktif);
      const defaultId = aktif ? "__ACTIVE_PLUS_PRIVATE__" : "";
      setFilterPeriode(defaultId);
      loadData(defaultId);
    });
  }, []);

  const handleAcc = async (item: PendaftarItem) => {
    const isPrivate = Boolean(item.program?.isPrivate);
    const durasiText = isPrivate
      ? `Private · ${item.program?.durasiHari || 30} hari (mulai otomatis saat absen HADIR ke-1)`
      : `${item.program?.durasiBulan || 1} bulan`;

    const confirm = await Alert.fire({
      title: item.isDaftarUlang ? "Verifikasi Daftar Ulang?" : "Verifikasi Pendaftaran Baru?",
      html: `
        <div class="text-sm text-gray-300 space-y-1.5 text-left mt-2">
          <p>Santri: <b class="text-white">${item.namaLengkap}</b></p>
          <p>Program: <b class="text-blue-400">${item.program?.nama}</b> (${durasiText})</p>
          <p>Total Tagihan: <b class="text-green-400">Rp ${item.totalBiaya.toLocaleString("id-ID")}</b> (kode unik +${item.kodeUnik})</p>
          ${item.buktiTransferUrl
            ? `<div class="mt-3"><p class="text-xs text-gray-400 mb-2">Bukti Transfer:</p><img src="${item.buktiTransferUrl}" alt="Bukti Transfer" class="max-h-56 mx-auto rounded-lg border border-gray-600" /></div>`
            : `<p class="text-xs text-yellow-400 mt-2">⚠️ Pendaftar belum mengunggah foto bukti transfer.</p>`}
        </div>
      `,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: item.isDaftarUlang ? "Ya, Aktifkan & Perpanjang" : "Ya, Terima & Aktifkan",
    });

    if (confirm.isConfirmed) {
      const res = await accPendaftaran(item.id);
      if (res.success && res.credentials) {
        Swal.fire({
          title: res.isDaftarUlang ? "Daftar Ulang Berhasil Diverifikasi!" : "Akun Santri Diaktifkan!",
          html: `
            <div class="text-left bg-gray-800 p-4 rounded-lg mt-4 border border-gray-600 space-y-2">
              <div><span class="text-gray-400 w-24 inline-block">Username:</span> <b class="text-white text-lg">${res.credentials.username}</b></div>
              <div><span class="text-gray-400 w-24 inline-block">Password:</span> <b class="text-green-400 text-sm">${res.credentials.password}</b></div>
              ${res.privateNote ? `<p class="text-xs text-purple-300 pt-2 border-t border-gray-700">${res.privateNote}</p>` : ""}
            </div>
          `,
          icon: "success",
          confirmButtonText: "Tutup",
          background: "#1a1a1a",
          color: "#e5e7eb",
        });
        loadData(filterPeriode);
      } else {
        Alert.fire("Gagal", res.error, "error");
      }
    }
  };

  const handleReject = async (id: string) => {
    const confirm = await Alert.fire({
      title: "Tolak Pendaftaran?",
      text: "Data akan ditandai sebagai DITOLAK.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Ya, Tolak",
      confirmButtonColor: "#ef4444",
    });

    if (confirm.isConfirmed) {
      const res = await rejectPendaftaran(id);
      if (res.success) {
        Toast.fire({ icon: "success", title: "Pendaftaran ditolak" });
        loadData(filterPeriode);
      } else {
        Alert.fire("Gagal", res.error, "error");
      }
    }
  };

  const showDetail = (item: PendaftarItem) => {
    Alert.fire({
      title: "Detail Pendaftaran",
      html: `
        <div class="text-left space-y-2 text-sm mt-4">
          <p><span class="text-gray-400 font-semibold w-1/3 inline-block">Tipe:</span> ${item.isDaftarUlang ? '<span class="text-purple-400 font-bold">Daftar Ulang / Lanjut Program</span>' : "Pendaftar Baru"}</p>
          <p><span class="text-gray-400 font-semibold w-1/3 inline-block">Program:</span> <b class="text-blue-400">${item.program?.nama || "-"}</b>${item.program?.isPrivate ? ` <span class="text-purple-300">(Private · ${item.program.durasiHari || 30} hari)</span>` : ""}</p>
          <p><span class="text-gray-400 font-semibold w-1/3 inline-block">Periode:</span> ${item.program?.isPrivate ? '<span class="text-purple-300">Non-Periode (Private)</span>' : item.periode?.nama || "-"}</p>
          <p><span class="text-gray-400 font-semibold w-1/3 inline-block">Kode Unik:</span> ${item.kodeUnik}</p>
          <p><span class="text-gray-400 font-semibold w-1/3 inline-block">Total Transfer:</span> Rp ${item.totalBiaya.toLocaleString("id-ID")}</p>
          <hr class="border-gray-700 my-2" />
          <p><span class="text-gray-400 font-semibold w-1/3 inline-block">No WA:</span> ${item.noWa}</p>
          <p><span class="text-gray-400 font-semibold w-1/3 inline-block">Email:</span> ${item.email || "-"}</p>
          <p><span class="text-gray-400 font-semibold w-1/3 inline-block">Kelamin:</span> ${item.jenisKelamin}</p>
          <p><span class="text-gray-400 font-semibold w-1/3 inline-block">TTL:</span> ${item.tempatLahir}, ${new Date(item.tanggalLahir).toLocaleDateString("id-ID")}</p>
          <p><span class="text-gray-400 font-semibold w-1/3 inline-block align-top">Alamat:</span> <span class="inline-block w-2/3">${item.detailAlamat}</span></p>
          ${item.buktiTransferUrl
            ? `<hr class="border-gray-700 my-2" /><p class="text-gray-400 font-semibold mb-1">Bukti Transfer:</p><a href="${item.buktiTransferUrl}" target="_blank" rel="noopener noreferrer"><img src="${item.buktiTransferUrl}" class="max-h-64 rounded-lg border border-gray-600 mx-auto" /></a>`
            : `<p class="text-xs text-yellow-400 mt-2">⚠️ Pendaftar belum mengunggah foto bukti transfer.</p>`}
        </div>
      `,
      showConfirmButton: true,
      confirmButtonText: "Tutup",
    });
  };

  const filteredData = data.filter((item) => {
    const matchStatus = filterStatus === "SEMUA" ? true : item.status === filterStatus;
    const matchTipe =
      filterTipe === "SEMUA"
        ? true
        : filterTipe === "DAFTAR_ULANG"
          ? Boolean(item.isDaftarUlang)
          : !item.isDaftarUlang;
    return matchStatus && matchTipe;
  });

  return (
    <div>
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Data Pendaftar</h1>
          <p className="text-xs text-gray-400 mt-1">
            Verifikasi pembayaran dari foto bukti transfer yang diunggah pendaftar.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            className="form-control w-auto"
            value={filterPeriode}
            onChange={(e) => {
              setFilterPeriode(e.target.value);
              loadData(e.target.value);
            }}
          >
            <option value="__ACTIVE_PLUS_PRIVATE__">Periode Aktif + Private</option>
            <option value="__PRIVATE__">Khusus Program Private</option>
            <option value="">Semua Periode &amp; Private</option>
            {periodes.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nama}{p.statusAktif ? " (Aktif)" : ""}
              </option>
            ))}
          </select>
          <select
            className="form-control w-auto"
            value={filterTipe}
            onChange={(e) => setFilterTipe(e.target.value)}
          >
            <option value="SEMUA">Semua Tipe</option>
            <option value="BARU">Santri Baru</option>
            <option value="DAFTAR_ULANG">Daftar Ulang</option>
          </select>
          <select
            className="form-control w-auto"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
          >
            <option value="SEMUA">Semua Status</option>
            <option value="MENUNGGU">Menunggu</option>
            <option value="DITERIMA">Diterima</option>
            <option value="DITOLAK">Ditolak</option>
          </select>
        </div>
      </div>

      <div className="card table-wrapper">
        <table>
          <thead>
            <tr>
              <th>No</th>
              <th>Nama / Program</th>
              <th>Periode / Tipe</th>
              <th>Kode Unik / Total</th>
              <th>Bukti Transfer</th>
              <th>WhatsApp</th>
              <th>Status</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {filteredData.length === 0 ? (
              <tr><td colSpan={8} className="text-center">Belum ada data pendaftar</td></tr>
            ) : filteredData.map((item, index) => (
              <tr key={item.id}>
                <td>{index + 1}</td>
                <td>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-white">{item.namaLengkap}</span>
                    {item.isDaftarUlang ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30">
                        Daftar Ulang
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/20 text-sky-300 border border-sky-500/30">
                        Baru
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-blue-400 mt-1">{item.program?.nama}</div>
                </td>
                <td className="text-sm">
                  {item.program?.isPrivate ? (
                    <div>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                        PRIVATE
                      </span>
                      <div className="text-xs text-gray-400 mt-1">
                        Durasi {item.program.durasiHari || 30} hari
                      </div>
                    </div>
                  ) : (
                    item.periode?.nama || "-"
                  )}
                </td>
                <td>
                  <div className="text-yellow-500 font-bold">+{item.kodeUnik}</div>
                  <div className="text-xs text-gray-400">Rp {item.totalBiaya.toLocaleString("id-ID")}</div>
                </td>
                <td>
                  {item.buktiTransferUrl ? (
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewBukti({
                          url: item.buktiTransferUrl!,
                          nama: item.namaLengkap,
                          total: item.totalBiaya,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25 transition"
                    >
                      <FaReceipt /> Lihat Bukti
                    </button>
                  ) : (
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                      Belum upload
                    </span>
                  )}
                </td>
                <td>
                  <a
                    href={`https://wa.me/${item.noWa.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(`Assalamu'alaikum ${item.namaLengkap}, terkait pendaftaran program ${item.program?.nama || ""} di E-Markaz (total Rp ${item.totalBiaya.toLocaleString("id-ID")}).`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25 transition"
                  >
                    <FaWhatsapp /> {item.noWa}
                  </a>
                </td>
                <td>
                  <span
                    className={`badge ${
                      item.status === "MENUNGGU"
                        ? "badge-warning"
                        : item.status === "DITERIMA"
                          ? "badge-success"
                          : "badge-danger"
                    }`}
                  >
                    {item.status}
                  </span>
                </td>
                <td>
                  <div className="flex gap-2">
                    <button onClick={() => showDetail(item)} className="p-2 text-blue-400 hover:bg-blue-400/10 rounded" title="Lihat Detail">
                      <FaEye />
                    </button>
                    {item.status === "MENUNGGU" && (
                      <>
                        <button onClick={() => handleAcc(item)} className="p-2 text-green-400 hover:bg-green-400/10 rounded" title="Terima & Verifikasi">
                          <FaCheck />
                        </button>
                        <button onClick={() => handleReject(item.id)} className="p-2 text-red-400 hover:bg-red-400/10 rounded" title="Tolak">
                          <FaTimes />
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Modal Preview Bukti Transfer */}
      {previewBukti && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          onClick={() => setPreviewBukti(null)}
        >
          <div
            className="bg-surface border border-border rounded-xl max-w-lg w-full p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h3 className="font-bold text-white">Bukti Transfer — {previewBukti.nama}</h3>
                <p className="text-xs text-emerald-400">
                  Total Tagihan: Rp {previewBukti.total.toLocaleString("id-ID")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewBukti(null)}
                className="text-gray-400 hover:text-white p-1"
              >
                <FaTimes />
              </button>
            </div>
            <div className="max-h-[70vh] overflow-auto flex justify-center bg-black/40 rounded-lg p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewBukti.url}
                alt="Bukti Transfer"
                className="max-w-full max-h-[65vh] object-contain rounded"
              />
            </div>
            <div className="flex justify-end gap-2">
              <a
                href={previewBukti.url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary text-sm"
              >
                Buka Tab Baru
              </a>
              <button
                type="button"
                onClick={() => setPreviewBukti(null)}
                className="btn btn-primary text-sm"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
