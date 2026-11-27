"use client";

import { useEffect, useMemo, useState } from "react";
import { Alert, Toast } from "@/lib/swal";
import { ANGKET_TIPE_OPTIONS, type AngketTipe } from "@/lib/syahadah-emarkaz";
import ExportExcelButton from "@/components/ExportExcelButton";
import {
  FaPlus,
  FaTrash,
  FaArrowUp,
  FaArrowDown,
  FaEdit,
  FaSave,
  FaTimes,
  FaClipboardList,
  FaTable,
  FaImage,
} from "react-icons/fa";

type Pertanyaan = {
  id: string;
  judul: string;
  deskripsi: string | null;
  tipe: AngketTipe;
  opsi: string[] | null;
  wajib: boolean;
  urutan: number;
  aktif: boolean;
};

type Respon = {
  id: string;
  jawaban: Record<string, unknown>;
  createdAt: string;
  pendaftaran: {
    namaLengkap: string;
    noWa: string;
    program: { nama: string };
    periode: { nama: string };
  };
};

type PeriodeAngket = {
  id: string;
  nama: string;
  statusAktif: boolean;
  angketAktif: boolean;
  syahadahAktif: boolean;
};

const NEED_OPTIONS_TYPES: AngketTipe[] = ["RADIO", "CHECKBOX", "DROPDOWN"];

export default function AdminAngketPage() {
  const [activeTab, setActiveTab] = useState<"builder" | "rekap">("builder");
  const [pertanyaanList, setPertanyaanList] = useState<Pertanyaan[]>([]);
  const [responList, setResponList] = useState<Respon[]>([]);
  const [periodes, setPeriodes] = useState<PeriodeAngket[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal / Form tambah & edit pertanyaan
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [judul, setJudul] = useState("");
  const [deskripsi, setDeskripsi] = useState("");
  const [tipe, setTipe] = useState<AngketTipe>("SHORT_TEXT");
  const [opsiList, setOpsiList] = useState<string[]>(["Opsi 1", "Opsi 2"]);
  const [wajib, setWajib] = useState(true);
  const [aktif, setAktif] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/angket");
      if (!res.ok) return;
      const json = await res.json();
      setPertanyaanList(json.pertanyaanList || []);
      setResponList(json.responList || []);
      setPeriodes(json.periodes || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let ignore = false;
    fetch("/api/admin/angket")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (ignore || !json) return;
        setPertanyaanList(json.pertanyaanList || []);
        setResponList(json.responList || []);
        setPeriodes(json.periodes || []);
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, []);

  const togglePeriodeAngket = async (p: PeriodeAngket) => {
    const nextVal = !p.angketAktif;
    setPeriodes((prev) =>
      prev.map((row) => (row.id === p.id ? { ...row, angketAktif: nextVal } : row)),
    );
    const res = await fetch("/api/admin/angket", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ togglePeriodeId: p.id, angketAktif: nextVal }),
    });
    if (res.ok) {
      Toast.fire({
        icon: "success",
        title: `Tombol Isi Angket periode "${p.nama}" ${nextVal ? "DIAKTIFKAN di Portal Santri" : "dinonaktifkan"}`,
      });
    }
  };

  const openCreateForm = () => {
    setEditingId(null);
    setJudul("");
    setDeskripsi("");
    setTipe("SHORT_TEXT");
    setOpsiList(["Opsi 1", "Opsi 2"]);
    setWajib(true);
    setAktif(true);
    setShowForm(true);
  };

  const openEditForm = (q: Pertanyaan) => {
    setEditingId(q.id);
    setJudul(q.judul);
    setDeskripsi(q.deskripsi || "");
    setTipe(q.tipe);
    setOpsiList(
      Array.isArray(q.opsi) && q.opsi.length > 0 ? q.opsi : ["Opsi 1", "Opsi 2"],
    );
    setWajib(q.wajib);
    setAktif(q.aktif);
    setShowForm(true);
  };

  const handleSubmitQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!judul.trim()) {
      Alert.fire("Peringatan", "Pertanyaan tidak boleh kosong.", "warning");
      return;
    }
    const needOpts = NEED_OPTIONS_TYPES.includes(tipe);
    const cleanOpsi = needOpts
      ? opsiList.map((s) => s.trim()).filter(Boolean)
      : null;
    if (needOpts && (!cleanOpsi || cleanOpsi.length < 1)) {
      Alert.fire("Peringatan", "Minimal harus ada 1 opsi pilihan.", "warning");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/admin/angket", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingId ? { id: editingId } : {}),
          judul,
          deskripsi,
          tipe,
          opsi: cleanOpsi,
          wajib,
          aktif,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Gagal menyimpan pertanyaan");
      }
      Toast.fire({
        icon: "success",
        title: editingId ? "Pertanyaan diperbarui" : "Pertanyaan ditambahkan",
      });
      setShowForm(false);
      await loadData();
    } catch (err: unknown) {
      Alert.fire(
        "Gagal",
        err instanceof Error ? err.message : "Terjadi kesalahan",
        "error",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (q: Pertanyaan) => {
    const confirm = await Alert.fire({
      title: "Hapus Pertanyaan?",
      text: `Hapus "${q.judul}" dari formulir angket?`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Ya, Hapus",
      confirmButtonColor: "#ef4444",
    });
    if (!confirm.isConfirmed) return;
    const res = await fetch(`/api/admin/angket?id=${encodeURIComponent(q.id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      Toast.fire({ icon: "success", title: "Pertanyaan dihapus" });
      loadData();
    }
  };

  const moveOrder = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= pertanyaanList.length) return;
    const copy = [...pertanyaanList];
    const [moved] = copy.splice(index, 1);
    copy.splice(targetIdx, 0, moved);
    const reordered = copy.map((q, idx) => ({ ...q, urutan: idx + 1 }));
    setPertanyaanList(reordered);

    await fetch("/api/admin/angket", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        reorder: reordered.map((q) => ({ id: q.id, urutan: q.urutan })),
      }),
    });
  };

  const toggleQuickField = async (
    q: Pertanyaan,
    field: "wajib" | "aktif",
  ) => {
    const nextVal = !q[field];
    setPertanyaanList((prev) =>
      prev.map((item) =>
        item.id === q.id ? { ...item, [field]: nextVal } : item,
      ),
    );
    await fetch("/api/admin/angket", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: q.id, [field]: nextVal }),
    });
  };

  const exportRows = useMemo(() => {
    return responList.map((r, idx) => {
      const row: Record<string, string | number> = {
        No: idx + 1,
        "Nama Santri": r.pendaftaran?.namaLengkap || "-",
        Program: r.pendaftaran?.program?.nama || "-",
        Periode: r.pendaftaran?.periode?.nama || "-",
        "Tanggal Isi": new Date(r.createdAt).toLocaleDateString("id-ID"),
      };
      for (const q of pertanyaanList) {
        const val = r.jawaban?.[q.id];
        row[q.judul] = Array.isArray(val)
          ? val.join(", ")
          : val !== undefined && val !== null
            ? String(val)
            : "-";
      }
      return row;
    });
  }, [responList, pertanyaanList]);

  const tipeLabel = (t: string) =>
    ANGKET_TIPE_OPTIONS.find((o) => o.value === t)?.label || t;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Pengaturan Angket Santri
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Atur formulir angket dinamis ala Google Form sebagai syarat membuka &amp; mengunduh syahadah santri.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("builder")}
            className={`btn flex items-center gap-2 text-sm ${
              activeTab === "builder" ? "btn-primary" : "btn-secondary"
            }`}
          >
            <FaClipboardList /> Form Builder ({pertanyaanList.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("rekap")}
            className={`btn flex items-center gap-2 text-sm ${
              activeTab === "rekap" ? "btn-primary" : "btn-secondary"
            }`}
          >
            <FaTable /> Rekap Jawaban ({responList.length})
          </button>
        </div>
      </div>

      {/* Saklar Aktifkan Tombol Isi Angket di Portal Santri per Periode */}
      <div className="card space-y-3">
        <div>
          <h2 className="text-sm font-bold text-white uppercase tracking-wider">
            Aktifkan Pengisian Angket di Portal Santri (per Periode)
          </h2>
          <p className="text-xs text-gray-400">
            Nyalakan saat akhir periode agar tombol <strong>Isi Angket</strong> muncul di halaman utama santri. Syahadah santri akan otomatis terbuka setelah angket diisi.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {periodes.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => togglePeriodeAngket(p)}
              className={`px-3 py-2 rounded-lg text-xs font-bold border transition flex items-center gap-2 ${
                p.angketAktif
                  ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                  : "bg-gray-800/80 text-gray-400 border-gray-700 hover:bg-gray-800"
              }`}
            >
              <span>{p.nama}</span>
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] ${
                  p.angketAktif ? "bg-amber-500 text-black" : "bg-gray-700 text-gray-300"
                }`}
              >
                {p.angketAktif ? "ANGKET AKTIF" : "NONAKTIF"}
              </span>
            </button>
          ))}
        </div>
      </div>

      {activeTab === "builder" ? (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <p className="text-xs text-gray-400">
              Santri akan melihat seluruh pertanyaan berstatus <strong>Aktif</strong> sesuai urutan di bawah.
            </p>
            <button
              type="button"
              onClick={openCreateForm}
              className="btn btn-primary flex items-center gap-2 text-sm"
            >
              <FaPlus /> Tambah Pertanyaan
            </button>
          </div>

          {loading ? (
            <div className="card text-center text-gray-400 py-10">
              Memuat pertanyaan angket...
            </div>
          ) : pertanyaanList.length === 0 ? (
            <div className="card text-center py-12 space-y-3">
              <p className="text-gray-300 font-semibold">
                Belum ada pertanyaan angket.
              </p>
              <p className="text-xs text-gray-500">
                Tambahkan pertanyaan seperti kesan/pesan, pilihan ganda, rating pengajar, atau upload foto/screenshot.
              </p>
              <button
                type="button"
                onClick={openCreateForm}
                className="btn btn-primary inline-flex items-center gap-2 text-sm"
              >
                <FaPlus /> Buat Pertanyaan Pertama
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {pertanyaanList.map((q, idx) => (
                <div
                  key={q.id}
                  className={`card p-4 border ${
                    q.aktif
                      ? "border-border"
                      : "border-gray-800 opacity-60"
                  }`}
                >
                  <div className="flex flex-col md:flex-row justify-between gap-4">
                    <div className="space-y-1.5 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 rounded bg-primary/20 text-primary text-xs font-bold">
                          #{idx + 1}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-blue-500/15 text-blue-300 text-xs font-semibold">
                          {tipeLabel(q.tipe)}
                        </span>
                        {q.wajib ? (
                          <span className="px-2 py-0.5 rounded bg-red-500/15 text-red-300 text-xs font-semibold">
                            Wajib
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded bg-gray-700 text-gray-300 text-xs">
                            Opsional
                          </span>
                        )}
                        {!q.aktif && (
                          <span className="px-2 py-0.5 rounded bg-gray-800 text-gray-400 text-xs">
                            Nonaktif
                          </span>
                        )}
                      </div>
                      <h3 className="text-white font-bold text-base">
                        {q.judul}
                      </h3>
                      {q.deskripsi && (
                        <p className="text-xs text-gray-400">{q.deskripsi}</p>
                      )}
                      {Array.isArray(q.opsi) && q.opsi.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {q.opsi.map((opt, oi) => (
                            <span
                              key={oi}
                              className="px-2.5 py-0.5 rounded-full bg-black/30 border border-gray-700 text-xs text-gray-300"
                            >
                              {opt}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                      <button
                        type="button"
                        onClick={() => toggleQuickField(q, "wajib")}
                        className="px-2.5 py-1.5 rounded text-xs font-semibold bg-gray-800 hover:bg-gray-700 text-gray-200"
                      >
                        {q.wajib ? "Set Opsional" : "Set Wajib"}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleQuickField(q, "aktif")}
                        className="px-2.5 py-1.5 rounded text-xs font-semibold bg-gray-800 hover:bg-gray-700 text-gray-200"
                      >
                        {q.aktif ? "Nonaktifkan" : "Aktifkan"}
                      </button>
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveOrder(idx, -1)}
                        className="p-2 rounded bg-gray-800 hover:bg-gray-700 text-gray-300 disabled:opacity-30"
                        title="Naik"
                      >
                        <FaArrowUp />
                      </button>
                      <button
                        type="button"
                        disabled={idx === pertanyaanList.length - 1}
                        onClick={() => moveOrder(idx, 1)}
                        className="p-2 rounded bg-gray-800 hover:bg-gray-700 text-gray-300 disabled:opacity-30"
                        title="Turun"
                      >
                        <FaArrowDown />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditForm(q)}
                        className="p-2 rounded text-blue-400 hover:bg-blue-400/10"
                        title="Edit"
                      >
                        <FaEdit />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(q)}
                        className="p-2 rounded text-red-400 hover:bg-red-400/10"
                        title="Hapus"
                      >
                        <FaTrash />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <p className="text-sm text-gray-300">
              Total santri yang sudah mengisi angket:{" "}
              <strong className="text-white">{responList.length}</strong>
            </p>
            <ExportExcelButton
              data={exportRows}
              filename="Rekap_Angket_Santri"
              sheetName="Angket"
            />
          </div>

          <div className="card table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>No</th>
                  <th>Santri / Program</th>
                  <th>Tanggal Isi</th>
                  {pertanyaanList.map((q) => (
                    <th key={q.id} className="min-w-[160px]">
                      {q.judul}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {responList.length === 0 ? (
                  <tr>
                    <td
                      colSpan={3 + pertanyaanList.length}
                      className="text-center text-gray-500"
                    >
                      Belum ada santri yang mengisi angket.
                    </td>
                  </tr>
                ) : (
                  responList.map((r, idx) => (
                    <tr key={r.id}>
                      <td>{idx + 1}</td>
                      <td>
                        <div className="font-semibold text-white">
                          {r.pendaftaran?.namaLengkap}
                        </div>
                        <div className="text-xs text-blue-400">
                          {r.pendaftaran?.program?.nama} ·{" "}
                          {r.pendaftaran?.periode?.nama}
                        </div>
                      </td>
                      <td className="text-xs text-gray-400 whitespace-nowrap">
                        {new Date(r.createdAt).toLocaleDateString("id-ID", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </td>
                      {pertanyaanList.map((q) => {
                        const val = r.jawaban?.[q.id];
                        if (
                          q.tipe === "IMAGE" &&
                          typeof val === "string" &&
                          val.startsWith("http")
                        ) {
                          return (
                            <td key={q.id}>
                              <a
                                href={val}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 text-xs text-emerald-400 hover:underline"
                              >
                                <FaImage /> Lihat Foto
                              </a>
                            </td>
                          );
                        }
                        if (q.tipe === "RATING" && val) {
                          return (
                            <td key={q.id} className="text-yellow-400 font-bold">
                              {"★".repeat(Number(val) || 0)} ({String(val)}/5)
                            </td>
                          );
                        }
                        return (
                          <td key={q.id} className="text-xs text-gray-300">
                            {Array.isArray(val)
                              ? val.join(", ")
                              : val !== undefined && val !== null && val !== ""
                                ? String(val)
                                : "-"}
                          </td>
                        );
                      })}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Tambah / Edit Pertanyaan */}
      {showForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setShowForm(false)}
        >
          <div
            className="bg-surface border border-border rounded-xl max-w-lg w-full p-6 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border pb-3 mb-4">
              <h2 className="text-lg font-bold text-white">
                {editingId ? "Edit Pertanyaan Angket" : "Tambah Pertanyaan Baru"}
              </h2>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="text-gray-400 hover:text-white"
              >
                <FaTimes />
              </button>
            </div>

            <form onSubmit={handleSubmitQuestion} className="space-y-4">
              <div className="form-group mb-0">
                <label className="form-label">
                  Teks Pertanyaan <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={judul}
                  onChange={(e) => setJudul(e.target.value)}
                  className="form-control"
                  placeholder="Contoh: Bagaimana penilaian Anda terhadap metode pembelajaran?"
                  required
                />
              </div>

              <div className="form-group mb-0">
                <label className="form-label">Keterangan / Petunjuk (Opsional)</label>
                <input
                  type="text"
                  value={deskripsi}
                  onChange={(e) => setDeskripsi(e.target.value)}
                  className="form-control"
                  placeholder="Contoh: Upload screenshot ulasan Google Maps"
                />
              </div>

              <div className="form-group mb-0">
                <label className="form-label">Tipe Jawaban</label>
                <select
                  value={tipe}
                  onChange={(e) => setTipe(e.target.value as AngketTipe)}
                  className="form-control"
                >
                  {ANGKET_TIPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {NEED_OPTIONS_TYPES.includes(tipe) && (
                <div className="space-y-2 rounded-lg border border-gray-700 bg-black/20 p-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold uppercase text-gray-400">
                      Daftar Opsi Pilihan
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setOpsiList((prev) => [...prev, `Opsi ${prev.length + 1}`])
                      }
                      className="text-xs text-blue-400 hover:underline flex items-center gap-1"
                    >
                      <FaPlus /> Tambah Opsi
                    </button>
                  </div>
                  {opsiList.map((opt, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={opt}
                        onChange={(e) =>
                          setOpsiList((prev) =>
                            prev.map((o, i) => (i === idx ? e.target.value : o)),
                          )
                        }
                        className="form-control py-1.5 text-sm"
                        placeholder={`Opsi ${idx + 1}`}
                      />
                      {opsiList.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setOpsiList((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-2 text-red-400 hover:bg-red-500/10 rounded"
                        >
                          <FaTimes />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center gap-6 pt-1">
                <label className="flex items-center gap-2 text-sm text-gray-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={wajib}
                    onChange={(e) => setWajib(e.target.checked)}
                    className="w-4 h-4"
                  />
                  <span>Wajib diisi santri</span>
                </label>
                <label className="flex items-center gap-2 text-sm text-gray-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={aktif}
                    onChange={(e) => setAktif(e.target.checked)}
                    className="w-4 h-4"
                  />
                  <span>Aktif ditampilkan</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-border">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="btn btn-secondary text-sm"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="btn btn-primary flex items-center gap-2 text-sm"
                >
                  <FaSave /> {saving ? "Menyimpan..." : "Simpan Pertanyaan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
