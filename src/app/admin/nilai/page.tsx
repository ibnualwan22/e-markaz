"use client";

import { useEffect, useState } from "react";
import { Alert, Toast } from "@/lib/swal";
import { getPredikatNilai } from "@/lib/syahadah-emarkaz";
import { FaSave, FaExternalLinkAlt } from "react-icons/fa";

type PeriodeOpt = {
  id: string;
  nama: string;
  statusAktif: boolean;
  angketAktif: boolean;
  syahadahAktif: boolean;
};

type ProgramOpt = { id: string; nama: string };
type KelasOpt = { id: string; nama: string; programId: string };

type NilaiRow = {
  id: string;
  namaLengkap: string;
  nilaiAkumulatif: number | null;
  isMusyarokah: boolean;
  program: { id: string; nama: string };
  kelas: { id: string; nama: string } | null;
  angketRespon: { id: string } | null;
};

type DraftMap = Record<string, { nilai: string; isMusyarokah: boolean }>;

export default function AdminNilaiPage() {
  const [periodeId, setPeriodeId] = useState("");
  const [programId, setProgramId] = useState("");
  const [kelasId, setKelasId] = useState("");
  const [periodes, setPeriodes] = useState<PeriodeOpt[]>([]);
  const [programs, setPrograms] = useState<ProgramOpt[]>([]);
  const [kelasList, setKelasList] = useState<KelasOpt[]>([]);
  const [rows, setRows] = useState<NilaiRow[]>([]);
  const [drafts, setDrafts] = useState<DraftMap>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const buildDrafts = (list: NilaiRow[]): DraftMap => {
    const map: DraftMap = {};
    for (const r of list) {
      map[r.id] = {
        nilai: r.nilaiAkumulatif !== null ? String(r.nilaiAkumulatif) : "",
        isMusyarokah: Boolean(r.isMusyarokah),
      };
    }
    return map;
  };

  const fetchNilai = async (pId?: string, prId?: string, kId?: string) => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (pId) sp.set("periodeId", pId);
      if (prId) sp.set("programId", prId);
      if (kId) sp.set("kelasId", kId);
      const res = await fetch(`/api/admin/nilai?${sp.toString()}`);
      if (!res.ok) return;
      const json = await res.json();
      setPeriodeId(json.periodeId || "");
      setPeriodes(json.periodes || []);
      setPrograms(json.programs || []);
      setKelasList(json.kelasList || []);
      const list: NilaiRow[] = json.rows || [];
      setRows(list);
      setDrafts(buildDrafts(list));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let ignore = false;
    fetch("/api/admin/nilai")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (ignore || !json) return;
        setPeriodeId(json.periodeId || "");
        setPeriodes(json.periodes || []);
        setPrograms(json.programs || []);
        setKelasList(json.kelasList || []);
        const list: NilaiRow[] = json.rows || [];
        setRows(list);
        setDrafts(buildDrafts(list));
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, []);

  const handleSaveAll = async () => {
    if (rows.length === 0) return;
    setSaving(true);
    try {
      const updates = rows.map((r) => {
        const d = drafts[r.id] || { nilai: "", isMusyarokah: false };
        const parsed = d.nilai.trim() === "" ? null : Number(d.nilai);
        return {
          id: r.id,
          nilaiAkumulatif: parsed !== null && !Number.isNaN(parsed) ? parsed : null,
          isMusyarokah: d.isMusyarokah,
        };
      });
      const res = await fetch("/api/admin/nilai", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ updates }),
      });
      if (!res.ok) throw new Error("Gagal menyimpan nilai");
      Toast.fire({
        icon: "success",
        title: `${updates.length} data nilai berhasil disimpan`,
      });
      await fetchNilai(periodeId, programId, kelasId);
    } catch (err: unknown) {
      Alert.fire("Gagal", err instanceof Error ? err.message : "Gagal menyimpan", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Input Nilai Akumulatif &amp; Kelulusan
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Masukkan nilai akhir akumulatif santri (0–100) atau centang <strong>Musyarokah</strong> jika sertifikat tanpa nilai.
          </p>
        </div>

        <button
          type="button"
          disabled={saving || rows.length === 0}
          onClick={handleSaveAll}
          className="btn btn-primary flex items-center gap-2 text-sm"
        >
          <FaSave /> {saving ? "Menyimpan..." : "Simpan Semua Nilai"}
        </button>
      </div>

      {/* Filter Bar */}
      <div className="card p-4 grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="form-group mb-0">
          <label className="form-label text-xs">Periode</label>
          <select
            value={periodeId}
            onChange={(e) => {
              const nextP = e.target.value;
              setPeriodeId(nextP);
              setKelasId("");
              fetchNilai(nextP, programId, "");
            }}
            className="form-control"
          >
            <option value="__PRIVATE__">Program Private (Non-Periode)</option>
            {periodes.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nama}
                {p.statusAktif ? " (Belajar Aktif)" : ""}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group mb-0">
          <label className="form-label text-xs">Program</label>
          <select
            value={programId}
            onChange={(e) => {
              const nextPr = e.target.value;
              setProgramId(nextPr);
              setKelasId("");
              fetchNilai(periodeId, nextPr, "");
            }}
            className="form-control"
          >
            <option value="">-- Semua Program --</option>
            {programs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nama}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group mb-0">
          <label className="form-label text-xs">Kelas</label>
          <select
            value={kelasId}
            onChange={(e) => {
              const nextK = e.target.value;
              setKelasId(nextK);
              fetchNilai(periodeId, programId, nextK);
            }}
            className="form-control"
          >
            <option value="">-- Semua Kelas --</option>
            {kelasList.map((k) => (
              <option key={k.id} value={k.id}>
                {k.nama}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Tabel Nilai */}
      <div className="card table-wrapper">
        <table>
          <thead>
            <tr>
              <th>No</th>
              <th>Nama Santri</th>
              <th>Program / Kelas</th>
              <th className="w-36">Nilai Akumulatif</th>
              <th>Predikat</th>
              <th className="text-center">Musyarokah</th>
              <th>Angket</th>
              <th>Verifikasi QR</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={8} className="text-center text-gray-400">
                  Memuat data santri...
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="text-center text-gray-500">
                  Belum ada santri DITERIMA pada filter ini.
                </td>
              </tr>
            ) : (
              rows.map((r, idx) => {
                const d = drafts[r.id] || { nilai: "", isMusyarokah: false };
                const num = d.nilai.trim() === "" ? null : Number(d.nilai);
                const predikat = d.isMusyarokah
                  ? "Musyarokah (Keikutsertaan)"
                  : getPredikatNilai(num).indo;
                return (
                  <tr key={r.id}>
                    <td>{idx + 1}</td>
                    <td className="font-semibold text-white">{r.namaLengkap}</td>
                    <td>
                      <div className="text-blue-400 text-sm">{r.program.nama}</div>
                      {r.kelas && (
                        <div className="text-xs text-gray-400">Kelas: {r.kelas.nama}</div>
                      )}
                    </td>
                    <td>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="0.5"
                        disabled={d.isMusyarokah}
                        value={d.nilai}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [r.id]: { ...d, nilai: e.target.value },
                          }))
                        }
                        placeholder="0–100"
                        className="form-control py-1.5 text-sm font-bold disabled:opacity-40"
                      />
                    </td>
                    <td className="text-xs text-gray-300">{predikat}</td>
                    <td className="text-center">
                      <input
                        type="checkbox"
                        checked={d.isMusyarokah}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [r.id]: { ...d, isMusyarokah: e.target.checked },
                          }))
                        }
                        className="w-4 h-4 cursor-pointer"
                      />
                    </td>
                    <td>
                      {r.angketRespon ? (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-300">
                          Sudah Isi
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[11px] bg-gray-800 text-gray-400">
                          Belum
                        </span>
                      )}
                    </td>
                    <td>
                      <a
                        href={`/verifikasi/${r.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-sky-400 hover:underline"
                      >
                        Lihat <FaExternalLinkAlt size={10} />
                      </a>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
