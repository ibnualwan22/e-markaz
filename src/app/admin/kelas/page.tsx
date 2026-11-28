"use client";

import { useEffect, useState } from "react";
import { Alert, Toast } from "@/lib/swal";
import {
  FaPlus,
  FaEdit,
  FaTrash,
  FaUsers,
  FaChalkboardTeacher,
  FaVideo,
  FaClock,
  FaTimes,
  FaSave,
} from "react-icons/fa";

type PeriodeOpt = {
  id: string;
  nama: string;
  statusAktif: boolean;
  statusPendaftaran: boolean;
};

type ProgramOpt = { id: string; nama: string };
type PengajarOpt = {
  id: string;
  username: string;
  namaLengkap: string | null;
  role: { name: string };
};

type KelasRow = {
  id: string;
  nama: string;
  programId: string;
  periodeId: string;
  pengajarId: string | null;
  jadwal: string | null;
  zoomUrl: string | null;
  program: { id: string; nama: string };
  periode: { id: string; nama: string };
  pengajar: { id: string; username: string; namaLengkap: string | null } | null;
  pendaftarans: { id: string; namaLengkap: string; noWa: string }[];
};

type SantriCandidate = {
  id: string;
  namaLengkap: string;
  noWa: string;
  programId: string;
  kelasId: string | null;
  program: { nama: string };
  kelas: { id: string; nama: string } | null;
};

export default function AdminKelasPage() {
  const [periodeId, setPeriodeId] = useState("");
  const [periodes, setPeriodes] = useState<PeriodeOpt[]>([]);
  const [programs, setPrograms] = useState<ProgramOpt[]>([]);
  const [pengajars, setPengajars] = useState<PengajarOpt[]>([]);
  const [kelasList, setKelasList] = useState<KelasRow[]>([]);
  const [pendaftarans, setPendaftarans] = useState<SantriCandidate[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal Tambah/Edit Kelas
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nama, setNama] = useState("");
  const [programId, setProgramId] = useState("");
  const [pengajarId, setPengajarId] = useState("");
  const [jadwal, setJadwal] = useState("");
  const [zoomUrl, setZoomUrl] = useState("");
  const [saving, setSaving] = useState(false);

  // Modal Alokasi Santri
  const [assignKelas, setAssignKelas] = useState<KelasRow | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [savingAssign, setSavingAssign] = useState(false);

  const loadData = async (targetPeriodeId?: string) => {
    setLoading(true);
    try {
      const qs = targetPeriodeId
        ? `?periodeId=${encodeURIComponent(targetPeriodeId)}`
        : "";
      const res = await fetch(`/api/admin/kelas${qs}`);
      if (!res.ok) return;
      const json = await res.json();
      setPeriodeId(json.periodeId || "");
      setPeriodes(json.periodes || []);
      setPrograms(json.programs || []);
      setPengajars(json.pengajars || []);
      setKelasList(json.kelasList || []);
      setPendaftarans(json.pendaftarans || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let ignore = false;
    fetch("/api/admin/kelas")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (ignore || !json) return;
        setPeriodeId(json.periodeId || "");
        setPeriodes(json.periodes || []);
        setPrograms(json.programs || []);
        setPengajars(json.pengajars || []);
        setKelasList(json.kelasList || []);
        setPendaftarans(json.pendaftarans || []);
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setNama("");
    setProgramId(programs[0]?.id || "");
    setPengajarId("");
    setJadwal("");
    setZoomUrl("");
    setShowForm(true);
  };

  const openEdit = (k: KelasRow) => {
    setEditingId(k.id);
    setNama(k.nama);
    setProgramId(k.programId);
    setPengajarId(k.pengajarId || "");
    setJadwal(k.jadwal || "");
    setZoomUrl(k.zoomUrl || "");
    setShowForm(true);
  };

  const handleSaveKelas = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nama.trim() || !programId || !periodeId) {
      Alert.fire("Belum Lengkap", "Nama kelas, program, dan periode wajib dipilih.", "warning");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/admin/kelas", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingId ? { id: editingId } : {}),
          nama,
          programId,
          periodeId,
          pengajarId: pengajarId || null,
          jadwal,
          zoomUrl,
        }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || "Gagal menyimpan kelas");
      }
      Toast.fire({
        icon: "success",
        title: editingId ? "Kelas diperbarui" : "Kelas baru dibuat",
      });
      setShowForm(false);
      await loadData(periodeId);
    } catch (err: unknown) {
      Alert.fire("Gagal", err instanceof Error ? err.message : "Terjadi kesalahan", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (k: KelasRow) => {
    const confirm = await Alert.fire({
      title: `Hapus Kelas "${k.nama}"?`,
      text: `Santri yang berada di kelas ini (${k.pendaftarans.length} santri) akan dilepas alokasi kelasnya, data santri tetap aman.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Ya, Hapus",
      confirmButtonColor: "#ef4444",
    });
    if (!confirm.isConfirmed) return;

    const res = await fetch(`/api/admin/kelas?id=${encodeURIComponent(k.id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      Toast.fire({ icon: "success", title: "Kelas dihapus" });
      loadData(periodeId);
    }
  };

  const openAssignModal = (k: KelasRow) => {
    setAssignKelas(k);
    setSelectedIds(k.pendaftarans.map((p) => p.id));
  };

  const handleSaveAssign = async () => {
    if (!assignKelas) return;
    setSavingAssign(true);
    try {
      const res = await fetch("/api/admin/kelas", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "assign",
          kelasId: assignKelas.id,
          pendaftaranIds: selectedIds,
        }),
      });
      if (!res.ok) throw new Error("Gagal menyimpan alokasi kelas");
      Toast.fire({ icon: "success", title: "Alokasi santri tersimpan" });
      setAssignKelas(null);
      await loadData(periodeId);
    } catch (err: unknown) {
      Alert.fire("Gagal", err instanceof Error ? err.message : "Gagal alokasi", "error");
    } finally {
      setSavingAssign(false);
    }
  };

  const unassignedCount = pendaftarans.filter((p) => !p.kelasId).length;
  const assignCandidates = assignKelas
    ? pendaftarans.filter((p) => p.programId === assignKelas.programId)
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Manajemen Kelas &amp; Pengajar
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Bagi santri ke dalam kelas/kelompok per periode, tentukan pengajar, jadwal, dan link Zoom kelas.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={periodeId}
            onChange={(e) => {
              setPeriodeId(e.target.value);
              loadData(e.target.value);
            }}
            className="form-control w-auto"
          >
            <option value="__PRIVATE__">Program Private (Non-Periode)</option>
            {periodes.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nama}
                {p.statusAktif ? " (Belajar Aktif)" : ""}
                {p.statusPendaftaran ? " (PPDB)" : ""}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={openCreate}
            disabled={!periodeId}
            className="btn btn-primary flex items-center gap-2 text-sm"
          >
            <FaPlus /> Buat Kelas
          </button>
        </div>
      </div>

      {/* Ringkasan */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card p-4">
          <p className="text-xs text-gray-400">Total Kelas di Periode Ini</p>
          <p className="text-2xl font-bold text-white mt-1">{kelasList.length}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-gray-400">Santri Diterima di Periode Ini</p>
          <p className="text-2xl font-bold text-emerald-400 mt-1">{pendaftarans.length}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-gray-400">Belum Masuk Kelas</p>
          <p className="text-2xl font-bold text-amber-400 mt-1">{unassignedCount}</p>
        </div>
      </div>

      {loading ? (
        <div className="card text-center text-gray-400 py-10">
          Memuat data kelas...
        </div>
      ) : kelasList.length === 0 ? (
        <div className="card text-center py-12 space-y-3">
          <p className="text-gray-300 font-semibold">
            Belum ada kelas untuk periode ini.
          </p>
          <p className="text-xs text-gray-500">
            Contoh: buat kelas &ldquo;E-Kalam A&rdquo;, pilih pengajar dan link Zoom, lalu alokasikan santri ke dalamnya.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="btn btn-primary inline-flex items-center gap-2 text-sm"
          >
            <FaPlus /> Buat Kelas Pertama
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {kelasList.map((k) => (
            <div key={k.id} className="card p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-blue-500/15 text-blue-300">
                      {k.program.nama}
                    </span>
                    <h3 className="text-lg font-bold text-white mt-1">{k.nama}</h3>
                  </div>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(k)}
                      className="p-2 text-blue-400 hover:bg-blue-400/10 rounded"
                      title="Edit Kelas"
                    >
                      <FaEdit />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(k)}
                      className="p-2 text-red-400 hover:bg-red-400/10 rounded"
                      title="Hapus Kelas"
                    >
                      <FaTrash />
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs text-gray-300 pt-1">
                  <p className="flex items-center gap-2">
                    <FaChalkboardTeacher className="text-primary shrink-0" />
                    <span>
                      Pengajar:{" "}
                      <strong className="text-white">
                        {k.pengajar
                          ? k.pengajar.namaLengkap || k.pengajar.username
                          : "Belum ditentukan"}
                      </strong>
                    </span>
                  </p>
                  {k.jadwal && (
                    <p className="flex items-center gap-2">
                      <FaClock className="text-amber-400 shrink-0" />
                      <span>{k.jadwal}</span>
                    </p>
                  )}
                  {k.zoomUrl && (
                    <p className="flex items-center gap-2 truncate">
                      <FaVideo className="text-sky-400 shrink-0" />
                      <a
                        href={k.zoomUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sky-400 hover:underline truncate"
                      >
                        Link Zoom Kelas ↗
                      </a>
                    </p>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-border flex items-center justify-between">
                <span className="text-xs font-semibold text-gray-300 flex items-center gap-1.5">
                  <FaUsers className="text-emerald-400" /> {k.pendaftarans.length} Santri
                </span>
                <button
                  type="button"
                  onClick={() => openAssignModal(k)}
                  className="btn btn-secondary text-xs py-1.5 px-3"
                >
                  Atur Anggota
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Tambah / Edit Kelas */}
      {showForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setShowForm(false)}
        >
          <div
            className="bg-surface border border-border rounded-xl max-w-md w-full p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border pb-3 mb-4">
              <h2 className="text-lg font-bold text-white">
                {editingId ? "Edit Kelas" : "Buat Kelas Baru"}
              </h2>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="text-gray-400 hover:text-white"
              >
                <FaTimes />
              </button>
            </div>

            <form onSubmit={handleSaveKelas} className="space-y-4">
              <div className="form-group mb-0">
                <label className="form-label">Nama Kelas *</label>
                <input
                  type="text"
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  required
                  className="form-control"
                  placeholder="Contoh: E-Kalam A (Malam)"
                />
              </div>

              <div className="form-group mb-0">
                <label className="form-label">Program *</label>
                <select
                  value={programId}
                  onChange={(e) => setProgramId(e.target.value)}
                  required
                  className="form-control"
                >
                  <option value="">-- Pilih Program --</option>
                  {programs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nama}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group mb-0">
                <label className="form-label">Pengajar / Ustadz(ah)</label>
                <select
                  value={pengajarId}
                  onChange={(e) => setPengajarId(e.target.value)}
                  className="form-control"
                >
                  <option value="">-- Belum Ditentukan --</option>
                  {pengajars.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.namaLengkap || u.username} ({u.role.name})
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group mb-0">
                <label className="form-label">Jadwal Belajar (Opsional)</label>
                <input
                  type="text"
                  value={jadwal}
                  onChange={(e) => setJadwal(e.target.value)}
                  className="form-control"
                  placeholder="Contoh: Senin–Jumat, 20.00 WIB"
                />
              </div>

              <div className="form-group mb-0">
                <label className="form-label">Link Zoom Khusus Kelas (Opsional)</label>
                <input
                  type="url"
                  value={zoomUrl}
                  onChange={(e) => setZoomUrl(e.target.value)}
                  className="form-control"
                  placeholder="https://zoom.us/j/..."
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-border">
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
                  className="btn btn-primary text-sm flex items-center gap-2"
                >
                  <FaSave /> {saving ? "Menyimpan..." : "Simpan Kelas"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Alokasi Anggota Kelas */}
      {assignKelas && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setAssignKelas(null)}
        >
          <div
            className="bg-surface border border-border rounded-xl max-w-lg w-full p-6 max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border pb-3 mb-4">
              <div>
                <h2 className="text-lg font-bold text-white">
                  Anggota Kelas: {assignKelas.nama}
                </h2>
                <p className="text-xs text-gray-400">
                  Program {assignKelas.program.nama} · Terpilih {selectedIds.length} santri
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAssignKelas(null)}
                className="text-gray-400 hover:text-white"
              >
                <FaTimes />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {assignCandidates.length === 0 ? (
                <p className="text-sm text-gray-500 text-center py-6">
                  Belum ada santri DITERIMA pada program {assignKelas.program.nama} di periode ini.
                </p>
              ) : (
                assignCandidates.map((s) => {
                  const checked = selectedIds.includes(s.id);
                  const inOtherClass = s.kelas && s.kelas.id !== assignKelas.id;
                  return (
                    <label
                      key={s.id}
                      className={`flex items-center justify-between gap-3 p-3 rounded-lg border cursor-pointer transition ${
                        checked
                          ? "border-primary bg-primary/10"
                          : "border-border bg-black/20 hover:bg-black/30"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            setSelectedIds((prev) =>
                              e.target.checked
                                ? [...prev, s.id]
                                : prev.filter((id) => id !== s.id),
                            );
                          }}
                          className="w-4 h-4"
                        />
                        <div>
                          <div className="text-sm font-semibold text-white">
                            {s.namaLengkap}
                          </div>
                          <div className="text-xs text-gray-400">{s.noWa}</div>
                        </div>
                      </div>
                      {inOtherClass && (
                        <span className="text-[10px] px-2 py-0.5 rounded bg-amber-500/20 text-amber-300">
                          Saat ini di: {s.kelas?.nama}
                        </span>
                      )}
                    </label>
                  );
                })
              )}
            </div>

            <div className="flex justify-end gap-2 pt-4 mt-4 border-t border-border">
              <button
                type="button"
                onClick={() => setAssignKelas(null)}
                className="btn btn-secondary text-sm"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={savingAssign}
                onClick={handleSaveAssign}
                className="btn btn-primary text-sm flex items-center gap-2"
              >
                <FaSave /> {savingAssign ? "Menyimpan..." : "Simpan Anggota"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
