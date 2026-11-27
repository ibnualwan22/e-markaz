"use client";

import Link from "next/link";
import { FaPrint, FaArrowLeft } from "react-icons/fa";

export default function VerifikasiPrintButton() {
  return (
    <div className="no-print flex items-center justify-between max-w-[794px] mx-auto mb-4 px-2">
      <Link
        href="/"
        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm font-semibold transition"
      >
        <FaArrowLeft /> Beranda E-Markaz
      </Link>
      <button
        type="button"
        onClick={() => window.print()}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold transition shadow"
      >
        <FaPrint /> Cetak / Simpan PDF
      </button>
    </div>
  );
}
