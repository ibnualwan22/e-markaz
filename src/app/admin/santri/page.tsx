"use client";

import { useState, useEffect } from "react";
import { getSantriGlobal, resetUserPassword, getPrograms, getPeriodes, downloadTemplate, importSantriData, updateSantriName, deleteSantri } from "./actions";
import { getSantriDurationInfo } from "@/lib/santri-status";
import { Alert } from "@/lib/swal";
import { FaEye, FaArrowRight, FaKey, FaFileExcel, FaDownload, FaUpload, FaEdit, FaTrash } from "react-icons/fa";

type OptionItem = {
  id: string;
  nama: string;
  isPrivate?: boolean;
  durasiHari?: number | null;
  statusAktif?: boolean;
};

type SantriItem = {
  id: string;
  isActive: boolean;
  masaBerlaku: string | Date | null;
  createdAt: string | Date;
  hadirCount?: number;
  user: {
    id: string;
    username: string;
    pendaftarans?: {
      id: string;
      status: string;
      nilaiAkumulatif: number | null;
      isMusyarokah: boolean;
      program: { nama: string; isPrivate?: boolean; durasiHari?: number | null } | null;
      periode: { nama: string } | null;
      kelas: { nama: string } | null;
    }[];
  } | null;
  pendaftaran: {
    id: string;
    status: string;
    namaLengkap: string;
    jenisKelamin: string;
    tempatLahir: string;
    tanggalLahir: string | Date | null;
    noWa: string;
    email: string | null;
    detailAlamat: string;
    tanggalMulai: string | Date | null;
    tanggalSelesai: string | Date | null;
    program: {
      id: string;
      nama: string;
      durasiBulan?: number;
      isPrivate?: boolean;
      durasiHari?: number | null;
      minPertemuan?: number | null;
    } | null;
    periode: { id: string; nama: string; statusAktif?: boolean } | null;
    kelas?: {
      nama: string;
      pengajar: { namaLengkap: string | null; username: string } | null;
    } | null;
  };
};

type ImportResultItem = {
  namaLengkap: string;
  username: string;
  password: string;
};

export default function DataSantri() {
  const [data, setData] = useState<SantriItem[]>([]);
  const [programs, setPrograms] = useState<OptionItem[]>([]);
  const [periodes, setPeriodes] = useState<OptionItem[]>([]);
  
  const [showImportModal, setShowImportModal] = useState(false);
  const [selProgramId, setSelProgramId] = useState("");
  const [selPeriodeId, setSelPeriodeId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Filter & pencarian (default: Periode Aktif + Private & hanya santri AKTIF)
  const [searchQuery, setSearchQuery] = useState("");
  const [filterProgramId, setFilterProgramId] = useState("");
  const [filterPeriodeId, setFilterPeriodeId] = useState("__ACTIVE_PLUS_PRIVATE__");
  const [filterStatus, setFilterStatus] = useState("AKTIF");

  const activePeriodeId = periodes.find((p) => p.statusAktif)?.id || null;

  const filteredData = data.filter((item) => {
    const isPrivate = Boolean(item.pendaftaran?.program?.isPrivate);
    const matchSearch = !searchQuery || item.pendaftaran?.namaLengkap?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchProgram = !filterProgramId || item.pendaftaran?.program?.id === filterProgramId;
    const matchPeriode =
      !filterPeriodeId
        ? true
        : filterPeriodeId === "__ACTIVE_PLUS_PRIVATE__"
          ? isPrivate || (activePeriodeId ? item.pendaftaran?.periode?.id === activePeriodeId : true)
          : filterPeriodeId === "__PRIVATE__"
            ? isPrivate
            : item.pendaftaran?.periode?.id === filterPeriodeId;
    const dur = getSantriDurationInfo({
      isActive: item.isActive,
      masaBerlaku: item.masaBerlaku,
      isPrivate,
      tanggalMulai: item.pendaftaran?.tanggalMulai,
      periodeStatusAktif: item.pendaftaran?.periode?.statusAktif,
      pendaftaranStatus: item.pendaftaran?.status,
    });
    const matchStatus =
      filterStatus === "SEMUA" ? true :
      filterStatus === "AKTIF" ? dur.isEffectivelyActive :
      !dur.isEffectivelyActive;
    return matchSearch && matchProgram && matchPeriode && matchStatus;
  });

  const loadData = async () => {
    const [res, prog, per] = await Promise.all([
      getSantriGlobal(),
      getPrograms(),
      getPeriodes(),
    ]);
    setData(res as SantriItem[]);
    setPrograms(prog as OptionItem[]);
    setPeriodes(per as OptionItem[]);
  };

  useEffect(() => {
    let ignore = false;
    Promise.all([getSantriGlobal(), getPrograms(), getPeriodes()]).then(
      ([res, prog, per]) => {
        if (ignore) return;
        setData(res as SantriItem[]);
        setPrograms(prog as OptionItem[]);
        setPeriodes(per as OptionItem[]);
      },
    );
    return () => {
      ignore = true;
    };
  }, []);
  
  const showDetail = (item: SantriItem) => {
    const tgl = item.pendaftaran.tanggalLahir ? new Date(item.pendaftaran.tanggalLahir).toLocaleDateString('id-ID', {day: '2-digit', month: 'long', year: 'numeric'}) : '-';
    const isPriv = Boolean(item.pendaftaran.program?.isPrivate);
    const dur = getSantriDurationInfo({
      isActive: item.isActive,
      masaBerlaku: item.masaBerlaku,
      isPrivate: isPriv,
      tanggalMulai: item.pendaftaran.tanggalMulai,
      periodeStatusAktif: item.pendaftaran.periode?.statusAktif,
      pendaftaranStatus: item.pendaftaran.status,
    });
    const periodeLabel = isPriv
      ? dur.isWaitingStart
        ? "Program Private — Belum dimulai (menunggu absen HADIR ke-1)"
        : dur.sisaHari !== null && dur.sisaHari >= 0
          ? `Program Private — Sisa ${dur.sisaHari} hari (s.d. ${dur.masaBerlakuFormatted})`
          : `Program Private — Masa aktif habis (${dur.masaBerlakuFormatted})`
      : item.pendaftaran.periode?.nama || "-";
    const riwayatHtml = (item.user?.pendaftarans || []).length > 0
      ? `<hr class="border-gray-700 my-2" /><p class="font-bold text-gray-300 mb-1">Riwayat Program &amp; Periode (${item.user?.pendaftarans?.length}):</p><ul class="list-disc pl-5 text-xs space-y-1 text-gray-300">${(item.user?.pendaftarans || []).map((r) => `<li><b>${r.program?.nama || '-'}</b> — ${r.program?.isPrivate ? `Private (${r.program.durasiHari || 30} hari)` : (r.periode?.nama || '-')}${r.kelas?.nama ? ` (Kelas ${r.kelas.nama})` : ''} · <span class="text-blue-400">${r.status}</span>${r.nilaiAkumulatif !== null ? ` · Nilai: <b>${Math.round(r.nilaiAkumulatif)}</b>` : r.isMusyarokah ? ' · Musyarokah' : ''}</li>`).join('')}</ul>`
      : '';
    Alert.fire({
      title: 'Profil Lengkap Santri',
      html: `
        <div class="text-left space-y-2 mt-4 text-sm max-h-96 overflow-y-auto pr-2">
          <p><strong class="w-1/3 inline-block text-gray-400">Username Login:</strong> <span class="text-white">${item.user?.username || '-'}</span></p>
          <p><strong class="w-1/3 inline-block text-gray-400">Terdaftar Sejak:</strong> <span class="text-blue-400">${new Date(item.createdAt).toLocaleDateString('id-ID')}</span></p>
          <hr class="border-gray-700 my-2" />
          <p><strong class="w-1/3 inline-block text-gray-400">Nama Lengkap:</strong> ${item.pendaftaran.namaLengkap}</p>
          <p><strong class="w-1/3 inline-block text-gray-400">Jenis Kelamin:</strong> ${item.pendaftaran.jenisKelamin}</p>
          <p><strong class="w-1/3 inline-block text-gray-400">Tempat Lahir:</strong> ${item.pendaftaran.tempatLahir}</p>
          <p><strong class="w-1/3 inline-block text-gray-400">Tanggal Lahir:</strong> ${tgl}</p>
          <p><strong class="w-1/3 inline-block text-gray-400">No WA:</strong> ${item.pendaftaran.noWa}</p>
          <p><strong class="w-1/3 inline-block text-gray-400">Email:</strong> ${item.pendaftaran.email || '-'}</p>
          <hr class="border-gray-700 my-2" />
          <p><strong class="block text-gray-400 mb-1">Alamat Lengkap:</strong> ${item.pendaftaran.detailAlamat}</p>
          <hr class="border-gray-700 my-2" />
          <p><strong class="w-1/3 inline-block text-gray-400">Program Terakhir:</strong> <span class="text-blue-400">${item.pendaftaran.program?.nama}</span></p>
          <p><strong class="w-1/3 inline-block text-gray-400">${isPriv ? "Masa Aktif:" : "Periode Terakhir:"}</strong> <span class="text-gray-300">${periodeLabel}</span></p>
          ${isPriv && item.pendaftaran.program?.minPertemuan ? `<p><strong class="w-1/3 inline-block text-gray-400">Kehadiran:</strong> <span class="text-emerald-300">${item.hadirCount ?? 0} / ${item.pendaftaran.program.minPertemuan} pertemuan</span></p>` : ''}
          ${item.pendaftaran.kelas ? `<p><strong class="w-1/3 inline-block text-gray-400">Kelas:</strong> <span class="text-emerald-400">${item.pendaftaran.kelas.nama}</span></p>` : ''}
          ${riwayatHtml}
        </div>
      `,
      confirmButtonText: 'Tutup'
    });
  };

  const handleEditName = async (item: SantriItem) => {
    const confirm = await Alert.fire({
      title: 'Ubah Nama Santri',
      input: 'text',
      inputValue: item.pendaftaran.namaLengkap,
      showCancelButton: true,
      confirmButtonText: 'Simpan',
      cancelButtonText: 'Batal',
      inputValidator: (val) => !val ? 'Nama tidak boleh kosong' : null
    });

    if (confirm.isConfirmed) {
      const res = await updateSantriName(item.pendaftaran.id, confirm.value);
      if (res.success) {
        Alert.fire('Berhasil', 'Nama berhasil diperbarui.', 'success');
        loadData();
      } else {
        Alert.fire('Gagal', res.error, 'error');
      }
    }
  };

  const handleDeleteSantri = async (item: SantriItem) => {
    const confirm = await Alert.fire({
      title: 'Hapus Santri Permanen?',
      html: `Ini akan menghapus seluruh rekaman kehadiran, pendaftaran, dan login untuk santri ini. <br/><br/>Ketik ulang nama <b>${item.pendaftaran.namaLengkap}</b> untuk melanjutkan:`,
      input: 'text',
      showCancelButton: true,
      confirmButtonText: 'Hapus Permanen',
      cancelButtonText: 'Batal',
      confirmButtonColor: '#d33',
      inputValidator: (val) => val !== item.pendaftaran.namaLengkap ? 'Nama yang diketik tidak cocok' : null
    });

    if (confirm.isConfirmed) {
      const res = await deleteSantri(item.id);
      if (res.success) {
         Alert.fire('Terhapus', 'Data santri berhasil dihapus selamanya.', 'success');
         loadData();
      } else {
         Alert.fire('Gagal', res.error, 'error');
      }
    }
  };

  const handleLanjutPeriode = () => {
    Alert.fire({
      title: 'Lanjut Periode / Daftar Ulang',
      text: "Santri dapat mengajukan Lanjut Program / Daftar Ulang langsung dari halaman utama Portal Santri, lalu diverifikasi di menu Data Pendaftar.",
      icon: 'info',
      confirmButtonText: 'Oke'
    });
  };

  const handleResetPassword = async (userId: string, nama: string) => {
    const confirm = await Alert.fire({
      title: 'Reset Password?',
      text: `Apakah Anda yakin ingin mereset password untuk ${nama}?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Ya, Reset'
    });

    if (confirm.isConfirmed) {
      const res = await resetUserPassword(userId);
      if (res.success) {
        Alert.fire({
          title: 'Berhasil Reset',
          html: `<div class="text-left mt-4">
                   <p>Password baru untuk <b>${nama}</b> adalah:</p>
                   <div class="bg-gray-800 p-3 rounded mt-2 text-center text-xl font-mono tracking-widest text-green-400">
                      ${res.plainPassword}
                   </div>
                   <p class="text-xs text-gray-500 mt-2 text-center">Harap salin atau informasikan ke santri.</p>
                 </div>`,
          icon: 'success'
        });
      } else {
        Alert.fire('Gagal', res.error, 'error');
      }
    }
  };

  const onDownloadTemplate = async () => {
    try {
      const b64 = await downloadTemplate();
      const link = document.createElement("a");
      link.href = `data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64,${b64}`;
      link.download = "Template_Import_Santri.xlsx";
      link.click();
    } catch {
      Alert.fire("Error", "Gagal mengunduh template.", "error");
    }
  };

  const selectedImportProgram = programs.find((p) => p.id === selProgramId);
  const isImportPrivate = Boolean(selectedImportProgram?.isPrivate);

  const onSubmitImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selProgramId || (!isImportPrivate && !selPeriodeId) || !file) {
      return Alert.fire("Peringatan", "Harap pilih Program, Periode (untuk reguler), dan unggah file Excel.", "warning");
    }

    setIsLoading(true);
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const base64Data = (ev.target?.result as string).split(",")[1];
      const res = await importSantriData(base64Data, selProgramId, isImportPrivate ? null : selPeriodeId);
      setIsLoading(false);
      setShowImportModal(false);

      if (res.success) {
        const rowsHtml = ((res.results || []) as ImportResultItem[]).map((r) => `
          <tr><td class="border border-gray-600 px-2 py-1">${r.namaLengkap}</td><td class="border border-gray-600 px-2 py-1">${r.username}</td><td class="border border-gray-600 px-2 py-1 text-green-400 tracking-widest">${r.password}</td></tr>
        `).join("");

        Alert.fire({
          title: 'Import Berhasil!',
          html: `
            <div class="text-left max-h-96 overflow-y-auto">
              <p class="mb-2">Berhasil mengimpor <b>${res.count}</b> santri.</p>
              <table class="w-full text-xs text-left border-collapse border border-gray-600 mb-4">
                <thead><tr class="bg-gray-800"><th class="border border-gray-600 px-2 py-1">Nama</th><th class="border border-gray-600 px-2 py-1">Username</th><th class="border border-gray-600 px-2 py-1">Password</th></tr></thead>
                <tbody>${rowsHtml}</tbody>
              </table>
              <p class="text-[10px] text-yellow-500">Peringatan: Berikan rincian akun di atas ke masing-masing santri, atau klik Reset Password nantinya.</p>
            </div>
          `,
          icon: 'success',
          customClass: { popup: 'swal2-lg' }
        });
        loadData();
      } else {
        Alert.fire("Gagal Import", res.error, "error");
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div>
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 border-b border-border pb-4 gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Data Santri Global</h1>
          <p className="text-sm text-gray-400 mt-1">Total: {filteredData.length} dari {data.length} santri</p>
        </div>
        <div className="flex gap-2">
          <button onClick={onDownloadTemplate} className="btn bg-gray-700 hover:bg-gray-600 flex items-center gap-2">
            <FaDownload /> Template Excel
          </button>
          <button onClick={() => setShowImportModal(true)} className="btn bg-green-600 hover:bg-green-700 text-white flex items-center gap-2">
            <FaFileExcel /> Import Santri
          </button>
        </div>
      </div>

      <div className="card p-4 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="form-group mb-0">
            <label className="form-label">Cari Nama</label>
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Ketik nama santri..."
              className="form-control"
            />
          </div>
          <div className="form-group mb-0">
            <label className="form-label">Filter Program</label>
            <select value={filterProgramId} onChange={e => setFilterProgramId(e.target.value)} className="form-control">
              <option value="">-- Semua Program --</option>
              {programs.map(p => <option key={p.id} value={p.id}>{p.nama}</option>)}
            </select>
          </div>
          <div className="form-group mb-0">
            <label className="form-label">Filter Periode / Tipe</label>
            <select value={filterPeriodeId} onChange={e => setFilterPeriodeId(e.target.value)} className="form-control">
              <option value="__ACTIVE_PLUS_PRIVATE__">Periode Aktif + Private</option>
              <option value="__PRIVATE__">Khusus Program Private</option>
              <option value="">-- Semua Periode &amp; Private --</option>
              {periodes.map(p => (
                <option key={p.id} value={p.id}>
                  {p.nama}{p.statusAktif ? " (Aktif)" : ""}
                </option>
              ))}
            </select>
          </div>
          <div className="form-group mb-0">
            <label className="form-label">Status Santri</label>
            <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} className="form-control">
              <option value="AKTIF">Aktif</option>
              <option value="NONAKTIF">Tidak Aktif / Kadaluarsa</option>
              <option value="SEMUA">Semua</option>
            </select>
          </div>
        </div>
        {(searchQuery || filterProgramId || filterPeriodeId !== "__ACTIVE_PLUS_PRIVATE__" || filterStatus !== "AKTIF") && (
          <div className="mt-3">
            <button
              onClick={() => { setSearchQuery(""); setFilterProgramId(""); setFilterPeriodeId("__ACTIVE_PLUS_PRIVATE__"); setFilterStatus("AKTIF"); }}
              className="text-sm text-blue-400 hover:underline"
            >
              Reset filter
            </button>
          </div>
        )}
      </div>

      {showImportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="bg-surface border border-border p-6 rounded-lg shadow-xl w-full max-w-md animate-in zoom-in-95">
            <h2 className="text-xl font-bold text-white mb-4">Import Data Santri (Excel)</h2>
            <form onSubmit={onSubmitImport} className="space-y-4">
              <div>
                <label className="block text-sm text-gray-400 mb-1">Pilih Program</label>
                <select className="form-control" value={selProgramId} onChange={e => setSelProgramId(e.target.value)} required>
                  <option value="">-- Pilih Program --</option>
                  {programs.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.nama}{p.isPrivate ? ` [Private · ${p.durasiHari || 30} hari]` : ""}
                    </option>
                  ))}
                </select>
              </div>
              {!isImportPrivate ? (
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Pilih Periode</label>
                  <select className="form-control" value={selPeriodeId} onChange={e => setSelPeriodeId(e.target.value)} required>
                    <option value="">-- Pilih Periode --</option>
                    {periodes.map(p => <option key={p.id} value={p.id}>{p.nama}</option>)}
                  </select>
                </div>
              ) : (
                <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300">
                  Program Private tidak memerlukan periode. Durasi aktif akan dimulai otomatis saat santri pertama kali diabsen HADIR.
                </div>
              )}
              <div>
                <label className="block text-sm text-gray-400 mb-1">File Excel (.xlsx)</label>
                <input type="file" accept=".xlsx, .xls" className="form-control file:bg-primary file:border-none file:px-4 file:py-1.5 file:rounded file:text-white file:cursor-pointer file:mr-4 file:text-sm cursor-pointer" onChange={e => setFile(e.target.files?.[0] || null)} required />
              </div>
              <div className="pt-4 flex justify-end gap-2 border-t border-border mt-4">
                <button type="button" onClick={() => setShowImportModal(false)} className="btn bg-gray-700 hover:bg-gray-600">Batal</button>
                <button type="submit" disabled={isLoading} className="btn bg-green-600 hover:bg-green-700 flex items-center gap-2">
                  {isLoading ? 'Memproses...' : <><FaUpload /> Upload & Import</>}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="card table-wrapper">
        <table>
          <thead>
            <tr>
              <th>No</th>
              <th>Nama / Gender</th>
              <th>Program</th>
              <th>Periode / Sisa Masa Aktif</th>
              <th>Username</th>
              <th>Status</th>
              <th>Durasi</th>
              <th>Waktu Bergabung</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {filteredData.length === 0 ? (
              <tr><td colSpan={9} className="text-center">Belum ada data santri</td></tr>
            ) : filteredData.map((item, index) => {
              const isPrivate = Boolean(item.pendaftaran?.program?.isPrivate);
              const dur = getSantriDurationInfo({
                isActive: item.isActive,
                masaBerlaku: item.masaBerlaku,
                isPrivate,
                tanggalMulai: item.pendaftaran?.tanggalMulai,
                periodeStatusAktif: item.pendaftaran?.periode?.statusAktif,
                pendaftaranStatus: item.pendaftaran?.status,
              });
              const minPertemuan = item.pendaftaran?.program?.minPertemuan ?? 0;

              return (
              <tr key={item.id}>
                <td>{index + 1}</td>
                <td>
                  <div className="font-semibold text-white">{item.pendaftaran?.namaLengkap}</div>
                  <div className="text-xs text-gray-400 mt-1">{item.pendaftaran?.jenisKelamin === 'LAKI_LAKI' ? 'Laki-laki' : 'Perempuan'}</div>
                </td>
                <td>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-blue-400 font-medium">{item.pendaftaran?.program?.nama}</span>
                    {isPrivate && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                        PRIVATE
                      </span>
                    )}
                  </div>
                </td>
                <td>
                  {isPrivate ? (
                    dur.isWaitingStart ? (
                      <div>
                        <span className="text-xs font-semibold text-amber-300">Belum dimulai</span>
                        <div className="text-[11px] text-gray-400">Menunggu absen HADIR ke-1</div>
                      </div>
                    ) : dur.sisaHari !== null && dur.sisaHari >= 0 ? (
                      <div>
                        <span className="text-xs font-bold text-emerald-400">Sisa {dur.sisaHari} hari</span>
                        <div className="text-[11px] text-gray-400">s.d. {dur.masaBerlakuFormatted}</div>
                        {minPertemuan > 0 && (
                          <div className="text-[11px] text-sky-400">Hadir: {item.hadirCount ?? 0}/{minPertemuan}x</div>
                        )}
                      </div>
                    ) : (
                      <div>
                        <span className="text-xs font-bold text-red-400">Masa aktif habis</span>
                        {item.masaBerlaku && (
                          <div className="text-[11px] text-gray-500">Berakhir {dur.masaBerlakuFormatted}</div>
                        )}
                      </div>
                    )
                  ) : (
                    <span className="text-sm text-gray-300">{item.pendaftaran?.periode?.nama || "-"}</span>
                  )}
                </td>
                <td>
                  <span className="badge badge-success lowercase">{item.user?.username}</span>
                </td>
                <td>
                  {dur.isEffectivelyActive ? (
                    <div>
                      <span className="px-2 py-1 rounded-full text-xs font-semibold bg-green-500/20 text-green-400">
                        {dur.isWaitingStart ? "Aktif (Siap Mulai)" : "Aktif"}
                      </span>
                      {!isPrivate && (
                        <div className="text-[11px] text-gray-400 mt-1">Periode berjalan</div>
                      )}
                    </div>
                  ) : (
                    <div>
                      <span className="px-2 py-1 rounded-full text-xs font-semibold bg-red-500/20 text-red-400">
                        {isPrivate ? "Kedaluwarsa" : "Nonaktif"}
                      </span>
                      {isPrivate && item.masaBerlaku ? (
                        <div className="text-[11px] text-gray-500 mt-1">Berakhir {dur.masaBerlakuFormatted}</div>
                      ) : !isPrivate ? (
                        <div className="text-[11px] text-gray-500 mt-1">Periode tidak aktif</div>
                      ) : null}
                    </div>
                  )}
                </td>
                <td className="text-sm">
                  {isPrivate ? (
                    <div>
                      <div>{item.pendaftaran?.program?.durasiHari || 30} hari</div>
                      {minPertemuan > 0 && (
                        <div className="text-[11px] text-gray-400">Min. {minPertemuan}x</div>
                      )}
                    </div>
                  ) : (
                    item.pendaftaran?.program?.durasiBulan ? `${item.pendaftaran.program.durasiBulan} bulan` : "-"
                  )}
                </td>
                <td className="text-sm">
                  {new Date(item.createdAt).toLocaleDateString('id-ID')}
                </td>
                <td>
                  <div className="flex gap-2">
                    <button onClick={() => showDetail(item)} className="p-2 text-blue-400 hover:bg-blue-400/10 rounded" title="Lihat Detail Profil">
                      <FaEye />
                    </button>
                    <button onClick={() => handleEditName(item)} className="p-2 text-blue-300 hover:bg-blue-300/10 rounded" title="Ubah Nama">
                      <FaEdit />
                    </button>
                    <button onClick={() => handleDeleteSantri(item)} className="p-2 text-red-500 hover:bg-red-500/10 rounded" title="Hapus Data">
                      <FaTrash />
                    </button>
                    {item.user?.id && (
                      <button onClick={() => handleResetPassword(item.user!.id, item.pendaftaran.namaLengkap)} className="p-2 text-yellow-500 hover:bg-yellow-500/10 rounded" title="Reset Password">
                        <FaKey />
                      </button>
                    )}
                    <button onClick={() => handleLanjutPeriode()} className="p-2 text-purple-400 hover:bg-purple-400/10 rounded flex items-center gap-2 text-xs" title="Lanjut Periode">
                      <FaArrowRight /> Lanjut
                    </button>
                  </div>
                </td>
              </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
