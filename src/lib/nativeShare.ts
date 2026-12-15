import { Capacitor } from "@capacitor/core";
import { Share } from "@capacitor/share";

export interface NativeShareOptions {
  title?: string;
  text?: string;
  url?: string;
  phone?: string;
  dialogTitle?: string;
}

/**
 * Membagikan teks/dokumen faktur menggunakan iOS Native Share Sheet (UIActivityViewController)
 * pada iPhone, atau fallback ke web WhatsApp URL jika dijalankan di browser standar.
 */
export const shareToWhatsAppOrNative = async (options: NativeShareOptions): Promise<boolean> => {
  const {
    title = "Faktur Resmi Tanabrew",
    text = "",
    url,
    phone,
    dialogTitle = "Bagikan Faktur Tanabrew",
  } = options;

  // 1. Native iOS / Android via Capacitor
  if (Capacitor.isNativePlatform()) {
    try {
      const canShare = await Share.canShare();
      if (canShare.value) {
        await Share.share({
          title,
          text,
          url,
          dialogTitle,
        });
        return true;
      }
    } catch (error) {
      console.warn("Native Share Sheet dibatalkan atau terkendala:", error);
    }
  }

  // 2. Fallback ke WhatsApp Web / wa.me langsung
  const cleanPhone = phone ? phone.replace(/[^0-9]/g, "") : "";
  const targetPhone = cleanPhone.startsWith("0") ? "62" + cleanPhone.substring(1) : cleanPhone;
  const waUrl = targetPhone
    ? `https://wa.me/${targetPhone}?text=${encodeURIComponent(text)}`
    : `https://wa.me/?text=${encodeURIComponent(text)}`;

  if (typeof window !== "undefined") {
    window.open(waUrl, "_blank", "noopener,noreferrer");
  }

  return true;
};

export interface SharePdfOptions extends NativeShareOptions {
  pdfBase64: string;
  fileName: string;
}

export type SharePdfResult = "shared-file" | "downloaded-and-opened-wa";

export const base64PdfToBlob = (pdfBase64: string): Blob => {
  const clean = pdfBase64.replace(/^data:application\/pdf;base64,/, "");
  const byteCharacters = atob(clean);
  const byteNumbers = new Array(byteCharacters.length);
  for (let i = 0; i < byteCharacters.length; i++) {
    byteNumbers[i] = byteCharacters.charCodeAt(i);
  }
  return new Blob([new Uint8Array(byteNumbers)], { type: "application/pdf" });
};

export const triggerBlobDownload = (blob: Blob, fileName: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
};

/**
 * Membagikan file PDF faktur langsung ke WhatsApp melalui Web Share API (jika browser/OS mendukung file share),
 * atau mengunduh PDF otomatis lalu membuka WhatsApp jika protokol wa.me tidak mendukung lampiran file.
 */
export const sharePdfToWhatsApp = async (options: SharePdfOptions): Promise<SharePdfResult> => {
  const {
    title = "Faktur Resmi Tanabrew",
    text = "",
    phone,
    pdfBase64,
    fileName,
  } = options;

  const blob = base64PdfToBlob(pdfBase64);
  const pdfFile = new File([blob], fileName, { type: "application/pdf" });

  // 1. Coba Web Share API dengan file PDF langsung (Android/iOS/Windows Edge/Chrome yang mendukung)
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      const canShareFiles = typeof navigator.canShare === "function" && navigator.canShare({ files: [pdfFile] });
      if (canShareFiles) {
        await navigator.share({
          title,
          text,
          files: [pdfFile],
        });
        return "shared-file";
      }
    } catch (err: any) {
      // Jika user membatalkan share sheet sendiri, jangan fallback paksa buka wa.me
      if (err?.name === "AbortError") {
        return "shared-file";
      }
      console.warn("Web Share API (files) gagal, fallback ke unduh PDF + wa.me:", err);
    }
  }

  // 2. Fallback desktop/browser yang tidak mendukung share file: unduh PDF dulu lalu buka WhatsApp
  triggerBlobDownload(blob, fileName);

  const cleanPhone = phone ? phone.replace(/[^0-9]/g, "") : "";
  const targetPhone = cleanPhone.startsWith("0") ? "62" + cleanPhone.substring(1) : cleanPhone;
  const waUrl = targetPhone
    ? `https://wa.me/${targetPhone}?text=${encodeURIComponent(text)}`
    : `https://wa.me/?text=${encodeURIComponent(text)}`;

  if (typeof window !== "undefined") {
    window.open(waUrl, "_blank", "noopener,noreferrer");
  }

  return "downloaded-and-opened-wa";
};
