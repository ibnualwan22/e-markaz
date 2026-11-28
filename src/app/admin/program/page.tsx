"use client";

import { useState, useEffect } from "react";
import { Alert, Toast } from "@/lib/swal";
import {
  getPrograms,
  saveProgram,
  deleteProgram,
  toggleProgramStatus,
} from "./actions";
import { FaEdit, FaTrash, FaPlus, FaCheck, FaTimes } from "react-icons/fa";

type ProgramRow = {
  id: string;
  nama: string;
  namaArab: string | null;
  harga: number;
  deskripsi: string | null;
  durasiBulan: number;
  isPrivate: boolean;
  durasiHari: number | null;
  minPertemuan: number | null;
  statusAktif: boolean;
};

export default function ManajemenProgram() {
  const [data, setData] = useState<ProgramRow[]>([]);
  const [formData, setFormData] = useState({
    id: "",
    nama: "",
    namaArab: "",
    harga: 0,
    deskripsi: "",
    durasiBulan: 1,
    isPrivate: false,
    durasiHari: 30,
    minPertemuan: 12,
    statusAktif: false,
  });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activePeriodeNama, setActivePeriodeNama] = useState<string | null>(null);

  const loadData = async () => {
    const res = await getPrograms();
    setData(res as ProgramRow[]);
  };

  useEffect(() => {
    let ignore = false;
    getPrograms().then((res) => {
      if (!ignore) setData(res as ProgramRow[]);
    });
    fetch("/api/periode-aktif")
      .then((r) => (r.ok ? r.json() : null))
      .then((pData) => {
        if (!ignore && pData?.belajar?.nama) {
          setActivePeriodeNama(pData.belajar.nama);
        }
      })
      .catch(() => {});
    return () => {
      ignore = true;
    };
  }, []);

  const openModal = (item?: ProgramRow) => {
    if (item) {
      setFormData({
        id: item.id,
        nama: item.nama,
        namaArab: item.namaArab || "",
        harga: item.harga,
        deskripsi: item.deskripsi || "",
        durasiBulan: item.durasiBulan || 1,
        isPrivate: Boolean(item.isPrivate),
        durasiHari: item.durasiHari || 30,
        minPertemuan: item.minPertemuan ?? 12,
        statusAktif: item.statusAktif,
      });
    } else {
      setFormData({
        id: "",
        nama: "",
        namaArab: "",
        harga: 0,
        deskripsi: "",
        durasiBulan: 1,
        isPrivate: false,
        durasiHari: 30,
        minPertemuan: 12,
        statusAktif: true,
      });
    }
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { id, ...dataToSave } = formData;
    const payload = {
      ...dataToSave,
      harga: Number(formData.harga),
      durasiBulan: Number(formData.durasiBulan),
      isPrivate: Boolean(formData.isPrivate),
      durasiHari: formData.isPrivate ? Number(formData.durasiHari) : null,
      minPertemuan: formData.isPrivate ? Number(formData.minPertemuan) : null,
    };
    const res = await saveProgram(id ? id : null, payload);
    if (res.success) {
      Toast.fire({ icon: "success", title: "Data berhasil disimpan" });
      setIsModalOpen(false);
      loadData();
    } else {
      Alert.fire("Gagal", res.error, "error");
    }
  };

  const handleDelete = async (id: string) => {
    const confirm = await Alert.fire({
      title: "Hapus data?",
      text: "Data yang dihapus tidak bisa dikembalikan",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Ya, hapus!",
    });

    if (confirm.isConfirmed) {
      const res = await deleteProgram(id);
      if (res.success) {
        Toast.fire({ icon: "success", title: "Data berhasil dihapus" });
        loadData();
      } else {
        Alert.fire("Gagal", res.error, "error");
      }
    }
  };

  const handleToggle = async (id: string, currentStatus: boolean) => {
    const res = await toggleProgramStatus(id, !currentStatus);
    if (res.success) {
      Toast.fire({ icon: "success", title: "Status diperbarui" });
      loadData();
    } else {
      Toast.fire({ icon: "error", title: "Gagal update status" });
    }
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Manajemen Program</h1>
          {activePeriodeNama && (
            <p className="text-sm text-emerald-400 mt-1">
              Periode belajar berjalan: <strong>{activePeriodeNama}</strong>
            </p>
          )}
        </div>
        <button onClick={() => openModal()} className="btn btn-primary">
          <FaPlus /> Tambah Program
        </button>
      </div>

      <div className="card table-wrapper">
        <table>
          <thead>
            <tr>
              <th>No</th>
              <th>Nama Program</th>
              <th>Nama Arab (Syahadah)</th>
              <th>Harga (Rp)</th>
              <th>Durasi</th>
              <th>Status</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {data.length === 0 ? (
              <tr>
                <td colSpan={7} className="text-center">
                  Belum ada data
                </td>
              </tr>
            ) : (
              data.map((item, index) => (
                <tr key={item.id}>
                  <td>{index + 1}</td>
                  <td>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-white">{item.nama}</span>
                      {item.isPrivate ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                          PRIVATE
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-500/15 text-blue-300 border border-blue-500/25">
                          Reguler
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-gray-500 mt-1 max-w-sm truncate">
                      {item.deskripsi}
                    </div>
                  </td>
                  <td dir="rtl" className="text-base text-amber-300 font-serif">
                    {item.namaArab || <span className="text-xs text-gray-500 font-sans">-</span>}
                  </td>
                  <td>{item.harga.toLocaleString("id-ID")}</td>
                  <td>
                    {item.isPrivate ? (
                      <div>
                        <div className="font-semibold text-amber-300">{item.durasiHari || 30} hari</div>
                        <div className="text-[11px] text-gray-400">
                          Min. {item.minPertemuan ?? 0} pertemuan
                        </div>
                      </div>
                    ) : (
                      `${item.durasiBulan || 1} bulan`
                    )}
                  </td>
                  <td>
                    <button
                      onClick={() => handleToggle(item.id, item.statusAktif)}
                      className={`flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold ${
                        item.statusAktif
                          ? "bg-green-500/20 text-green-500"
                          : "bg-gray-500/20 text-gray-400"
                      }`}
                    >
                      {item.statusAktif ? (
                        <>
                          <FaCheck /> Aktif
                        </>
                      ) : (
                        <>
                          <FaTimes /> Nonaktif
                        </>
                      )}
                    </button>
                  </td>
                  <td>
                    <div className="flex gap-2">
                      <button
                        onClick={() => openModal(item)}
                        className="p-2 text-blue-400 hover:bg-blue-400/10 rounded"
                      >
                        <FaEdit />
                      </button>
                      <button
                        onClick={() => handleDelete(item.id)}
                        className="p-2 text-red-400 hover:bg-red-400/10 rounded"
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

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="card w-full max-w-md animate-[fadeIn_0.2s_ease-out]">
            <h3 className="text-xl font-bold mb-4">
              {formData.id ? "Edit" : "Tambah"} Program
            </h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="form-group">
                <label className="form-label">Nama Program (Indonesia)</label>
                <input
                  type="text"
                  value={formData.nama}
                  onChange={(e) =>
                    setFormData({ ...formData, nama: e.target.value })
                  }
                  required
                  className="form-control"
                  placeholder="Contoh: E-Kalam"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Nama Program (Arab untuk Syahadah)</label>
                <input
                  type="text"
                  dir="rtl"
                  value={formData.namaArab}
                  onChange={(e) =>
                    setFormData({ ...formData, namaArab: e.target.value })
                  }
                  className="form-control"
                  placeholder="مثال: المحادثة الإلكترونية"
                />
              </div>
              <div className="rounded-lg border border-amber-500/30 bg-amber-950/20 p-3">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.isPrivate}
                    onChange={(e) =>
                      setFormData({ ...formData, isPrivate: e.target.checked })
                    }
                    className="w-4 h-4 mt-0.5"
                  />
                  <div>
                    <span className="text-sm font-bold text-amber-300 block">
                      Program Private (Tanpa Periode)
                    </span>
                    <span className="text-xs text-gray-400">
                      Tidak terikat periode berjalan. Durasi hari otomatis mulai saat santri pertama kali diabsen HADIR, dan syahadah mensyaratkan batas minimal pertemuan.
                    </span>
                  </div>
                </label>
              </div>

              {formData.isPrivate ? (
                <div className="space-y-4">
                  <div className="form-group mb-0">
                    <label className="form-label">Harga (Rp)</label>
                    <input
                      type="number"
                      min="0"
                      value={formData.harga}
                      onChange={(e) =>
                        setFormData({ ...formData, harga: Number(e.target.value) })
                      }
                      required
                      className="form-control"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="form-group mb-0">
                      <label className="form-label">Durasi Aktif (hari)</label>
                      <input
                        type="number"
                        min="1"
                        value={formData.durasiHari}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            durasiHari: Number(e.target.value),
                          })
                        }
                        required
                        className="form-control"
                        placeholder="Contoh: 30"
                      />
                    </div>
                    <div className="form-group mb-0">
                      <label className="form-label">Min. Pertemuan Syahadah</label>
                      <input
                        type="number"
                        min="0"
                        value={formData.minPertemuan}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            minPertemuan: Number(e.target.value),
                          })
                        }
                        required
                        className="form-control"
                        placeholder="Contoh: 12"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-4">
                  <div className="form-group">
                    <label className="form-label">Harga (Rp)</label>
                    <input
                      type="number"
                      min="0"
                      value={formData.harga}
                      onChange={(e) =>
                        setFormData({ ...formData, harga: Number(e.target.value) })
                      }
                      required
                      className="form-control"
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Durasi (bulan)</label>
                    <input
                      type="number"
                      min="1"
                      value={formData.durasiBulan}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          durasiBulan: Number(e.target.value),
                        })
                      }
                      required
                      className="form-control"
                    />
                  </div>
                </div>
              )}
              <div className="form-group">
                <label className="form-label">Deskripsi Singkat</label>
                <textarea
                  value={formData.deskripsi}
                  onChange={(e) =>
                    setFormData({ ...formData, deskripsi: e.target.value })
                  }
                  className="form-control"
                  placeholder="Deskripsi program..."
                ></textarea>
              </div>
              <div className="flex justify-end gap-2 pt-4">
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
