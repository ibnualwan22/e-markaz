"use client";

import { useState, useEffect } from "react";
import { Alert, Toast } from "@/lib/swal";
import {
  getPeriodes,
  savePeriode,
  deletePeriode,
  getActivateBelajarImpact,
  getDeletePeriodeImpact,
  setPeriodeBelajarAktif,
  setPeriodePendaftaranAktif,
  togglePeriodeAngket,
  togglePeriodeSyahadah,
} from "./actions";
import {
  FaEdit,
  FaTrash,
  FaPlus,
  FaCheckCircle,
  FaBookOpen,
  FaUserPlus,
  FaPoll,
  FaCertificate,
} from "react-icons/fa";

type PeriodeRow = {
  id: string;
  nama: string;
  tanggalBuka: string | Date;
  tanggalTutup: string | Date;
  statusAktif: boolean;
  statusPendaftaran: boolean;
  angketAktif: boolean;
  syahadahAktif: boolean;
  periodeAwalIndo: string | null;
  periodeAkhirIndo: string | null;
  periodeAwalArab: string | null;
  periodeAkhirArab: string | null;
  tglCetakIndo: string | null;
  tglCetakArab: string | null;
  _count: {
    pendaftarans: number;
    kelasList: number;
    annotations: number;
  };
};

export default function ManajemenPeriode() {
  const [data, setData] = useState<PeriodeRow[]>([]);
  const [formData, setFormData] = useState({
    id: "",
    nama: "",
    tanggalBuka: "",
    tanggalTutup: "",
    periodeAwalIndo: "",
    periodeAkhirIndo: "",
    periodeAwalArab: "",
    periodeAkhirArab: "",
    tglCetakIndo: "",
    tglCetakArab: "",
  });
  const [isModalOpen, setIsModalOpen] = useState(false);

  const loadData = async () => {
    const res = await getPeriodes();
    setData(res as PeriodeRow[]);
  };

  useEffect(() => {
    let ignore = false;
    getPeriodes().then((res) => {
      if (!ignore) setData(res as PeriodeRow[]);
    });
    return () => {
      ignore = true;
    };
  }, []);

  const openModal = (item?: PeriodeRow) => {
    if (item) {
      setFormData({
        id: item.id,
        nama: item.nama,
        tanggalBuka: new Date(item.tanggalBuka).toISOString().split("T")[0],
        tanggalTutup: new Date(item.tanggalTutup).toISOString().split("T")[0],
        periodeAwalIndo: item.periodeAwalIndo || "",
        periodeAkhirIndo: item.periodeAkhirIndo || "",
        periodeAwalArab: item.periodeAwalArab || "",
        periodeAkhirArab: item.periodeAkhirArab || "",
        tglCetakIndo: item.tglCetakIndo || "",
        tglCetakArab: item.tglCetakArab || "",
      });
    } else {
      setFormData({
        id: "",
        nama: "",
        tanggalBuka: "",
        tanggalTutup: "",
        periodeAwalIndo: "",
        periodeAkhirIndo: "",
        periodeAwalArab: "",
        periodeAkhirArab: "",
        tglCetakIndo: "",
        tglCetakArab: "",
      });
    }
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await savePeriode(formData.id ? formData.id : null, formData);
    if (res.success) {
      Toast.fire({
        icon: "success",
        title: formData.id
          ? "Periode berhasil diperbarui"
          : "Periode ditambahkan (status awal Nonaktif)",
      });
      setIsModalOpen(false);
      loadData();
    } else {
      Alert.fire("Gagal", res.error, "error");
    }
  };

  const handleToggleBelajar = async (item: PeriodeRow) => {
    const nextState = !item.statusAktif;
    if (nextState) {
      const impact = await getActivateBelajarImpact(item.id);
      const prevText =
        impact.currentActiveNames.length > 0
          ? `<p>Periode belajar aktif sebelumnya (<b class="text-yellow-300">${impact.currentActiveNames.join(", ")}</b>) akan dinonaktifkan.</p>`
          : `<p>Saat ini belum ada periode belajar yang aktif.</p>`;

      const confirm = await Alert.fire({
        title: `Aktifkan Periode Belajar "${item.nama}"?`,
        html: `
          <div class="text-left text-sm text-gray-300 space-y-2 mt-3 bg-black/30 p-4 rounded-lg border border-gray-700">
            ${prevText}
            <p class="font-semibold text-white pt-1">Dampak perubahan ini:</p>
            <ul class="list-disc pl-5 space-y-1 text-xs">
              <li>Absensi kelas, rekap pengajar, materi, dan dashboard akan fokus pada periode <b>${item.nama}</b>.</li>
              <li>Sebanyak <b class="text-green-400">${impact.santriTarget} santri</b> terdaftar (DITERIMA) di periode ini akan dipastikan aktif.</li>
              <li>Sebanyak <b class="text-emerald-400">${impact.santriMasihBerlaku} santri</b> dari periode lain yang masa berlakunya belum habis akan <b class="text-emerald-300">TETAP AKTIF</b>.</li>
              <li>Sebanyak <b class="text-amber-400">${impact.santriKedaluwarsa} santri</b> dari periode lain yang masa berlakunya sudah berakhir akan otomatis dinonaktifkan.</li>
            </ul>
          </div>
        `,
        icon: "warning",
        showCancelButton: true,
        confirmButtonText: "Ya, Aktifkan Periode Belajar",
        cancelButtonText: "Batal",
      });
      if (!confirm.isConfirmed) return;
    } else {
      const confirm = await Alert.fire({
        title: `Nonaktifkan Periode Belajar "${item.nama}"?`,
        text: "Tidak akan ada periode belajar yang berjalan hingga Anda mengaktifkan periode lain.",
        icon: "warning",
        showCancelButton: true,
        confirmButtonText: "Ya, Nonaktifkan",
        cancelButtonText: "Batal",
      });
      if (!confirm.isConfirmed) return;
    }

    const res = await setPeriodeBelajarAktif(item.id, nextState);
    if (res.success) {
      Toast.fire({
        icon: "success",
        title: nextState
          ? `Periode belajar "${item.nama}" kini aktif`
          : `Periode belajar "${item.nama}" dinonaktifkan`,
      });
      loadData();
    } else {
      Alert.fire("Gagal", res.error, "error");
    }
  };

  const handleTogglePendaftaran = async (item: PeriodeRow) => {
    const nextState = !item.statusPendaftaran;
    const confirm = await Alert.fire({
      title: nextState
        ? `Buka Pendaftaran untuk "${item.nama}"?`
        : `Tutup Pendaftaran untuk "${item.nama}"?`,
      html: nextState
        ? `<div class="text-left text-sm text-gray-300 space-y-1.5 mt-2">
             <p>Dampak membuka periode pendaftaran ini:</p>
             <ul class="list-disc pl-5 text-xs space-y-1">
               <li>Periode <b>${item.nama}</b> akan muncul di formulir pendaftaran santri baru (<code>/pendaftaran</code>).</li>
               <li>Santri yang belum terdaftar di periode ini dapat mengajukan <b>Lanjut Program / Daftar Ulang</b> ke <b>${item.nama}</b> dari Portal Santri.</li>
               <li><span class="text-emerald-400">Tidak mengubah</span> periode belajar yang sedang berjalan maupun status santri aktif saat ini.</li>
             </ul>
           </div>`
        : `<p class="text-sm text-gray-300">Calon santri baru dan santri daftar ulang tidak akan bisa memilih periode <b>${item.nama}</b> lagi.</p>`,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: nextState ? "Ya, Buka Pendaftaran" : "Ya, Tutup Pendaftaran",
      cancelButtonText: "Batal",
    });
    if (!confirm.isConfirmed) return;

    const res = await setPeriodePendaftaranAktif(item.id, nextState);
    if (res.success) {
      Toast.fire({
        icon: "success",
        title: nextState
          ? `Pendaftaran "${item.nama}" dibuka`
          : `Pendaftaran "${item.nama}" ditutup`,
      });
      loadData();
    } else {
      Alert.fire("Gagal", res.error, "error");
    }
  };

  const handleToggleAngket = async (item: PeriodeRow) => {
    const nextState = !item.angketAktif;
    const res = await togglePeriodeAngket(item.id, nextState);
    if (res.success) {
      Toast.fire({
        icon: "success",
        title: nextState
          ? `Angket santri periode "${item.nama}" dibuka`
          : `Angket santri periode "${item.nama}" ditutup`,
      });
      loadData();
    } else {
      Alert.fire("Gagal", res.error, "error");
    }
  };

  const handleToggleSyahadah = async (item: PeriodeRow) => {
    const nextState = !item.syahadahAktif;
    const res = await togglePeriodeSyahadah(item.id, nextState);
    if (res.success) {
      Toast.fire({
        icon: "success",
        title: nextState
          ? `Syahadah periode "${item.nama}" diterbitkan`
          : `Syahadah periode "${item.nama}" disembunyikan`,
      });
      loadData();
    } else {
      Alert.fire("Gagal", res.error, "error");
    }
  };

  const handleDelete = async (item: PeriodeRow) => {
    const impact = await getDeletePeriodeImpact(item.id);
    if (!impact) return;

    if (impact._count.pendaftarans > 0 || impact._count.kelasList > 0) {
      await Alert.fire({
        title: "Tidak Dapat Dihapus",
        html: `
          <div class="text-left text-sm text-gray-300 space-y-2 mt-2">
            <p>Periode <b class="text-white">${impact.nama}</b> masih terhubung dengan data aktif:</p>
            <ul class="list-disc pl-5 text-xs space-y-1 text-red-300">
              <li><b>${impact._count.pendaftarans}</b> data pendaftar / santri</li>
              <li><b>${impact._count.kelasList}</b> data kelas</li>
              <li><b>${impact._count.annotations}</b> anotasi materi PDF</li>
            </ul>
            <p class="text-xs text-gray-400 pt-1">Menghapus periode ini akan merusak riwayat belajar dan verifikasi syahadah santri. Cukup nonaktifkan statusnya saja.</p>
          </div>
        `,
        icon: "error",
        confirmButtonText: "Mengerti",
      });
      return;
    }

    const confirm = await Alert.fire({
      title: `Hapus Periode "${impact.nama}"?`,
      html: `
        <div class="text-left text-sm text-gray-300 space-y-2 mt-2">
          <p>Dampak penghapusan permanen:</p>
          <ul class="list-disc pl-5 text-xs space-y-1">
            <li>Data periode <b>${impact.nama}</b> akan dihapus permanen dan tidak bisa dikembalikan.</li>
            <li><b>${impact._count.annotations}</b> catatan anotasi PDF pada periode ini juga akan ikut terhapus.</li>
            ${impact.statusAktif ? '<li class="text-red-400 font-bold">Periode ini sedang berstatus Periode Belajar Aktif!</li>' : ""}
            ${impact.statusPendaftaran ? '<li class="text-amber-400 font-bold">Periode ini sedang berstatus Periode Pendaftaran Aktif!</li>' : ""}
          </ul>
        </div>
      `,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Ya, Hapus Permanen",
      confirmButtonColor: "#ef4444",
      cancelButtonText: "Batal",
    });

    if (confirm.isConfirmed) {
      const res = await deletePeriode(item.id);
      if (res.success) {
        Toast.fire({ icon: "success", title: "Periode berhasil dihapus" });
        loadData();
      } else {
        Alert.fire("Gagal", res.error, "error");
      }
    }
  };

  const periodeBelajarAktif = data.filter((p) => p.statusAktif);
  const periodePendaftaranAktif = data.filter((p) => p.statusPendaftaran);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Manajemen Periode</h1>
          <p className="text-sm text-gray-400 mt-1">
            Pisahkan antara <strong>Periode Belajar Aktif</strong> (KBM berjalan) dan{" "}
            <strong>Periode Pendaftaran Aktif</strong> (PPDB &amp; Daftar Ulang).
          </p>
        </div>
        <button onClick={() => openModal()} className="btn btn-primary flex items-center gap-2">
          <FaPlus /> Tambah Periode
        </button>
      </div>

      {/* 2 Banner Status Aktif */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="card p-5 border border-emerald-500/30 bg-gradient-to-br from-emerald-950/30 to-surface">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2.5 rounded-lg bg-emerald-500/20 text-emerald-400">
              <FaBookOpen />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                Periode Belajar Aktif (Sedang Berjalan)
              </p>
              <p className="text-lg font-bold text-white">
                {periodeBelajarAktif.length > 0
                  ? periodeBelajarAktif.map((p) => p.nama).join(", ")
                  : "Belum ada periode belajar aktif"}
              </p>
            </div>
          </div>
          <p className="text-xs text-gray-400">
            Digunakan untuk absensi kelas, rekap pengajar, materi, dan kelas yang sedang berjalan.
          </p>
        </div>

        <div className="card p-5 border border-sky-500/30 bg-gradient-to-br from-sky-950/30 to-surface">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2.5 rounded-lg bg-sky-500/20 text-sky-400">
              <FaUserPlus />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-sky-400">
                Periode Pendaftaran Aktif (PPDB &amp; Daftar Ulang)
              </p>
              <p className="text-lg font-bold text-white">
                {periodePendaftaranAktif.length > 0
                  ? periodePendaftaranAktif.map((p) => p.nama).join(", ")
                  : "Pendaftaran sedang ditutup"}
              </p>
            </div>
          </div>
          <p className="text-xs text-gray-400">
            Ditampilkan di form pendaftaran santri baru dan tombol Lanjut Program di Portal Santri.
          </p>
        </div>
      </div>

      {/* Tabel Periode */}
      <div className="card table-wrapper">
        <table>
          <thead>
            <tr>
              <th>No</th>
              <th>Nama Periode</th>
              <th>Periode Belajar</th>
              <th>Pendaftaran (PPDB)</th>
              <th>Angket Santri</th>
              <th>Terbit Syahadah</th>
              <th>Data</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {data.length === 0 ? (
              <tr>
                <td colSpan={8} className="text-center text-gray-500">
                  Belum ada data periode
                </td>
              </tr>
            ) : (
              data.map((item, index) => (
                <tr key={item.id}>
                  <td>{index + 1}</td>
                  <td>
                    <div className="font-bold text-white">{item.nama}</div>
                    <div className="text-xs text-gray-400">
                      {new Date(item.tanggalBuka).toLocaleDateString("id-ID")} –{" "}
                      {new Date(item.tanggalTutup).toLocaleDateString("id-ID")}
                    </div>
                  </td>
                  <td>
                    <button
                      type="button"
                      onClick={() => handleToggleBelajar(item)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition ${
                        item.statusAktif
                          ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                          : "bg-gray-800 text-gray-400 hover:bg-gray-700"
                      }`}
                    >
                      <FaCheckCircle /> {item.statusAktif ? "Berjalan" : "Nonaktif"}
                    </button>
                  </td>
                  <td>
                    <button
                      type="button"
                      onClick={() => handleTogglePendaftaran(item)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition ${
                        item.statusPendaftaran
                          ? "bg-sky-500/20 text-sky-300 border border-sky-500/40"
                          : "bg-gray-800 text-gray-400 hover:bg-gray-700"
                      }`}
                    >
                      <FaUserPlus /> {item.statusPendaftaran ? "Dibuka" : "Ditutup"}
                    </button>
                  </td>
                  <td>
                    <button
                      type="button"
                      onClick={() => handleToggleAngket(item)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition ${
                        item.angketAktif
                          ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                          : "bg-gray-800 text-gray-400 hover:bg-gray-700"
                      }`}
                    >
                      <FaPoll /> {item.angketAktif ? "Aktif" : "Nonaktif"}
                    </button>
                  </td>
                  <td>
                    <button
                      type="button"
                      onClick={() => handleToggleSyahadah(item)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition ${
                        item.syahadahAktif
                          ? "bg-purple-500/20 text-purple-300 border border-purple-500/40"
                          : "bg-gray-800 text-gray-400 hover:bg-gray-700"
                      }`}
                    >
                      <FaCertificate /> {item.syahadahAktif ? "Terbit" : "Belum"}
                    </button>
                  </td>
                  <td className="text-xs text-gray-400 whitespace-nowrap">
                    <div>{item._count.pendaftarans} pendaftar</div>
                    <div>{item._count.kelasList} kelas</div>
                  </td>
                  <td>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => openModal(item)}
                        className="p-2 text-blue-400 hover:bg-blue-400/10 rounded"
                        title="Edit Periode & Info Syahadah"
                      >
                        <FaEdit />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item)}
                        className="p-2 text-red-400 hover:bg-red-400/10 rounded"
                        title="Hapus Periode"
                      >
                        <FaTrash />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Modal Tambah / Edit Periode */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="card w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <h3 className="text-xl font-bold text-white mb-1">
              {formData.id ? "Edit Periode" : "Tambah Periode Baru"}
            </h3>
            {!formData.id && (
              <p className="text-xs text-amber-400 mb-4">
                Periode baru otomatis disimpan dengan status <strong>Nonaktif</strong> agar tidak mengganggu periode belajar yang sedang berjalan.
              </p>
            )}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="form-group mb-0">
                <label className="form-label">Nama Periode</label>
                <input
                  type="text"
                  value={formData.nama}
                  onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                  required
                  className="form-control"
                  placeholder="Contoh: Januari 2027"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="form-group mb-0">
                  <label className="form-label">Tanggal Mulai</label>
                  <input
                    type="date"
                    value={formData.tanggalBuka}
                    onChange={(e) =>
                      setFormData({ ...formData, tanggalBuka: e.target.value })
                    }
                    required
                    className="form-control"
                  />
                </div>
                <div className="form-group mb-0">
                  <label className="form-label">Tanggal Selesai</label>
                  <input
                    type="date"
                    value={formData.tanggalTutup}
                    onChange={(e) =>
                      setFormData({ ...formData, tanggalTutup: e.target.value })
                    }
                    required
                    className="form-control"
                  />
                </div>
              </div>

              <div className="border-t border-border pt-3 space-y-3">
                <p className="text-xs font-bold uppercase text-blue-400">
                  Metadata Syahadah Online (Opsional)
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="form-label text-xs">Periode Awal (Arab)</label>
                    <input
                      type="text"
                      dir="rtl"
                      value={formData.periodeAwalArab}
                      onChange={(e) =>
                        setFormData({ ...formData, periodeAwalArab: e.target.value })
                      }
                      className="form-control text-sm"
                      placeholder="١٠ ديسمبر ٢٠٢٦"
                    />
                  </div>
                  <div>
                    <label className="form-label text-xs">Periode Akhir (Arab)</label>
                    <input
                      type="text"
                      dir="rtl"
                      value={formData.periodeAkhirArab}
                      onChange={(e) =>
                        setFormData({ ...formData, periodeAkhirArab: e.target.value })
                      }
                      className="form-control text-sm"
                      placeholder="٣٠ ديسمبر ٢٠٢٦"
                    />
                  </div>
                  <div>
                    <label className="form-label text-xs">Periode Awal (Indo)</label>
                    <input
                      type="text"
                      value={formData.periodeAwalIndo}
                      onChange={(e) =>
                        setFormData({ ...formData, periodeAwalIndo: e.target.value })
                      }
                      className="form-control text-sm"
                      placeholder="10 Desember 2026"
                    />
                  </div>
                  <div>
                    <label className="form-label text-xs">Periode Akhir (Indo)</label>
                    <input
                      type="text"
                      value={formData.periodeAkhirIndo}
                      onChange={(e) =>
                        setFormData({ ...formData, periodeAkhirIndo: e.target.value })
                      }
                      className="form-control text-sm"
                      placeholder="30 Desember 2026"
                    />
                  </div>
                  <div>
                    <label className="form-label text-xs">Tgl Cetak (Arab)</label>
                    <input
                      type="text"
                      dir="rtl"
                      value={formData.tglCetakArab}
                      onChange={(e) =>
                        setFormData({ ...formData, tglCetakArab: e.target.value })
                      }
                      className="form-control text-sm"
                      placeholder="٣٠ ديسمبر ٢٠٢٦"
                    />
                  </div>
                  <div>
                    <label className="form-label text-xs">Tgl Cetak (Indo)</label>
                    <input
                      type="text"
                      value={formData.tglCetakIndo}
                      onChange={(e) =>
                        setFormData({ ...formData, tglCetakIndo: e.target.value })
                      }
                      className="form-control text-sm"
                      placeholder="30 Desember 2026"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-border">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="btn btn-secondary"
                >
                  Batal
                </button>
                <button type="submit" className="btn btn-primary">
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
