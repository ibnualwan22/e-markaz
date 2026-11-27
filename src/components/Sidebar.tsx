"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { Alert } from "@/lib/swal";
import { useNavigationLoader } from "./NavigationLoader";
import {
  FaHome,
  FaCalendarAlt,
  FaBookOpen,
  FaUserGraduate,
  FaUsers,
  FaClipboardList,
  FaFilePdf,
  FaUserShield,
  FaSignOutAlt,
  FaBars,
  FaTimes,
  FaVideo,
  FaGlobe,
  FaPoll,
  FaCertificate,
  FaChalkboardTeacher,
  FaAward,
} from "react-icons/fa";

type PeriodeCtx = {
  belajar: { id: string; nama: string } | null;
  pendaftaran: { id: string; nama: string }[];
};

export default function Sidebar() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const [isOpen, setIsOpen] = useState(false);
  const [periodeCtx, setPeriodeCtx] = useState<PeriodeCtx | null>(null);
  const { startNavigation } = useNavigationLoader();

  useEffect(() => {
    let ignore = false;
    fetch("/api/periode-aktif")
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!ignore && json) {
          setPeriodeCtx({
            belajar: json.belajar || null,
            pendaftaran: Array.isArray(json.pendaftaran) ? json.pendaftaran : [],
          });
        }
      })
      .catch(() => {});
    return () => {
      ignore = true;
    };
  }, [pathname]);

  const handleLogout = async () => {
    const confirm = await Alert.fire({
      title: "Keluar Sistem?",
      text: "Sesi Anda akan diakhiri. Anda butuh login ulang nantinya.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Ya, Keluar",
    });
    if (confirm.isConfirmed) {
      await signOut({ callbackUrl: "/" });
    }
  };

  const navItems = [
    { name: "Dashboard", href: "/admin", icon: <FaHome />, module: "DASHBOARD" },
    { name: "Manajemen Periode", href: "/admin/periode", icon: <FaCalendarAlt />, module: "PERIODE" },
    { name: "Manajemen Program", href: "/admin/program", icon: <FaBookOpen />, module: "PROGRAM" },
    { name: "Kelas & Pengajar", href: "/admin/kelas", icon: <FaChalkboardTeacher />, module: "PROGRAM" },
    { name: "Data Pendaftar", href: "/admin/pendaftar", icon: <FaUserGraduate />, module: "PENDAFTAR" },
    { name: "Data Santri Global", href: "/admin/santri", icon: <FaUsers />, module: "SANTRI" },
    { name: "Input Nilai", href: "/admin/nilai", icon: <FaAward />, module: "SANTRI" },
    { name: "Angket Santri", href: "/admin/angket", icon: <FaPoll />, module: "SANTRI" },
    { name: "Syahadah", href: "/admin/syahadah", icon: <FaCertificate />, module: "SANTRI" },
    { name: "Manajemen Absensi", href: "/admin/absensi", icon: <FaClipboardList />, module: "ABSENSI" },
    { name: "Rekap Santri", href: "/admin/rekap-absensi-santri", icon: <FaClipboardList />, module: "ABSENSI" },
    { name: "Rekap Pengajar", href: "/admin/rekap-absensi-pengajar", icon: <FaClipboardList />, module: "ABSENSI" },
    { name: "Manajemen Materi", href: "/admin/materi", icon: <FaFilePdf />, module: "MATERI" },
    { name: "Zoom & Rekaman", href: "/admin/zoom-rekaman", icon: <FaVideo />, module: "PROGRAM" },
    { name: "Manajemen Akun", href: "/admin/akun", icon: <FaUserShield />, module: "AKUN" },
    { name: "Manajemen Role", href: "/admin/role", icon: <FaUserShield />, module: "ROLE" },
  ];

  const canAccess = (itemModule: string) => {
    if (!session?.user) return false;
    if (session.user.role === "Super Admin") return true;
    if (itemModule === "DASHBOARD") return true;
    return session.user.permissions.some(
      (p) => p.module === itemModule && p.action === "READ",
    );
  };

  return (
    <>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="no-print md:hidden fixed top-4 right-4 z-50 p-3 bg-primary text-white rounded-lg shadow-lg"
      >
        {isOpen ? <FaTimes /> : <FaBars />}
      </button>

      {isOpen && (
        <div
          className="no-print md:hidden fixed inset-0 bg-black/60 z-40 backdrop-blur-sm"
          onClick={() => setIsOpen(false)}
        />
      )}

      <div
        className={`no-print w-64 bg-surface border-r border-border h-[100dvh] flex flex-col fixed left-0 top-0 text-gray-300 z-50 transition-transform duration-300 ${
          isOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        }`}
      >
        <div className="p-4 border-b border-border flex flex-col items-center justify-center shrink-0 gap-2">
          <h2 className="text-xl font-bold text-white tracking-widest uppercase">
            E-Markaz
          </h2>
          {periodeCtx && (
            <div className="w-full space-y-1 text-[11px]">
              <div className="flex items-center justify-between px-2.5 py-1 rounded bg-emerald-500/10 border border-emerald-500/20">
                <span className="text-emerald-400 font-semibold">Belajar</span>
                <span className="text-white font-bold truncate max-w-[130px]">
                  {periodeCtx.belajar?.nama || "-"}
                </span>
              </div>
              <div className="flex items-center justify-between px-2.5 py-1 rounded bg-sky-500/10 border border-sky-500/20">
                <span className="text-sky-400 font-semibold">PPDB</span>
                <span className="text-white font-bold truncate max-w-[130px]">
                  {periodeCtx.pendaftaran.length > 0
                    ? periodeCtx.pendaftaran.map((p) => p.nama).join(", ")
                    : "Ditutup"}
                </span>
              </div>
            </div>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto p-4 space-y-1 custom-scrollbar">
          {navItems
            .filter((item) => canAccess(item.module))
            .map((item) => {
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  onClick={() => {
                    setIsOpen(false);
                    if (!isActive) startNavigation();
                  }}
                  className={`flex items-center gap-3 px-4 py-2.5 rounded-lg transition-all duration-200 ${
                    isActive
                      ? "bg-primary text-white shadow-lg shadow-primary/20"
                      : "hover:bg-surface-hover hover:text-white"
                  }`}
                >
                  <div className={isActive ? "text-white" : "text-gray-500"}>
                    {item.icon}
                  </div>
                  <span className="text-sm font-medium">{item.name}</span>
                </Link>
              );
            })}
        </nav>

        <div className="p-4 border-t border-border bg-surface-hover/30">
          <div className="flex items-center gap-3 mb-4 p-2 rounded-lg hover:bg-surface-hover transition-colors cursor-default overflow-hidden">
            <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold border border-primary/30 shrink-0">
              {session?.user?.name?.charAt(0).toUpperCase() || "U"}
            </div>
            <div className="truncate flex-1">
              <p className="text-sm font-bold text-white truncate">
                {session?.user?.name}
              </p>
              <p className="text-xs text-blue-400 truncate mt-0.5">
                {session?.user?.role}
              </p>
            </div>
          </div>
          <Link
            href="https://bawwabah.markazarabiyah.site/dashboard"
            className="flex items-center justify-center gap-2 p-2.5 text-sky-300 hover:text-white hover:bg-sky-600 w-full rounded-lg transition-colors border border-sky-500/20 bg-sky-500/10 mb-2"
          >
            <FaGlobe />
            <span className="text-sm font-semibold">Bawwabah</span>
          </Link>
          <button
            onClick={handleLogout}
            className="flex items-center justify-center gap-2 p-2.5 text-red-400 hover:text-white hover:bg-red-500 w-full rounded-lg transition-colors border border-red-500/20 bg-red-500/10"
          >
            <FaSignOutAlt />
            <span className="text-sm font-semibold">Keluar Sistem</span>
          </button>
        </div>
      </div>
    </>
  );
}
