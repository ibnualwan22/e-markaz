"use client";

import { useState, useEffect } from "react";
import { signIn } from "next-auth/react";
import { Alert, Toast } from "@/lib/swal";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  FaCheckCircle,
  FaCopy,
  FaWhatsapp,
  FaUpload,
  FaArrowRight,
  FaSignInAlt,
  FaUserPlus,
} from "react-icons/fa";
import {
  ADMIN_ONLINE_WA_DISPLAY,
  PAYMENT_BANK_ACCOUNT,
  PAYMENT_BANK_HOLDER,
  PAYMENT_BANK_NAME,
  buildAdminKonfirmasiWaUrl,
  splitNominalKodeUnik,
} from "@/lib/admin-wa";

interface Periode {
  id: string;
  nama: string;
}
interface Program {
  id: string;
  nama: string;
  harga: number;
  deskripsi: string;
  durasiBulan?: number;
  isPrivate?: boolean;
  durasiHari?: number | null;
  minPertemuan?: number | null;
}
interface Wilayah {
  id: string;
  name: string;
}

interface Step2RegistrationData {
  pendaftaranId: string;
  uploadToken: string;
  namaLengkap: string;
  username: string;
  programNama: string;
  hargaProgram: number;
  periodeNama: string;
  kodeUnik: number;
  totalBiaya: number;
  buktiTransferUrl: string;
  buktiSaved: boolean;
  savedAt: number;
}

const STEP1_CACHE_KEY = "emarkaz_form_cache";
const STEP2_CACHE_KEY = "emarkaz_pendaftaran_step2";
const STEP2_MAX_AGE_MS = 24 * 60 * 60 * 1000;

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="mt-1.5 text-sm text-red-400">{message}</p>;
}

export default function Pendaftaran() {
  const router = useRouter();

  // Data Master
  const [periodes, setPeriodes] = useState<Periode[]>([]);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [provinces, setProvinces] = useState<Wilayah[]>([]);
  const [cities, setCities] = useState<Wilayah[]>([]);
  const [districts, setDistricts] = useState<Wilayah[]>([]);

  // Step State (1: Buat Akun & Data Diri, 2: Nominal Kode Unik & Upload Bukti Transfer)
  const [step, setStep] = useState<1 | 2>(1);
  const [step2Data, setStep2Data] = useState<Step2RegistrationData | null>(null);
  const [autoLoggedIn, setAutoLoggedIn] = useState(false);

  // Form State Tahap 1
  const [formData, setFormData] = useState({
    namaLengkap: "",
    jenisKelamin: "",
    tempatLahir: "",
    tanggalLahir: "",
    noWa: "",
    email: "",
    provinsiId: "",
    kotaId: "",
    kecamatanId: "",
    detailAlamat: "",
    periodeId: "",
    programId: "",
    username: "",
    password: "",
  });

  const [isLoading, setIsLoading] = useState(false);
  const [isUploadingBukti, setIsUploadingBukti] = useState(false);
  const [isSubmittingBukti, setIsSubmittingBukti] = useState(false);
  const [buktiError, setBuktiError] = useState<string>("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const fieldClass = (name: string) =>
    `form-control ${errors[name] ? "form-control-error" : ""}`;

  const selectedProgram = programs.find((p) => p.id === formData.programId);
  const isPrivateProgram = Boolean(selectedProgram?.isPrivate);

  // Load Initial Data & Cache
  useEffect(() => {
    let active = true;

    Promise.resolve().then(() => {
      if (!active) return;
      const cachedStep2 = localStorage.getItem(STEP2_CACHE_KEY);
      if (cachedStep2) {
        try {
          const parsed = JSON.parse(cachedStep2) as Step2RegistrationData;
          if (
            parsed?.pendaftaranId &&
            parsed?.uploadToken &&
            parsed?.savedAt &&
            Date.now() - parsed.savedAt < STEP2_MAX_AGE_MS
          ) {
            setStep2Data(parsed);
            setStep(2);
          } else {
            localStorage.removeItem(STEP2_CACHE_KEY);
          }
        } catch {
          localStorage.removeItem(STEP2_CACHE_KEY);
        }
      }

      const cached = localStorage.getItem(STEP1_CACHE_KEY);
      if (cached) {
        try {
          const parsed = JSON.parse(cached);
          setFormData((prev) => ({
            ...prev,
            ...parsed,
            password: parsed?.password ?? "",
          }));
        } catch { }
      }
    });

    fetch("/api/pendaftaran/periode")
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        if (Array.isArray(data)) {
          setPeriodes(data);
          if (data.length === 1) {
            setFormData((prev) => ({ ...prev, periodeId: data[0].id }));
          }
        }
      });
    fetch("/api/pendaftaran/program")
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        if (Array.isArray(data)) setPrograms(data);
      });
    fetch("https://www.emsifa.com/api-wilayah-indonesia/api/provinces.json")
      .then((r) => r.json())
      .then((data) => {
        if (active) setProvinces(data);
      })
      .catch(console.error);

    return () => {
      active = false;
    };
  }, []);

  // Save Stage 1 Draft to Cache (jangan simpan password kosong/sensitif berlebihan, cukup draft isian)
  useEffect(() => {
    if (step === 1) {
      const { password: _password, ...draft } = formData;
      void _password;
      localStorage.setItem(STEP1_CACHE_KEY, JSON.stringify(draft));
    }
  }, [formData, step]);

  // Persist Stage 2 State agar saat pindah ke aplikasi m-banking di HP tidak hilang
  useEffect(() => {
    if (step === 2 && step2Data) {
      localStorage.setItem(STEP2_CACHE_KEY, JSON.stringify(step2Data));
    }
  }, [step, step2Data]);

  // Handle cascading dropdown Wilayah
  useEffect(() => {
    if (formData.provinsiId) {
      fetch(
        `https://www.emsifa.com/api-wilayah-indonesia/api/regencies/${formData.provinsiId}.json`,
      )
        .then((r) => r.json())
        .then(setCities)
        .catch(console.error);
    }
  }, [formData.provinsiId]);

  useEffect(() => {
    if (formData.kotaId) {
      fetch(
        `https://www.emsifa.com/api-wilayah-indonesia/api/districts/${formData.kotaId}.json`,
      )
        .then((r) => r.json())
        .then(setDistricts)
        .catch(console.error);
    }
  }, [formData.kotaId]);

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  };

  const validateStep1 = () => {
    const e: Record<string, string> = {};
    const f = formData;
    if (!f.username.trim()) e.username = "Username wajib diisi";
    else if (f.username.trim().length < 4)
      e.username = "Username minimal 4 karakter";
    if (!f.password) e.password = "Password wajib diisi";
    else if (f.password.length < 6) e.password = "Password minimal 6 karakter";
    if (!f.programId) e.programId = "Program wajib dipilih";
    if (!isPrivateProgram && !f.periodeId) e.periodeId = "Periode wajib dipilih";
    if (!f.namaLengkap.trim()) e.namaLengkap = "Nama lengkap wajib diisi";
    if (!f.jenisKelamin) e.jenisKelamin = "Jenis kelamin wajib dipilih";
    if (!f.email.trim()) e.email = "Email wajib diisi";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim()))
      e.email = "Format email tidak valid";
    if (!f.tempatLahir.trim()) e.tempatLahir = "Tempat lahir wajib diisi";
    if (!f.tanggalLahir) e.tanggalLahir = "Tanggal lahir wajib diisi";
    else if (f.tanggalLahir > new Date().toISOString().slice(0, 10))
      e.tanggalLahir = "Tanggal lahir tidak boleh di masa depan";
    const digits = f.noWa.replace(/\D/g, "");
    if (!f.noWa.trim()) e.noWa = "No. WhatsApp wajib diisi";
    else if (digits.length < 9 || digits.length > 15)
      e.noWa = "No. WhatsApp tidak valid. Contoh: 08123456789";
    if (!f.provinsiId) e.provinsiId = "Provinsi wajib dipilih";
    if (!f.kotaId) e.kotaId = "Kabupaten/Kota wajib dipilih";
    if (!f.kecamatanId) e.kecamatanId = "Kecamatan wajib dipilih";
    if (!f.detailAlamat.trim()) e.detailAlamat = "Detail alamat wajib diisi";
    return e;
  };

  const fokusKeField = (name: string) => {
    setTimeout(() => {
      const el = document.querySelector(`[name="${name}"]`) as HTMLElement | null;
      el?.scrollIntoView({ block: "center", behavior: "smooth" });
      el?.focus({ preventScroll: true });
    }, 50);
  };

  const handleSubmitStep1 = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErrors = validateStep1();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      fokusKeField(Object.keys(validationErrors)[0]);
      return;
    }
    setIsLoading(true);

    try {
      const payload = {
        ...formData,
        username: formData.username.trim(),
        namaLengkap: formData.namaLengkap.trim(),
        periodeId: isPrivateProgram ? null : formData.periodeId,
      };
      const res = await fetch("/api/pendaftaran", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (res.ok && data.data) {
        localStorage.removeItem(STEP1_CACHE_KEY);

        const created = data.data;
        const nextStep2: Step2RegistrationData = {
          pendaftaranId: created.id,
          uploadToken: data.uploadToken || "",
          namaLengkap: created.namaLengkap || payload.namaLengkap,
          username: created.username || payload.username,
          programNama: created.program?.nama || selectedProgram?.nama || "-",
          hargaProgram:
            created.program?.harga ??
            selectedProgram?.harga ??
            Math.max(0, (created.totalBiaya || 0) - (created.kodeUnik || 0)),
          periodeNama:
            data.periodeNama ||
            created.periode?.nama ||
            (created.program?.isPrivate
              ? `Program Private (Durasi ${created.program?.durasiHari || 30} hari)`
              : "-"),
          kodeUnik: created.kodeUnik,
          totalBiaya: created.totalBiaya,
          buktiTransferUrl: created.buktiTransferUrl || "",
          buktiSaved: Boolean(created.buktiTransferUrl),
          savedAt: Date.now(),
        };

        setStep2Data(nextStep2);
        setStep(2);
        window.scrollTo({ top: 0, behavior: "smooth" });

        // Login otomatis di latar belakang agar saat ke Portal Santri langsung masuk
        try {
          const loginRes = await signIn("credentials", {
            redirect: false,
            username: payload.username,
            password: payload.password,
          });
          if (loginRes?.ok) {
            setAutoLoggedIn(true);
          }
        } catch { }

        Toast.fire({
          icon: "success",
          title: "Tahap 1 selesai! Lanjutkan transfer & upload bukti di Tahap 2.",
        });
      } else {
        if (data.error?.includes("Username")) {
          setErrors({ username: data.error });
          fokusKeField("username");
        } else if (data.error?.includes("Password")) {
          setErrors({ password: data.error });
          fokusKeField("password");
        } else if (data.error?.includes("Program")) {
          setErrors({ programId: data.error });
          fokusKeField("programId");
        } else {
          Alert.fire("Gagal", data.error || "Terjadi kesalahan sistem", "error");
        }
      }
    } catch {
      Alert.fire(
        "Oops...",
        "Terjadi masalah pada jaringan. Silakan coba lagi.",
        "error",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleUploadBuktiStep2 = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setBuktiError("File harus berupa gambar (JPG/PNG/WebP)");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setBuktiError("Ukuran file maksimal 5 MB");
      return;
    }

    setBuktiError("");
    setIsUploadingBukti(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok || !data.url) {
        throw new Error(data.error || "Gagal upload foto bukti transfer");
      }
      setStep2Data((prev) =>
        prev
          ? {
            ...prev,
            buktiTransferUrl: data.url,
            buktiSaved: false,
          }
          : prev,
      );
    } catch (err: unknown) {
      setBuktiError(
        err instanceof Error ? err.message : "Gagal mengunggah bukti transfer",
      );
    } finally {
      setIsUploadingBukti(false);
      e.target.value = "";
    }
  };

  const handleSubmitStep2 = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!step2Data) return;
    if (!step2Data.buktiTransferUrl) {
      setBuktiError("Silakan pilih dan unggah foto bukti transfer terlebih dahulu.");
      return;
    }

    setBuktiError("");
    setIsSubmittingBukti(true);
    try {
      const res = await fetch("/api/pendaftaran/bukti-transfer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pendaftaranId: step2Data.pendaftaranId,
          buktiTransferUrl: step2Data.buktiTransferUrl,
          uploadToken: step2Data.uploadToken,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal menyimpan bukti transfer");
      }

      const programNamaFinal =
        json.data?.program?.nama || step2Data.programNama;
      const updatedStep2: Step2RegistrationData = {
        ...step2Data,
        programNama: programNamaFinal,
        buktiSaved: true,
      };
      setStep2Data(updatedStep2);

      const waUrl = buildAdminKonfirmasiWaUrl({
        namaLengkap: updatedStep2.namaLengkap,
        programNama: programNamaFinal,
        periodeNama: updatedStep2.periodeNama,
        totalBiaya: updatedStep2.totalBiaya,
        kodeUnik: updatedStep2.kodeUnik,
        username: updatedStep2.username,
        isDaftarUlang: false,
        sudahUploadBukti: true,
      });

      const result = await Alert.fire({
        icon: "success",
        title: "Bukti Transfer Berhasil Dikirim!",
        html: `
          <div class="text-left mt-3 border-t border-gray-700 pt-3 space-y-3 text-sm">
            <p>Terima kasih! Bukti transfer pendaftaran program <b class="text-blue-400">${programNamaFinal}</b> telah kami terima untuk diverifikasi admin.</p>
            <div class="bg-black/40 rounded-lg p-3 space-y-1">
              <p>Total Transfer: <b class="text-lg text-yellow-400">Rp ${updatedStep2.totalBiaya.toLocaleString("id-ID")}</b> <span class="text-xs text-gray-400">(kode unik ${updatedStep2.kodeUnik})</span></p>
              <p>Admin Online: <b class="text-white">${ADMIN_ONLINE_WA_DISPLAY}</b></p>
            </div>
            <a href="${waUrl}" target="_blank" rel="noopener noreferrer" class="block w-full text-center py-2.5 px-4 rounded-lg bg-green-600 hover:bg-green-700 text-white font-bold">
              Konfirmasi ke Admin Online (${ADMIN_ONLINE_WA_DISPLAY})
            </a>
            <p class="text-xs text-gray-400">Anda dapat memantau status verifikasi melalui Portal Santri.</p>
          </div>
        `,
        showCancelButton: true,
        confirmButtonText: "Masuk Portal Santri",
        cancelButtonText: "Tetap di Halaman Ini",
      });

      if (result.isConfirmed) {
        localStorage.removeItem(STEP2_CACHE_KEY);
        router.push(autoLoggedIn ? "/portal" : "/santri/login");
      }
    } catch (err: unknown) {
      Alert.fire(
        "Gagal",
        err instanceof Error ? err.message : "Terjadi kesalahan",
        "error",
      );
    } finally {
      setIsSubmittingBukti(false);
    }
  };

  const handleCopyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      Toast.fire({ icon: "success", title: `${label} berhasil disalin` });
    } catch {
      Alert.fire("Info", `Salin manual: ${value}`, "info");
    }
  };

  const handleStartNewRegistration = async () => {
    const confirm = await Alert.fire({
      title: "Mulai Pendaftaran Baru?",
      text: "Data pendaftaran yang baru saja dibuat tetap tersimpan. Anda tetap bisa login ke Portal Santri untuk mengunggah bukti transfer kapan saja.",
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Ya, Daftar Akun Baru",
      cancelButtonText: "Batal",
    });
    if (confirm.isConfirmed) {
      localStorage.removeItem(STEP2_CACHE_KEY);
      localStorage.removeItem(STEP1_CACHE_KEY);
      setStep2Data(null);
      setStep(1);
      setFormData({
        namaLengkap: "",
        jenisKelamin: "",
        tempatLahir: "",
        tanggalLahir: "",
        noWa: "",
        email: "",
        provinsiId: "",
        kotaId: "",
        kecamatanId: "",
        detailAlamat: "",
        periodeId: periodes.length === 1 ? periodes[0].id : "",
        programId: "",
        username: "",
        password: "",
      });
      setErrors({});
      setBuktiError("");
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const nominalParts = step2Data
    ? splitNominalKodeUnik(step2Data.totalBiaya)
    : null;

  const step2WaUrl = step2Data
    ? buildAdminKonfirmasiWaUrl({
      namaLengkap: step2Data.namaLengkap,
      programNama: step2Data.programNama,
      periodeNama: step2Data.periodeNama,
      totalBiaya: step2Data.totalBiaya,
      kodeUnik: step2Data.kodeUnik,
      username: step2Data.username,
      isDaftarUlang: false,
      sudahUploadBukti: step2Data.buktiSaved,
    })
    : "#";

  return (
    <div className="min-h-screen pt-16 md:pt-20 px-4 md:px-8 bg-background">
      <div className="max-w-3xl mx-auto pb-20">
        <div className="flex justify-between items-center mb-6 gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-white mb-1">
              Formulir Pendaftaran
            </h1>
            <p className="text-sm md:text-base text-gray-400">
              {step === 1
                ? "Tahap 1 dari 2 — Buat akun portal dan lengkapi data diri Anda."
                : "Tahap 2 dari 2 — Transfer sesuai nominal kode unik dan unggah bukti transfer."}
            </p>
          </div>
          <Link href="/" className="btn btn-secondary shrink-0">
            Kembali
          </Link>
        </div>

        {/* STEPPER 2 TAHAP */}
        <div className="grid grid-cols-2 gap-3 mb-6">
          <div
            className={`rounded-xl border p-3.5 transition-all ${step === 1
              ? "border-primary bg-primary/15"
              : "border-emerald-500/40 bg-emerald-950/25"
              }`}
          >
            <div className="flex items-center gap-2.5">
              <span
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${step === 1
                  ? "bg-primary text-white"
                  : "bg-emerald-500 text-white"
                  }`}
              >
                {step === 2 ? <FaCheckCircle /> : "1"}
              </span>
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-wider text-gray-400 font-semibold">
                  Tahap 1
                </p>
                <p className="text-sm font-bold text-white truncate">
                  Buat Akun &amp; Data Diri
                </p>
              </div>
            </div>
          </div>

          <div
            className={`rounded-xl border p-3.5 transition-all ${step === 2
              ? step2Data?.buktiSaved
                ? "border-emerald-500/50 bg-emerald-950/25"
                : "border-primary bg-primary/15"
              : "border-border bg-surface/60 opacity-65"
              }`}
          >
            <div className="flex items-center gap-2.5">
              <span
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${step === 2
                  ? step2Data?.buktiSaved
                    ? "bg-emerald-500 text-white"
                    : "bg-primary text-white"
                  : "bg-gray-700 text-gray-300"
                  }`}
              >
                {step2Data?.buktiSaved ? <FaCheckCircle /> : "2"}
              </span>
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-wider text-gray-400 font-semibold">
                  Tahap 2
                </p>
                <p className="text-sm font-bold text-white truncate">
                  Kode Unik &amp; Bukti Transfer
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* ===== TAHAP 1: BUAT AKUN & DATA DIRI ===== */}
        {step === 1 && (
          <form onSubmit={handleSubmitStep1} noValidate className="card space-y-6">
            <div className="bg-green-900/20 border border-green-800 rounded-lg p-5">
              <h2 className="text-xl font-semibold text-green-400 mb-4">
                Akun Login Portal Santri
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="form-group">
                  <label className="form-label">
                    Username <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="username"
                    value={formData.username}
                    onChange={handleChange}
                    required
                    minLength={4}
                    className={fieldClass("username")}
                    placeholder="Pilih username unik"
                  />
                  <FieldError message={errors.username} />
                </div>
                <div className="form-group">
                  <label className="form-label">
                    Password <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="password"
                    name="password"
                    value={formData.password}
                    onChange={handleChange}
                    required
                    minLength={6}
                    className={fieldClass("password")}
                    placeholder="Minimal 6 karakter"
                  />
                  <FieldError message={errors.password} />
                </div>
              </div>
              <p className="text-sm text-yellow-500 mt-2">
                Ingat username dan sandi baik-baik untuk login di portal santri.
              </p>
              <p className="text-sm text-gray-400 mt-2">
                Sudah punya akun?{" "}
                <Link
                  href="/santri/login"
                  className="text-blue-400 hover:underline font-semibold"
                >
                  Login di sini
                </Link>
              </p>
            </div>

            <div className="border-b border-gray-800 pb-4 mb-4">
              <h2 className="text-xl font-semibold text-blue-400">
                Pilih Program &amp; Periode
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="form-group">
                <label className="form-label">
                  Program <span className="text-red-500">*</span>
                </label>
                <select
                  name="programId"
                  value={formData.programId}
                  onChange={handleChange}
                  required
                  className={fieldClass("programId")}
                >
                  <option value="">-- Pilih Program --</option>
                  {programs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nama}
                      {p.isPrivate ? ` [Private · ${p.durasiHari || 30} hari]` : ""} - Rp{" "}
                      {p.harga.toLocaleString("id-ID")}
                    </option>
                  ))}
                </select>
                <FieldError message={errors.programId} />
              </div>
              <div className="form-group">
                <label className="form-label">
                  Periode Pendaftaran{" "}
                  {!isPrivateProgram && <span className="text-red-500">*</span>}
                </label>
                {isPrivateProgram ? (
                  <div className="form-control bg-purple-950/40 border-purple-700/50 flex items-center font-semibold text-purple-300 text-sm">
                    Fleksibel (Program Private · {selectedProgram?.durasiHari || 30}{" "}
                    hari)
                  </div>
                ) : periodes.length === 1 ? (
                  <div className="form-control bg-gray-800/50 flex items-center font-semibold text-green-400">
                    {periodes[0].nama}
                    <input type="hidden" name="periodeId" value={periodes[0].id} />
                  </div>
                ) : (
                  <select
                    name="periodeId"
                    value={formData.periodeId}
                    onChange={handleChange}
                    required
                    className={fieldClass("periodeId")}
                  >
                    <option value="">-- Pilih Periode Aktif --</option>
                    {periodes.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nama}
                      </option>
                    ))}
                  </select>
                )}
                <FieldError message={errors.periodeId} />
              </div>
            </div>

            {selectedProgram && (
              <div className="bg-blue-900/20 border border-blue-800 rounded-lg p-4 space-y-1">
                {selectedProgram.deskripsi && (
                  <p className="text-sm text-blue-200">{selectedProgram.deskripsi}</p>
                )}
                <p className="text-xs text-blue-300 font-semibold">
                  Biaya Program {selectedProgram.nama}: Rp{" "}
                  {selectedProgram.harga.toLocaleString("id-ID")} (kode unik 3 digit
                  akan tampil otomatis pada Tahap 2).
                </p>
                {selectedProgram.isPrivate && (
                  <p className="text-xs text-purple-300 font-semibold">
                    Program Private: tidak terikat periode. Durasi aktif{" "}
                    {selectedProgram.durasiHari || 30} hari dimulai otomatis sejak
                    pertemuan pertama Anda
                    {selectedProgram.minPertemuan
                      ? ` (syarat syahadah: minimal ${selectedProgram.minPertemuan} pertemuan).`
                      : "."}
                  </p>
                )}
              </div>
            )}

            <div className="border-b border-gray-800 pb-4 mb-4 mt-8">
              <h2 className="text-xl font-semibold text-blue-400">Data Diri</h2>
            </div>

            <div className="form-group">
              <label className="form-label">
                Nama Lengkap Sesuai KTP <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                name="namaLengkap"
                value={formData.namaLengkap}
                onChange={handleChange}
                required
                className={fieldClass("namaLengkap")}
              />
              <FieldError message={errors.namaLengkap} />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="form-group">
                <label className="form-label">
                  Jenis Kelamin <span className="text-red-500">*</span>
                </label>
                <select
                  name="jenisKelamin"
                  value={formData.jenisKelamin}
                  onChange={handleChange}
                  required
                  className={fieldClass("jenisKelamin")}
                >
                  <option value="">-- Pilih --</option>
                  <option value="LAKI_LAKI">Ikhwan (Laki-laki)</option>
                  <option value="PEREMPUAN">Akhawat (Perempuan)</option>
                </select>
                <FieldError message={errors.jenisKelamin} />
              </div>
              <div className="form-group">
                <label className="form-label">
                  Email <span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  required
                  className={fieldClass("email")}
                />
                <FieldError message={errors.email} />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="form-group">
                <label className="form-label">
                  Tempat Lahir <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="tempatLahir"
                  value={formData.tempatLahir}
                  onChange={handleChange}
                  required
                  className={fieldClass("tempatLahir")}
                />
                <FieldError message={errors.tempatLahir} />
              </div>
              <div className="form-group">
                <label className="form-label">
                  Tanggal Lahir <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  name="tanggalLahir"
                  value={formData.tanggalLahir}
                  onChange={handleChange}
                  required
                  className={fieldClass("tanggalLahir")}
                />
                <FieldError message={errors.tanggalLahir} />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">
                No. WhatsApp <span className="text-red-500">*</span>
              </label>
              <input
                type="tel"
                name="noWa"
                value={formData.noWa}
                onChange={handleChange}
                required
                className={fieldClass("noWa")}
                placeholder="Contoh: 08123456789"
              />
              <FieldError message={errors.noWa} />
              <p className="text-xs text-gray-500 mt-1">
                Bisa diawali +62, 08, atau 62 — otomatis disesuaikan.
              </p>
            </div>

            <div className="border-b border-gray-800 pb-4 mb-4 mt-8">
              <h2 className="text-xl font-semibold text-blue-400">Alamat Lengkap</h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="form-group">
                <label className="form-label">
                  Provinsi <span className="text-red-500">*</span>
                </label>
                <select
                  name="provinsiId"
                  value={formData.provinsiId}
                  onChange={handleChange}
                  required
                  className={fieldClass("provinsiId")}
                >
                  <option value="">-- Pilih --</option>
                  {provinces.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <FieldError message={errors.provinsiId} />
              </div>
              <div className="form-group">
                <label className="form-label">
                  Kabupaten / Kota <span className="text-red-500">*</span>
                </label>
                <select
                  name="kotaId"
                  value={formData.kotaId}
                  onChange={handleChange}
                  required
                  disabled={!formData.provinsiId}
                  className={fieldClass("kotaId")}
                >
                  <option value="">-- Pilih --</option>
                  {cities.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <FieldError message={errors.kotaId} />
              </div>
              <div className="form-group">
                <label className="form-label">
                  Kecamatan <span className="text-red-500">*</span>
                </label>
                <select
                  name="kecamatanId"
                  value={formData.kecamatanId}
                  onChange={handleChange}
                  required
                  disabled={!formData.kotaId}
                  className={fieldClass("kecamatanId")}
                >
                  <option value="">-- Pilih --</option>
                  {districts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <FieldError message={errors.kecamatanId} />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">
                Detail Alamat (Jalan/Rt/Rw) <span className="text-red-500">*</span>
              </label>
              <textarea
                name="detailAlamat"
                value={formData.detailAlamat}
                onChange={handleChange}
                required
                className={fieldClass("detailAlamat")}
                placeholder="Tuliskan nama jalan, no rumah, RT/RW..."
              />
              <FieldError message={errors.detailAlamat} />
            </div>

            <div className="rounded-lg bg-blue-950/30 border border-blue-800/60 p-4 text-xs md:text-sm text-blue-200">
              Di <strong>Tahap 2</strong>, Anda akan langsung melihat nominal transfer
              beserta <strong>kode unik 3 digit</strong> dan formulir upload bukti
              transfer.
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isLoading}
                className="btn btn-primary w-full justify-center py-3 text-base md:text-lg font-bold"
              >
                {isLoading ? (
                  "Menyimpan Akun & Data Diri..."
                ) : (
                  <>
                    Lanjut ke Tahap 2 (Pembayaran &amp; Upload Bukti) <FaArrowRight />
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* ===== TAHAP 2: NOMINAL KODE UNIK & UPLOAD BUKTI TRANSFER ===== */}
        {step === 2 && step2Data && (
          <div className="card space-y-6">
            {/* Banner Tahap 1 Sukses */}
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/25 p-4 flex items-start gap-3">
              <FaCheckCircle className="text-emerald-400 text-xl shrink-0 mt-0.5" />
              <div className="space-y-1 text-sm">
                <p className="font-bold text-emerald-300">
                  Akun &amp; Data Diri Berhasil Disimpan!
                </p>
                <p className="text-gray-300">
                  Silakan transfer sesuai total tagihan (termasuk kode unik 3 digit di
                  belakang), lalu unggah foto bukti transfer pada formulir di bawah ini.
                </p>
              </div>
            </div>

            {/* Ringkasan Pendaftar */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-border bg-black/25 p-4 text-sm">
              <div>
                <p className="text-xs text-gray-400">Nama Lengkap</p>
                <p className="font-semibold text-white">{step2Data.namaLengkap}</p>
              </div>
              <div>
                <p className="text-xs text-gray-400">Username Portal Santri</p>
                <p className="font-semibold text-blue-400">{step2Data.username}</p>
              </div>
              <div>
                <p className="text-xs text-gray-400">Program Dipilih</p>
                <p className="font-semibold text-white">{step2Data.programNama}</p>
              </div>
              <div>
                <p className="text-xs text-gray-400">Periode</p>
                <p className="font-semibold text-white">{step2Data.periodeNama}</p>
              </div>
            </div>

            {/* Kotak Nominal + Kode Unik 3 Digit */}
            <div className="rounded-xl border border-yellow-600/50 bg-gradient-to-br from-yellow-950/30 to-orange-950/15 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-yellow-700/30 pb-3">
                <h2 className="text-lg font-bold text-yellow-400">
                  Rincian Pembayaran &amp; Rekening Tujuan
                </h2>
                <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-yellow-500/20 text-yellow-300 border border-yellow-500/40">
                  Kode Unik: {step2Data.kodeUnik}
                </span>
              </div>

              <div className="space-y-2 text-sm">
                <div className="flex justify-between text-gray-300">
                  <span>Biaya Program ({step2Data.programNama})</span>
                  <span className="tabular-nums">
                    Rp {step2Data.hargaProgram.toLocaleString("id-ID")}
                  </span>
                </div>
                <div className="flex justify-between text-yellow-300">
                  <span>Kode Unik (3 digit terakhir)</span>
                  <span className="font-semibold tabular-nums">
                    + Rp {step2Data.kodeUnik}
                  </span>
                </div>
                <div className="border-t border-yellow-700/30 pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs text-gray-400">
                      Total yang Harus Ditransfer (Tepat sampai 3 digit terakhir):
                    </p>
                    <p className="text-3xl font-extrabold text-white tracking-tight tabular-nums mt-0.5">
                      Rp {nominalParts?.prefix}
                      <span className="text-yellow-400 underline decoration-yellow-400/80 decoration-2 underline-offset-4">
                        {nominalParts?.lastThree}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyText(
                        String(step2Data.totalBiaya),
                        "Nominal transfer",
                      )
                    }
                    className="btn btn-secondary text-xs py-2 px-3 shrink-0"
                  >
                    <FaCopy /> Salin Nominal
                  </button>
                </div>
              </div>

              <div className="rounded-lg bg-black/40 border border-border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5 text-sm">
                  <p className="text-xs text-gray-400">Transfer ke Rekening:</p>
                  <p className="font-bold text-white text-base">
                    {PAYMENT_BANK_NAME}: {PAYMENT_BANK_ACCOUNT}
                  </p>
                  <p className="text-gray-300">a.n. {PAYMENT_BANK_HOLDER}</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleCopyText(
                      PAYMENT_BANK_ACCOUNT.replace(/[^0-9]/g, ""),
                      "Nomor rekening",
                    )
                  }
                  className="btn btn-secondary text-xs py-2 px-3 shrink-0"
                >
                  <FaCopy /> Salin No. Rekening
                </button>
              </div>
            </div>

            {/* Form Upload Bukti Transfer */}
            <form onSubmit={handleSubmitStep2} className="space-y-4">
              <div className="border-b border-gray-800 pb-3">
                <h2 className="text-lg font-bold text-blue-400 flex items-center gap-2">
                  <FaUpload /> Upload Bukti Transfer
                </h2>
                <p className="text-xs text-gray-400 mt-1">
                  Unggah foto atau tangkapan layar (screenshot) bukti transfer Anda
                  (JPG/PNG/WebP, maksimal 5 MB).
                </p>
              </div>

              {step2Data.buktiSaved && (
                <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/25 p-3.5 text-sm text-emerald-300 flex items-center gap-2">
                  <FaCheckCircle className="shrink-0" />
                  <span>
                    Bukti transfer sudah tersimpan dan menunggu verifikasi Admin
                    Online. Anda masih dapat mengganti foto di bawah jika diperlukan.
                  </span>
                </div>
              )}

              <div className="form-group mb-0">
                <label className="form-label">
                  Foto Bukti Transfer <span className="text-red-500">*</span>
                </label>
                <input
                  type="file"
                  name="buktiTransferUrl"
                  accept="image/*"
                  onChange={handleUploadBuktiStep2}
                  disabled={isUploadingBukti || isSubmittingBukti}
                  className="form-control file:bg-primary file:border-none file:px-4 file:py-1.5 file:rounded file:text-white file:cursor-pointer file:mr-4 file:text-sm"
                />
                {isUploadingBukti && (
                  <p className="text-xs text-blue-400 mt-1.5">
                    Sedang mengunggah gambar bukti transfer...
                  </p>
                )}
                {step2Data.buktiTransferUrl && (
                  <div className="mt-3 flex items-center gap-4 bg-black/30 p-3 rounded-lg border border-green-700/50">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={step2Data.buktiTransferUrl}
                      alt="Preview Bukti Transfer"
                      className="w-20 h-20 object-cover rounded border border-gray-700"
                    />
                    <div className="text-xs space-y-1">
                      <p className="text-green-400 font-semibold">
                        {step2Data.buktiSaved
                          ? "✓ Bukti transfer sudah terkirim ke admin"
                          : "✓ Foto siap dikirim — klik tombol Kirim Bukti Transfer"}
                      </p>
                      <a
                        href={step2Data.buktiTransferUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-400 hover:underline inline-block"
                      >
                        Lihat ukuran penuh ↗
                      </a>
                    </div>
                  </div>
                )}
                <FieldError message={buktiError} />
              </div>

              <button
                type="submit"
                disabled={
                  isUploadingBukti ||
                  isSubmittingBukti ||
                  !step2Data.buktiTransferUrl ||
                  step2Data.buktiSaved
                }
                className="btn btn-primary w-full justify-center py-3 text-base font-bold"
              >
                {isSubmittingBukti
                  ? "Menyimpan Bukti Transfer..."
                  : step2Data.buktiSaved
                    ? "✓ Bukti Transfer Sudah Terkirim"
                    : "Kirim Bukti Transfer"}
              </button>
            </form>

            {/* Konfirmasi ke Admin Online (+62 898-0837-788) */}
            <div className="rounded-xl border border-emerald-600/40 bg-emerald-950/20 p-5 space-y-3">
              <div className="space-y-1">
                <p className="text-sm font-bold text-white">
                  Konfirmasi Pembayaran ke Admin Online
                </p>
                <p className="text-xs text-gray-300">
                  Nomor WhatsApp Admin Online:{" "}
                  <strong className="text-emerald-400">
                    {ADMIN_ONLINE_WA_DISPLAY}
                  </strong>
                  . Klik tombol di bawah agar format pesan dan nama program (
                  <strong className="text-white">{step2Data.programNama}</strong>)
                  terisi otomatis.
                </p>
              </div>
              <a
                href={step2WaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn bg-emerald-600 hover:bg-emerald-700 text-white w-full justify-center py-3 text-sm md:text-base font-bold"
              >
                <FaWhatsapp className="text-lg" /> Konfirmasi ke Admin Online (
                {ADMIN_ONLINE_WA_DISPLAY})
              </a>
            </div>

            {/* Info Upload Nanti via Login Portal Santri */}
            <div className="border-t border-border pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-gray-400 leading-relaxed">
                Belum sempat transfer sekarang? Akun Anda sudah aktif untuk login.
                Anda dapat masuk ke <strong>Portal Santri</strong> kapan saja untuk
                melihat nominal kode unik dan mengunggah bukti transfer selama status
                pembayaran belum lunas.
              </p>
              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    if (step2Data.buktiSaved) {
                      localStorage.removeItem(STEP2_CACHE_KEY);
                    }
                    router.push(autoLoggedIn ? "/portal" : "/santri/login");
                  }}
                  className="btn btn-primary text-xs font-bold"
                >
                  <FaSignInAlt /> Masuk Portal Santri
                </button>
                <button
                  type="button"
                  onClick={handleStartNewRegistration}
                  className="btn btn-secondary text-xs"
                >
                  <FaUserPlus /> Daftar Akun Baru
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
