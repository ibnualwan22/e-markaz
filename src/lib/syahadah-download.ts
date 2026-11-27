"use client";

import { toPng } from "html-to-image";
import { jsPDF } from "jspdf";
import {
  EMARKAZ_SYAHADAH_H_MM,
  EMARKAZ_SYAHADAH_H_PX,
  EMARKAZ_SYAHADAH_W_MM,
  EMARKAZ_SYAHADAH_W_PX,
} from "./syahadah-emarkaz";

function sanitizeFilename(name: string): string {
  return name
    .trim()
    .replace(/[^a-zA-Z0-9\s-_]/g, "")
    .replace(/\s+/g, "-")
    .slice(0, 80);
}

async function captureSyahadahPngDataUrl(element: HTMLElement): Promise<string> {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const options = {
    pixelRatio: 2,
    cacheBust: true,
    width: EMARKAZ_SYAHADAH_W_PX,
    height: EMARKAZ_SYAHADAH_H_PX,
    backgroundColor: "#ffffff",
    style: {
      transform: "none",
      margin: "0",
    },
  };

  // Warm-up render sekali agar font & gambar eksternal ter-embed sempurna di browser
  try {
    await toPng(element, options);
  } catch {
    // lanjut ke capture utama
  }
  return await toPng(element, options);
}

export async function downloadSyahadahAsPng(
  element: HTMLElement,
  fileBaseName: string,
): Promise<void> {
  const dataUrl = await captureSyahadahPngDataUrl(element);
  const link = document.createElement("a");
  link.download = `${sanitizeFilename(fileBaseName) || "Syahadah"}.png`;
  link.href = dataUrl;
  link.click();
}

export async function downloadSyahadahAsPdf(
  element: HTMLElement,
  fileBaseName: string,
): Promise<void> {
  const dataUrl = await captureSyahadahPngDataUrl(element);
  const pdf = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: [EMARKAZ_SYAHADAH_W_MM, EMARKAZ_SYAHADAH_H_MM],
    compress: true,
  });
  pdf.addImage(
    dataUrl,
    "PNG",
    0,
    0,
    EMARKAZ_SYAHADAH_W_MM,
    EMARKAZ_SYAHADAH_H_MM,
    undefined,
    "FAST",
  );
  pdf.save(`${sanitizeFilename(fileBaseName) || "Syahadah"}.pdf`);
}
