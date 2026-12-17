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

async function waitForImages(root: HTMLElement): Promise<void> {
  const imgs = Array.from(root.querySelectorAll("img"));
  await Promise.all(
    imgs.map(async (img) => {
      try {
        if (!img.complete) {
          await new Promise<void>((resolve) => {
            img.addEventListener("load", () => resolve(), { once: true });
            img.addEventListener("error", () => resolve(), { once: true });
          });
        }
        if (typeof img.decode === "function") {
          await img.decode();
        }
      } catch {
        // lanjut meski decode satu gambar gagal
      }
    }),
  );
}

async function captureSyahadahPngDataUrl(element: HTMLElement): Promise<string> {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    await document.fonts.ready;
  }

  // Render clone off-screen pada skala 1:1 (lepas dari parent transform: scale() di mobile/desktop
  // dan terlindung dari paksaan dark-mode browser HP seperti MIUI/Chrome Auto-Dark)
  const stage = document.createElement("div");
  stage.style.position = "fixed";
  stage.style.left = "-10000px";
  stage.style.top = "0";
  stage.style.width = `${EMARKAZ_SYAHADAH_W_MM}mm`;
  stage.style.height = `${EMARKAZ_SYAHADAH_H_MM}mm`;
  stage.style.overflow = "hidden";
  stage.style.backgroundColor = "#ffffff";
  stage.style.colorScheme = "light";
  stage.style.setProperty("forced-color-adjust", "none");
  stage.style.setProperty("-webkit-text-size-adjust", "none");
  stage.style.setProperty("text-size-adjust", "none");
  stage.style.pointerEvents = "none";
  stage.style.zIndex = "-1";

  const clone = element.cloneNode(true) as HTMLElement;
  clone.style.width = `${EMARKAZ_SYAHADAH_W_MM}mm`;
  clone.style.height = `${EMARKAZ_SYAHADAH_H_MM}mm`;
  clone.style.transform = "none";
  clone.style.margin = "0";
  clone.style.backgroundColor = "#ffffff";
  clone.style.colorScheme = "light";
  clone.style.fontFamily = window.getComputedStyle(element).fontFamily;
  clone.style.setProperty("forced-color-adjust", "none");

  // Hapus seluruh elemen garis bantu editor (crosshair) jika ada
  clone.querySelectorAll("[data-editor-only='true']").forEach((el) => el.remove());

  // Salin isi <canvas> (QRCodeCanvas) ke <img> karena cloneNode(true) mengosongkan bitmap canvas
  const origCanvases = Array.from(element.querySelectorAll("canvas"));
  const cloneCanvases = Array.from(clone.querySelectorAll("canvas"));
  cloneCanvases.forEach((cCanvas, idx) => {
    const oCanvas = origCanvases[idx];
    if (!oCanvas) return;
    try {
      const img = document.createElement("img");
      img.src = oCanvas.toDataURL("image/png");
      img.alt = "QR Code";
      img.style.width = oCanvas.style.width || `${oCanvas.offsetWidth || 100}px`;
      img.style.height = oCanvas.style.height || `${oCanvas.offsetHeight || 100}px`;
      img.style.display = "block";
      cCanvas.replaceWith(img);
    } catch {
      // fallback: biarkan canvas apa adanya
    }
  });

  // Kunci properti light-mode & pastikan tidak ada outline/highlight editor yang ikut ter-export
  clone.querySelectorAll<HTMLElement>("*").forEach((node) => {
    node.style.colorScheme = "light";
    node.style.setProperty("forced-color-adjust", "none");
    node.style.outline = "none";
    node.style.outlineOffset = "0";
    if (node.style.backgroundColor === "rgba(37, 99, 235, 0.08)") {
      node.style.backgroundColor = "transparent";
    }
  });

  stage.appendChild(clone);
  document.body.appendChild(stage);

  try {
    await waitForImages(clone);

    const options = {
      pixelRatio: 2,
      cacheBust: true,
      width: EMARKAZ_SYAHADAH_W_PX,
      height: EMARKAZ_SYAHADAH_H_PX,
      backgroundColor: "#ffffff",
      style: {
        transform: "none",
        margin: "0",
        colorScheme: "light",
      },
    };

    // Warm-up render sekali agar font & gambar eksternal ter-embed sempurna di browser
    try {
      await toPng(clone, options);
    } catch {
      // lanjut ke capture utama
    }
    return await toPng(clone, options);
  } finally {
    stage.remove();
  }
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
