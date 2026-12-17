"use client";

import { useEffect, useRef, useState } from "react";
import { Alert, Toast } from "@/lib/swal";
import {
  DEFAULT_ONLINE_ELEMENT_FONT_SIZE,
  DEFAULT_ONLINE_QR_SIZE,
  DEFAULT_SYAHADAH_META,
  EMARKAZ_SYAHADAH_H_MM,
  EMARKAZ_SYAHADAH_H_PX,
  EMARKAZ_SYAHADAH_W_MM,
  EMARKAZ_SYAHADAH_W_PX,
  MAX_ONLINE_QR_SIZE,
  MIN_ONLINE_QR_SIZE,
  ONLINE_ELEMENT_LABELS,
  ONLINE_LAYOUT_ELEMENT_KEYS,
  ONLINE_TEXT_LAYOUT_ELEMENT_KEYS,
  getDefaultOnlineLayout,
  mergeOnlineLayout,
  type OnlineLayoutData,
  type OnlineLayoutElementKey,
} from "@/lib/syahadah-emarkaz";
import SyahadahOnlineDocument, {
  EMARKAZ_SYAHADAH_PRINT_CSS,
} from "@/components/SyahadahOnlineDocument";
import {
  downloadSyahadahAsPdf,
  downloadSyahadahAsPng,
} from "@/lib/syahadah-download";
import {
  FaSave,
  FaUpload,
  FaUndo,
  FaFileImage,
  FaFilePdf,
  FaPoll,
  FaSlidersH,
} from "react-icons/fa";

type PeriodeToggleRow = {
  id: string;
  nama: string;
  statusAktif: boolean;
  angketAktif: boolean;
  syahadahAktif: boolean;
};

type ProgramItem = { id: string; nama: string; namaArab: string | null };

export default function AdminSyahadahPage() {
  const [programs, setPrograms] = useState<ProgramItem[]>([]);
  const [periodes, setPeriodes] = useState<PeriodeToggleRow[]>([]);
  const [customProgramKeys, setCustomProgramKeys] = useState<string[]>([]);
  const [programKey, setProgramKey] = useState<string>("GLOBAL");

  const [backgroundUrl, setBackgroundUrl] = useState<string>(
    DEFAULT_SYAHADAH_META.backgroundUrl,
  );
  const [layout, setLayout] = useState<OnlineLayoutData>(() =>
    getDefaultOnlineLayout(),
  );
  const [tanggalTerbit, setTanggalTerbit] = useState("٣٠ ديسمبر ٢٠٢٦");
  const [wajibAngket, setWajibAngket] = useState(true);
  const [jabatanKiri, setJabatanKiri] = useState(DEFAULT_SYAHADAH_META.jabatanKiri);
  const [namaKiri, setNamaKiri] = useState(DEFAULT_SYAHADAH_META.namaKiri);
  const [jabatanKanan, setJabatanKanan] = useState(DEFAULT_SYAHADAH_META.jabatanKanan);
  const [namaKanan, setNamaKanan] = useState(DEFAULT_SYAHADAH_META.namaKanan);
  const [jabatanMudirIndo, setJabatanMudirIndo] = useState(
    DEFAULT_SYAHADAH_META.jabatanMudirIndo,
  );
  const [namaMudirIndo, setNamaMudirIndo] = useState(
    DEFAULT_SYAHADAH_META.namaMudirIndo,
  );
  const [stempelUrl, setStempelUrl] = useState(DEFAULT_SYAHADAH_META.stempelUrl);
  const [ttdKiriUrl, setTtdKiriUrl] = useState(DEFAULT_SYAHADAH_META.ttdKiriUrl);
  const [ttdKananUrl, setTtdKananUrl] = useState(DEFAULT_SYAHADAH_META.ttdKananUrl);

  const [showPejabat, setShowPejabat] = useState(false);
  const [previewMusyarokah, setPreviewMusyarokah] = useState(false);
  const [selectedEl, setSelectedEl] = useState<OnlineLayoutElementKey | null>("namaSantri");
  const [stepMm, setStepMm] = useState<number>(1);
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [downloadingType, setDownloadingType] = useState<"png" | "pdf" | null>(null);
  const [saving, setSaving] = useState(false);
  const [fitScale, setFitScale] = useState(0.65);
  const wrapRef = useRef<HTMLDivElement>(null);
  const docWrapRef = useRef<HTMLDivElement>(null);

  const handleDownloadTest = async (format: "png" | "pdf") => {
    if (!docWrapRef.current) return;
    const prevSel = selectedEl;
    setSelectedEl(null);
    setDownloadingType(format);
    try {
      // Tunggu React selesai merender ulang dengan editorMode={false} agar tidak ada garis/outline editor
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      );
      const targetNode =
        (docWrapRef.current.querySelector("#syahadah-online-doc") as HTMLElement | null) ||
        docWrapRef.current;
      if (format === "png") {
        await downloadSyahadahAsPng(targetNode, "Tes-Syahadah-Emarkaz");
      } else {
        await downloadSyahadahAsPdf(targetNode, "Tes-Syahadah-Emarkaz");
      }
      Toast.fire({
        icon: "success",
        title: `File tes ${format.toUpperCase()} berhasil diunduh`,
      });
    } catch (err: unknown) {
      Alert.fire(
        "Gagal Download",
        err instanceof Error ? err.message : "Gagal mengekspor syahadah",
        "error",
      );
    } finally {
      setDownloadingType(null);
      setSelectedEl(prevSel);
    }
  };

  useEffect(() => {
    let ignore = false;
    fetch(`/api/admin/syahadah?programKey=${encodeURIComponent(programKey)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (ignore || !json) return;
        setPrograms(json.programs || []);
        setPeriodes(json.periodes || []);
        setCustomProgramKeys(json.customProgramKeys || []);
        const t = json.template;
        if (t) {
          setBackgroundUrl(t.backgroundUrl || DEFAULT_SYAHADAH_META.backgroundUrl);
          setLayout(mergeOnlineLayout(t.fieldPositions));
          setTanggalTerbit(t.tanggalTerbit || "٣٠ ديسمبر ٢٠٢٦");
          setWajibAngket(t.wajibAngket !== false);
          setJabatanKiri(t.jabatanKiri || DEFAULT_SYAHADAH_META.jabatanKiri);
          setNamaKiri(t.namaKiri || DEFAULT_SYAHADAH_META.namaKiri);
          setJabatanKanan(t.jabatanKanan || DEFAULT_SYAHADAH_META.jabatanKanan);
          setNamaKanan(t.namaKanan || DEFAULT_SYAHADAH_META.namaKanan);
          setJabatanMudirIndo(
            t.jabatanMudirIndo || DEFAULT_SYAHADAH_META.jabatanMudirIndo,
          );
          setNamaMudirIndo(t.namaMudirIndo || DEFAULT_SYAHADAH_META.namaMudirIndo);
          setStempelUrl(t.stempelUrl || DEFAULT_SYAHADAH_META.stempelUrl);
          setTtdKiriUrl(t.ttdKiriUrl || DEFAULT_SYAHADAH_META.ttdKiriUrl);
          setTtdKananUrl(t.ttdKananUrl || DEFAULT_SYAHADAH_META.ttdKananUrl);
        }
      });
    return () => {
      ignore = true;
    };
  }, [programKey]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => {
      const avail = Math.max(260, el.clientWidth - 24);
      setFitScale(Math.min(1, avail / EMARKAZ_SYAHADAH_W_PX));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Keyboard arrow nudge (+ Shift = 5x)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT")
      ) {
        return;
      }
      if (!selectedEl) return;
      if (
        !["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)
      ) {
        return;
      }
      e.preventDefault();
      const delta = stepMm * (e.shiftKey ? 5 : 1);
      setLayout((prev) => {
        const cur = prev[selectedEl];
        let ox = cur.offsetX;
        let oy = cur.offsetY;
        if (e.key === "ArrowLeft") ox = Math.round((ox - delta) * 10) / 10;
        if (e.key === "ArrowRight") ox = Math.round((ox + delta) * 10) / 10;
        if (e.key === "ArrowUp") oy = Math.round((oy - delta) * 10) / 10;
        if (e.key === "ArrowDown") oy = Math.round((oy + delta) * 10) / 10;
        return { ...prev, [selectedEl]: { ...cur, offsetX: ox, offsetY: oy } };
      });
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedEl, stepMm]);

  const handleUploadImage = async (
    field: "backgroundUrl" | "stempelUrl" | "ttdKiriUrl" | "ttdKananUrl",
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingField(field);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok || !data.url) throw new Error(data.error || "Gagal upload");
      if (field === "backgroundUrl") setBackgroundUrl(data.url);
      if (field === "stempelUrl") setStempelUrl(data.url);
      if (field === "ttdKiriUrl") setTtdKiriUrl(data.url);
      if (field === "ttdKananUrl") setTtdKananUrl(data.url);
      Toast.fire({
        icon: "success",
        title: "Gambar berhasil diupload — klik Simpan Pengaturan",
      });
    } catch (err: unknown) {
      Alert.fire(
        "Gagal",
        err instanceof Error ? err.message : "Gagal upload gambar",
        "error",
      );
    } finally {
      setUploadingField(null);
      e.target.value = "";
    }
  };

  const handleTogglePeriodeFlag = async (
    p: PeriodeToggleRow,
    field: "angketAktif",
  ) => {
    const nextVal = !p[field];
    setPeriodes((prev) =>
      prev.map((row) => (row.id === p.id ? { ...row, [field]: nextVal } : row)),
    );
    const res = await fetch("/api/admin/syahadah", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ togglePeriodeId: p.id, [field]: nextVal }),
    });
    if (res.ok) {
      Toast.fire({
        icon: "success",
        title: `Angket periode "${p.nama}" ${nextVal ? "DIAKTIFKAN (syahadah otomatis terbuka setelah isi angket)" : "dinonaktifkan"}`,
      });
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/syahadah", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          programKey,
          backgroundUrl,
          fieldPositions: layout,
          tanggalTerbit,
          wajibAngket,
          jabatanKiri,
          namaKiri,
          jabatanKanan,
          namaKanan,
          jabatanMudirIndo,
          namaMudirIndo,
          stempelUrl,
          ttdKiriUrl,
          ttdKananUrl,
        }),
      });
      if (!res.ok) throw new Error("Gagal menyimpan pengaturan syahadah");
      if (programKey !== "GLOBAL") {
        setCustomProgramKeys((prev) =>
          prev.includes(programKey) ? prev : [...prev, programKey],
        );
      }
      Toast.fire({
        icon: "success",
        title: "Desain & layout syahadah berhasil disimpan",
      });
    } catch (err: unknown) {
      Alert.fire(
        "Gagal",
        err instanceof Error ? err.message : "Gagal menyimpan",
        "error",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleApplyGlobalToAll = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/syahadah", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          programKey: "GLOBAL",
          syncAllPrograms: true,
          backgroundUrl,
          fieldPositions: layout,
          tanggalTerbit,
          wajibAngket,
          jabatanKiri,
          namaKiri,
          jabatanKanan,
          namaKanan,
          jabatanMudirIndo,
          namaMudirIndo,
          stempelUrl,
          ttdKiriUrl,
          ttdKananUrl,
        }),
      });
      if (!res.ok) throw new Error("Gagal menyamakan layout ke semua program");
      setCustomProgramKeys([]);
      Toast.fire({
        icon: "success",
        title: "Layout Global berhasil diterapkan ke seluruh program di portal santri",
      });
    } catch (err: unknown) {
      Alert.fire(
        "Gagal",
        err instanceof Error ? err.message : "Gagal menyamakan layout",
        "error",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleResetProgramOverride = async () => {
    if (programKey === "GLOBAL") return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/syahadah", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          programKey,
          resetProgramOverride: true,
        }),
      });
      if (!res.ok) throw new Error("Gagal menghapus override program");
      setCustomProgramKeys((prev) => prev.filter((k) => k !== programKey));
      setProgramKey("GLOBAL");
      Toast.fire({
        icon: "success",
        title: "Program dikembalikan mengikuti layout Global",
      });
    } catch (err: unknown) {
      Alert.fire(
        "Gagal",
        err instanceof Error ? err.message : "Gagal reset override",
        "error",
      );
    } finally {
      setSaving(false);
    }
  };

  const selectedProgram = programs.find((p) => p.id === programKey);
  const selectedOffset = selectedEl ? layout[selectedEl] : null;
  const qrPreviewUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/verifikasi/contoh-preview`
      : "https://e-markaz.markazarabiyah.site/verifikasi/contoh-preview";

  return (
    <div className="space-y-6">
      <style>{EMARKAZ_SYAHADAH_PRINT_CSS}</style>

      <div className="no-print flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Syahadah Online (F4 Landscape + QR Verifikasi)
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Desain default menggunakan template Syahadah Online Markaz Arabiyah. Anda tetap dapat mengunggah desain custom sendiri kapan saja.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={Boolean(downloadingType)}
            onClick={() => handleDownloadTest("png")}
            className="btn bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-2 text-sm disabled:opacity-50"
          >
            <FaFileImage /> {downloadingType === "png" ? "Menyiapkan..." : "Tes PNG"}
          </button>
          <button
            type="button"
            disabled={Boolean(downloadingType)}
            onClick={() => handleDownloadTest("pdf")}
            className="btn btn-secondary flex items-center gap-2 text-sm disabled:opacity-50"
          >
            <FaFilePdf /> {downloadingType === "pdf" ? "Menyiapkan..." : "Tes PDF"}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="btn btn-primary flex items-center gap-2 text-sm"
          >
            <FaSave /> {saving ? "Menyimpan..." : "Simpan Desain & Layout"}
          </button>
        </div>
      </div>

      {/* Kontrol Angket Per Periode (Syahadah Otomatis Terbit) */}
      <div className="no-print card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-white uppercase tracking-wider">
              Kontrol Akses Angket &amp; Syahadah Otomatis
            </h2>
            <p className="text-xs text-gray-400">
              Syahadah <strong>otomatis terbit</strong> setelah santri mengisi angket (tanpa tombol terbit manual). Untuk program reguler, aktifkan <strong>Angket</strong> di akhir periode; untuk program private, angket &amp; syahadah terbuka otomatis setelah memenuhi batas minimal pertemuan.
            </p>
          </div>
          <label className="flex items-center gap-2 text-xs text-gray-200 cursor-pointer bg-black/30 px-3 py-2 rounded-lg border border-border">
            <input
              type="checkbox"
              checked={wajibAngket}
              onChange={(e) => setWajibAngket(e.target.checked)}
              className="w-4 h-4"
            />
            <span>Syahadah baru terbuka setelah santri mengisi Angket</span>
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {periodes.map((p) => (
            <div
              key={p.id}
              className="rounded-lg border border-border bg-black/25 p-3 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="font-bold text-white text-sm truncate">
                  {p.nama}
                </div>
                {p.statusAktif && (
                  <span className="text-[10px] text-emerald-400 font-semibold">
                    Periode Belajar Aktif
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleTogglePeriodeFlag(p, "angketAktif")}
                  className={`px-2.5 py-1 rounded text-[11px] font-bold flex items-center gap-1 transition ${
                    p.angketAktif
                      ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                      : "bg-gray-800 text-gray-400"
                  }`}
                >
                  <FaPoll /> Angket: {p.angketAktif ? "ON" : "OFF"}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Pengaturan Desain & Template */}
      <div className="no-print card space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
          <div className="form-group mb-0">
            <label className="form-label text-xs">Cakupan Template</label>
            <select
              value={programKey}
              onChange={(e) => setProgramKey(e.target.value)}
              className="form-control"
            >
              <option value="GLOBAL">Global (Default Semua Program)</option>
              {programs.map((p) => (
                <option key={p.id} value={p.id}>
                  Khusus Program: {p.nama}
                  {customProgramKeys.includes(p.id) ? " [Custom]" : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group mb-0">
            <label className="form-label text-xs">Default Tanggal Cetak (Arab)</label>
            <input
              type="text"
              dir="rtl"
              value={tanggalTerbit}
              onChange={(e) => setTanggalTerbit(e.target.value)}
              className="form-control"
              placeholder="٣٠ ديسمبر ٢٠٢٦"
            />
          </div>

          <div className="form-group mb-0">
            <label className="form-label text-xs">Desain Background F4 (Custom)</label>
            <div className="flex gap-1.5">
              <label className="btn btn-secondary flex-1 justify-center flex items-center gap-1.5 cursor-pointer text-xs">
                <FaUpload />
                {uploadingField === "backgroundUrl"
                  ? "Uploading..."
                  : "Upload Desain"}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleUploadImage("backgroundUrl", e)}
                  disabled={Boolean(uploadingField)}
                />
              </label>
              {backgroundUrl !== DEFAULT_SYAHADAH_META.backgroundUrl && (
                <button
                  type="button"
                  onClick={() =>
                    setBackgroundUrl(DEFAULT_SYAHADAH_META.backgroundUrl)
                  }
                  className="px-2.5 rounded bg-gray-800 hover:bg-gray-700 text-xs text-amber-300"
                  title="Kembali ke desain default"
                >
                  Default
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowPejabat((v) => !v)}
              className="btn btn-secondary text-xs flex items-center gap-1.5"
            >
              <FaSlidersH /> {showPejabat ? "Tutup Pejabat & TTD" : "Edit Pejabat & TTD"}
            </button>
            <label className="flex items-center gap-1.5 text-xs text-gray-300 cursor-pointer">
              <input
                type="checkbox"
                checked={previewMusyarokah}
                onChange={(e) => setPreviewMusyarokah(e.target.checked)}
                className="w-4 h-4"
              />
              <span>Preview Musyarokah</span>
            </label>
          </div>
        </div>

        {programKey === "GLOBAL" && customProgramKeys.length > 0 && (
          <div className="rounded-lg border border-amber-500/40 bg-amber-950/30 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <p className="text-amber-200">
              Ada <strong>{customProgramKeys.length} program</strong> yang masih memakai layout custom tersendiri sehingga tidak ikut layout Global.
            </p>
            <button
              type="button"
              disabled={saving}
              onClick={handleApplyGlobalToAll}
              className="btn bg-amber-600 hover:bg-amber-700 text-white text-xs px-3 py-1.5 shrink-0"
            >
              Simpan &amp; Terapkan Global ke Semua Program
            </button>
          </div>
        )}

        {programKey !== "GLOBAL" && customProgramKeys.includes(programKey) && (
          <div className="rounded-lg border border-blue-500/40 bg-blue-950/30 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <p className="text-blue-200">
              Program ini sedang menggunakan layout custom tersendiri (mengabaikan layout Global).
            </p>
            <button
              type="button"
              disabled={saving}
              onClick={handleResetProgramOverride}
              className="btn btn-secondary text-xs px-3 py-1.5 shrink-0"
            >
              Hapus Custom &amp; Ikuti Global
            </button>
          </div>
        )}

        {showPejabat && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pt-4 border-t border-border">
            <div>
              <label className="form-label text-xs">Jabatan Kiri (Arab)</label>
              <input
                type="text"
                dir="rtl"
                value={jabatanKiri}
                onChange={(e) => setJabatanKiri(e.target.value)}
                className="form-control text-sm"
              />
            </div>
            <div>
              <label className="form-label text-xs">Nama Pejabat Kiri (Arab)</label>
              <input
                type="text"
                dir="rtl"
                value={namaKiri}
                onChange={(e) => setNamaKiri(e.target.value)}
                className="form-control text-sm"
              />
            </div>
            <div>
              <label className="form-label text-xs">Jabatan Kanan (Arab)</label>
              <input
                type="text"
                dir="rtl"
                value={jabatanKanan}
                onChange={(e) => setJabatanKanan(e.target.value)}
                className="form-control text-sm"
              />
            </div>
            <div>
              <label className="form-label text-xs">Nama Pejabat Kanan (Arab)</label>
              <input
                type="text"
                dir="rtl"
                value={namaKanan}
                onChange={(e) => setNamaKanan(e.target.value)}
                className="form-control text-sm"
              />
            </div>
            <div>
              <label className="form-label text-xs">Jabatan Mudir (Indo - Verifikasi QR)</label>
              <input
                type="text"
                value={jabatanMudirIndo}
                onChange={(e) => setJabatanMudirIndo(e.target.value)}
                className="form-control text-sm"
              />
            </div>
            <div>
              <label className="form-label text-xs">Nama Mudir (Indo - Verifikasi QR)</label>
              <input
                type="text"
                value={namaMudirIndo}
                onChange={(e) => setNamaMudirIndo(e.target.value)}
                className="form-control text-sm"
              />
            </div>
            <div className="md:col-span-2 lg:col-span-3 flex flex-wrap gap-2 pt-1">
              {(
                [
                  ["stempelUrl", "Upload Stempel Custom"],
                  ["ttdKiriUrl", "Upload TTD Kiri Custom"],
                  ["ttdKananUrl", "Upload TTD Kanan Custom"],
                ] as const
              ).map(([field, label]) => (
                <label
                  key={field}
                  className="btn btn-secondary text-xs cursor-pointer flex items-center gap-1.5"
                >
                  <FaUpload />
                  {uploadingField === field ? "Uploading..." : label}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleUploadImage(field, e)}
                    disabled={Boolean(uploadingField)}
                  />
                </label>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Control Panel Offset Elemen */}
      <div className="no-print card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {ONLINE_LAYOUT_ELEMENT_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setSelectedEl(key)}
                className={`px-2.5 py-1 rounded text-xs font-bold transition ${
                  selectedEl === key
                    ? "bg-blue-600 text-white"
                    : "bg-gray-800 text-gray-300 hover:bg-gray-700"
                }`}
              >
                {ONLINE_ELEMENT_LABELS[key]}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-xs text-gray-400">Step:</span>
            {[0.5, 1, 2, 5].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStepMm(s)}
                className={`px-2 py-1 rounded text-xs font-bold ${
                  stepMm === s
                    ? "bg-primary text-white"
                    : "bg-gray-800 text-gray-400"
                }`}
              >
                {s}mm
              </button>
            ))}
            <button
              type="button"
              onClick={() => setLayout(getDefaultOnlineLayout())}
              className="px-2.5 py-1 rounded text-xs font-bold bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 flex items-center gap-1"
            >
              <FaUndo /> Reset Layout &amp; Font
            </button>
          </div>
        </div>

        {selectedEl && selectedOffset && (
          <div className="flex flex-wrap items-center gap-4 pt-3 border-t border-border text-xs text-gray-300">
            <span className="font-bold text-blue-400">
              {ONLINE_ELEMENT_LABELS[selectedEl]}
            </span>
            <label className="flex items-center gap-1.5">
              Offset X (mm)
              <input
                type="number"
                step="0.5"
                value={selectedOffset.offsetX}
                onChange={(e) =>
                  setLayout((prev) => ({
                    ...prev,
                    [selectedEl]: {
                      ...prev[selectedEl],
                      offsetX: Number(e.target.value) || 0,
                    },
                  }))
                }
                className="w-16 rounded bg-black/40 border border-gray-700 px-2 py-1 text-white font-bold"
              />
            </label>
            <label className="flex items-center gap-1.5">
              Offset Y (mm)
              <input
                type="number"
                step="0.5"
                value={selectedOffset.offsetY}
                onChange={(e) =>
                  setLayout((prev) => ({
                    ...prev,
                    [selectedEl]: {
                      ...prev[selectedEl],
                      offsetY: Number(e.target.value) || 0,
                    },
                  }))
                }
                className="w-16 rounded bg-black/40 border border-gray-700 px-2 py-1 text-white font-bold"
              />
            </label>
            {ONLINE_TEXT_LAYOUT_ELEMENT_KEYS.includes(selectedEl) && (() => {
              const defaultPt = DEFAULT_ONLINE_ELEMENT_FONT_SIZE[selectedEl] ?? 18;
              const currentPt = selectedOffset.fontSize ?? defaultPt;
              const updateFontPt = (nextPt: number) =>
                setLayout((prev) => ({
                  ...prev,
                  [selectedEl]: {
                    ...prev[selectedEl],
                    fontSize: Math.max(8, Math.min(72, nextPt)),
                  },
                }));
              return (
                <div className="flex items-center gap-1.5">
                  <span>
                    {selectedEl === "qrCode" ? "Font Label QR (pt):" : "Ukuran Font (pt):"}
                  </span>
                  {selectedEl === "namaSantri" && (
                    <button
                      type="button"
                      onClick={() => updateFontPt(currentPt - 5)}
                      className="rounded bg-gray-800 px-2 py-1 font-bold text-white hover:bg-gray-700"
                    >
                      -5
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => updateFontPt(currentPt - 1)}
                    className="rounded bg-gray-800 px-2 py-1 font-bold text-white hover:bg-gray-700"
                  >
                    -1
                  </button>
                  <input
                    type="number"
                    min={8}
                    max={72}
                    step="0.5"
                    value={currentPt}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      if (!Number.isNaN(v) && v > 0) updateFontPt(v);
                    }}
                    className="w-16 rounded bg-black/40 border border-gray-700 px-2 py-1 text-center text-white font-bold"
                  />
                  <button
                    type="button"
                    onClick={() => updateFontPt(currentPt + 1)}
                    className="rounded bg-gray-800 px-2 py-1 font-bold text-white hover:bg-gray-700"
                  >
                    +1
                  </button>
                  {selectedEl === "namaSantri" && (
                    <button
                      type="button"
                      onClick={() => updateFontPt(currentPt + 5)}
                      className="rounded bg-gray-800 px-2 py-1 font-bold text-white hover:bg-gray-700"
                    >
                      +5
                    </button>
                  )}
                  {selectedOffset.fontSize !== undefined &&
                    selectedOffset.fontSize !== defaultPt && (
                      <button
                        type="button"
                        onClick={() => updateFontPt(defaultPt)}
                        className="rounded bg-amber-500/20 px-2 py-1 text-[11px] font-bold text-amber-300 hover:bg-amber-500/30"
                        title={`Reset ke default (${defaultPt}pt)`}
                      >
                        Default ({defaultPt}pt)
                      </button>
                    )}
                </div>
              );
            })()}
            {selectedEl === "qrCode" && (() => {
              const currentQr = selectedOffset.qrSize ?? DEFAULT_ONLINE_QR_SIZE;
              const updateQrSize = (nextPx: number) =>
                setLayout((prev) => ({
                  ...prev,
                  qrCode: {
                    ...prev.qrCode,
                    qrSize: Math.max(
                      MIN_ONLINE_QR_SIZE,
                      Math.min(MAX_ONLINE_QR_SIZE, Math.round(nextPx)),
                    ),
                  },
                }));
              return (
                <div className="flex items-center gap-1.5">
                  <span>Ukuran QR (px):</span>
                  <button
                    type="button"
                    onClick={() => updateQrSize(currentQr - 10)}
                    className="rounded bg-gray-800 px-2 py-1 font-bold text-white hover:bg-gray-700"
                  >
                    -10
                  </button>
                  <button
                    type="button"
                    onClick={() => updateQrSize(currentQr - 2)}
                    className="rounded bg-gray-800 px-2 py-1 font-bold text-white hover:bg-gray-700"
                  >
                    -2
                  </button>
                  <input
                    type="number"
                    min={MIN_ONLINE_QR_SIZE}
                    max={MAX_ONLINE_QR_SIZE}
                    step="2"
                    value={currentQr}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      if (!Number.isNaN(v) && v > 0) updateQrSize(v);
                    }}
                    className="w-16 rounded bg-black/40 border border-gray-700 px-2 py-1 text-center text-white font-bold"
                  />
                  <button
                    type="button"
                    onClick={() => updateQrSize(currentQr + 2)}
                    className="rounded bg-gray-800 px-2 py-1 font-bold text-white hover:bg-gray-700"
                  >
                    +2
                  </button>
                  <button
                    type="button"
                    onClick={() => updateQrSize(currentQr + 10)}
                    className="rounded bg-gray-800 px-2 py-1 font-bold text-white hover:bg-gray-700"
                  >
                    +10
                  </button>
                  {selectedOffset.qrSize !== undefined &&
                    selectedOffset.qrSize !== DEFAULT_ONLINE_QR_SIZE && (
                      <button
                        type="button"
                        onClick={() => updateQrSize(DEFAULT_ONLINE_QR_SIZE)}
                        className="rounded bg-amber-500/20 px-2 py-1 text-[11px] font-bold text-amber-300 hover:bg-amber-500/30"
                        title={`Reset ke default (${DEFAULT_ONLINE_QR_SIZE}px)`}
                      >
                        Default ({DEFAULT_ONLINE_QR_SIZE}px)
                      </button>
                    )}
                </div>
              );
            })()}
            <span className="text-[11px] text-gray-500 ml-auto">
              Klik elemen pada preview lalu tekan ←→↑↓ (Shift = 5×)
            </span>
          </div>
        )}
      </div>

      {/* Live Preview Stage */}
      <div
        ref={wrapRef}
        className="card p-4 bg-black/50 overflow-x-auto print:p-0 print:bg-white print:border-0"
      >
        <div
          className="mx-auto relative overflow-hidden shadow-2xl"
          style={{
            width: `${Math.round(EMARKAZ_SYAHADAH_W_PX * fitScale)}px`,
            height: `${Math.round(EMARKAZ_SYAHADAH_H_PX * fitScale)}px`,
          }}
        >
          <div
            ref={docWrapRef}
            className="emarkaz-print-stage-wrap relative overflow-hidden bg-white"
            style={{
              width: `${EMARKAZ_SYAHADAH_W_MM}mm`,
              height: `${EMARKAZ_SYAHADAH_H_MM}mm`,
              transform: `scale(${fitScale})`,
              transformOrigin: "top left",
            }}
          >
            <SyahadahOnlineDocument
              data={{
                pendaftaranId: "contoh-preview",
                nama: "Ahmad Ibnu Alwan",
                programIndo: selectedProgram?.nama || "E-Kalam",
                programArab:
                  selectedProgram?.namaArab || "المحادثة الإلكترونية",
                periodeAwalArab: "١٠ ديسمبر ٢٠٢٦",
                periodeAkhirArab: "٣٠ ديسمبر ٢٠٢٦",
                tglCetakArab: tanggalTerbit || "٣٠ ديسمبر ٢٠٢٦",
                nilai: previewMusyarokah ? null : 92,
                isMusyarokah: previewMusyarokah,
              }}
              qrUrl={qrPreviewUrl}
              layout={layout}
              meta={{
                backgroundUrl,
                jabatanKiri,
                namaKiri,
                jabatanKanan,
                namaKanan,
                stempelUrl,
                ttdKiriUrl,
                ttdKananUrl,
              }}
              editorMode={!downloadingType}
              selectedElement={downloadingType ? null : selectedEl}
              onSelectElement={setSelectedEl}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
